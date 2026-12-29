// Solve the Riddle: what the play screen and the 3D room both need to know about the floor
// besides the rules' own map: the walls, where every wheel hangs, which way a lens looks, what
// a lens is called, and which way the light went when a wheel was reached. No page, no 3D.
//
// Places are on the plan players drew of the real room: 1600 wide and 900 high, entrance at
// the bottom, as in js/games/solve-the-riddle-map.js.

import { L1, L2, MAIN_COUNT, NODES, R1, R2, traceBeam } from "../games/solve-the-riddle-map.js";

// Every wall of the plan, as lines through these corners.
export const WALLS = [
  [[945, 760], [945, 420], [709, 280], [664, 280], [664, 519], [711, 519], [771, 484], [730, 401], [771, 318]],
  [[1024, 760], [1024, 420], [1270, 280], [1314, 280], [1314, 519], [1268, 519], [1208, 484], [1245, 401], [1206, 318]],
  [[415, 388], [415, 74], [659, 74], [659, 193], [719, 193], [989, 349], [1259, 193], [1319, 193], [1319, 74], [1562, 74], [1562, 388]],
  [[415, 418], [415, 709], [668, 709], [668, 603], [747, 603], [817, 563], [858, 645], [858, 672], [889, 672], [889, 572]],
  [[1562, 418], [1562, 709], [1311, 709], [1311, 603], [1232, 603], [1162, 563], [1114, 645], [1114, 672], [1083, 672], [1083, 572]],
  [[945, 562], [922, 562], [897, 517], [870, 532], [907, 597], [945, 597]],
  [[1024, 562], [1050, 562], [1075, 517], [1102, 532], [1065, 597], [1024, 597]],
  [[825, 349], [795, 401], [825, 453], [852, 438], [830, 401], [852, 365]],
  [[1148, 349], [1178, 401], [1150, 451], [1122, 436], [1143, 401], [1121, 365]],
  [[813, 247], [880, 132], [1102, 132], [1167, 245]],
  [[865, 278], [900, 218], [975, 218], [975, 246], [917, 246], [893, 293]],
  [[1113, 277], [1078, 218], [1003, 218], [1003, 246], [1061, 246], [1086, 293]],
  [[415, 388], [608, 388]],
  [[634, 388], [664, 388]],
  [[415, 418], [444, 418]],
  [[470, 418], [664, 418]],
  [[1314, 388], [1421, 388]],
  [[1455, 388], [1562, 388]],
  [[1314, 418], [1332, 418]],
  [[1361, 418], [1521, 418]],
  [[1549, 418], [1562, 418]],
];

// The great wheel, and the wheel of each side room.
export const GREAT_WHEEL = [987, 264];
export const WHEEL_PLACES = { [L1]: [438, 657], [L2]: [523, 89], [R1]: [1541, 581], [R2]: [1510, 93] };

// Where the light ends when a lens looks at a bare wall, by its node.
const WALL_ENDS = {
  0: [985, 695], 5: [685, 590], 6: [1138, 202], 8: [1150, 224], 11: [1072, 576], 13: [552, 557],
  14: [1063, 563], 15: [1391, 597], 16: [1100, 744], 17: [1325, 437],
};

const MAIN_NAMES = ["Front lens", "Left lens", "Right lens"];
const FIRST_FIXED = 22;

// The short mark of a lens on the map: F, L and R for the main lenses, 1 to 19 for the
// sockets and A to I for the fixed lenses.
export function nodeMark(node) {
  if (node < MAIN_COUNT) {
    return MAIN_NAMES[node].charAt(0);
  }
  if (node >= FIRST_FIXED) {
    return String.fromCharCode("A".charCodeAt(0) + node - FIRST_FIXED);
  }
  return String(node - MAIN_COUNT + 1);
}

// What a lens is called: "Left lens", "Socket 7", "Fixed lens C".
export function nodeName(node) {
  if (node < MAIN_COUNT) {
    return MAIN_NAMES[node];
  }
  if (node >= FIRST_FIXED) {
    return `Fixed lens ${nodeMark(node)}`;
  }
  return `Socket ${nodeMark(node)}`;
}

// The same inside a sentence: "the left lens", "socket 7".
export function nodeNameInside(node) {
  const name = nodeName(node);
  let inside = name.charAt(0).toLowerCase() + name.slice(1);
  if (node < MAIN_COUNT) {
    inside = `the ${inside}`;
  }
  return inside;
}

// What an exit of a node leads to, in words: "socket 5", "the wheel" or "a wall".
export function exitName(exit) {
  if (exit === null) {
    return "a wall";
  }
  if (typeof exit === "object") {
    return "the wheel";
  }
  return nodeNameInside(exit);
}

// The place on the plan that a node looks at when it's turned to `turn`.
export function aimOf(node, turn) {
  const exit = NODES[node].exits[turn];
  if (exit === null) {
    return WALL_ENDS[node];
  }
  if (typeof exit === "object") {
    return WHEEL_PLACES[exit.room];
  }
  return [NODES[exit].x, NODES[exit].y];
}

// The way the light goes with these turns and lenses, when it ends at a wheel that isn't lit yet:
// { path, room }, or null. A locked main lens shines already, and its way can't change.
function wayToWheel(view, main, turns, lensNodes) {
  if (view.nodes[main].isLocked) {
    return null;
  }
  const { path, end } = traceBeam(main, turns, (node) => {
    return lensNodes.has(node);
  }, (node) => {
    return view.nodes[node].isLocked;
  });
  if (end.kind !== "wheel") {
    return null;
  }
  const isLitAlready = view.locks.some((lock) => {
    return lock.room === end.room;
  });
  if (isLitAlready) {
    return null;
  }
  return { path, room: end.room };
}

// The way of the light that has just reached the right wheel, for the picture of it running
// there: { path, room, turns }, or null when it can't be told. `view` is the first view after
// that and `previous` the last one before. Within a truth the light stays on, so it stands in the
// new view with the way it has kept. When it made the truth whole, every light has gone out.
export function findRightWay(previous, view) {
  let round = view.round - 1;
  if (view.phase === "done") {
    round = view.rounds - 1;
  }
  const lock = view.locks.find((candidate) => {
    return candidate.round === round;
  });
  if (lock !== undefined) {
    const turns = lock.path.map((node) => {
      return view.nodes[node].turn;
    });
    return { path: lock.path, room: lock.room, turns };
  }
  if (view.filled === null) {
    return null;
  }
  return findWay(previous, view.filled.symbols[view.filled.slot]);
}

// Which way the light went when it reached a wheel and went out in the same moment. That is worked
// out from the last view before it: `view` holds how everything stood, and one move led to the
// wheel. `symbol` is the one the wheel had, or null when the wheel was a wrong one. Returns
// { path: nodes from the main lens on, room }, or null when it can't be told.
export function findWay(view, symbol) {
  if (view === null || view.phase !== "beam") {
    return null;
  }
  const turns = view.nodes.map((node) => {
    return node.turn;
  });
  const lensNodes = new Set();
  for (const node of view.nodes) {
    if (node.hasLens) {
      lensNodes.add(node.index);
    }
  }
  const ways = [];
  for (let main = 0; main < MAIN_COUNT; main += 1) {
    ways.push(wayToWheel(view, main, turns, lensNodes));
  }
  if (view.beam !== null) {
    // The light was on already: somebody turned a lens in it, or filled the socket it stopped at.
    const { main, path, end } = view.beam;
    if (end.kind === "socket") {
      ways.unshift(wayToWheel(view, main, turns, new Set([...lensNodes, end.node])));
    }
    for (const node of path) {
      const turned = turns.slice();
      turned[node] = (turned[node] + 1) % NODES[node].exits.length;
      ways.unshift(wayToWheel(view, main, turned, lensNodes));
    }
  }
  const possible = ways.filter((way) => {
    return way !== null;
  });
  // A wheel this player has seen settles which one it was.
  const fitting = possible.filter((way) => {
    const { symbol: shown } = view.rooms.find((room) => {
      return room.area === way.room;
    });
    return shown === null || symbol === null || shown === symbol;
  });
  if (fitting.length === 0) {
    return null;
  }
  return fitting[0];
}
