// The floor of Solve the Riddle: the places, the lenses, the sockets and every way a
// beam can go, as in the real room of the Sundered Doctrine dungeon (after the plan
// players drew of it). Plain data and small questions about it.
//
// AREAS    where a Guardian can stand: 0 the centre with the three main lenses, 1 the left
//          hall, 2 the right hall, 3 behind the great wheel, 4 L1, 5 L2, 6 R1, 7 R2.
// ROOMS    the four side rooms with a wheel: areas 4 to 7.
// NODES    every lens and socket: { kind, area, x, y, exits }. x and y are places on the plan,
//          1600 wide and 900 high with the entrance at the bottom. An exit is the number of
//          the node the light goes to, { room } for a side room's wheel, or null for a bare wall.
//          "main" lenses start a beam, "socket" is empty until a lens is put there, and a
//          "fixed" lens never moves.
//
// LIGHTS SIDE BY SIDE. While a truth isn't whole, every light that has reached its wheel stays on
// and locks its way, so the next one needs a way that shares no lens with it. A try of every way
// there is (everyWay and canReachAll below, and scripts/test-solve-the-riddle.mjs) says what goes:
//   - The right main lens never reaches a left room. So in a truth of three beams the left rooms
//     come first, from the front and the left lens, and a right room comes last, which is always
//     left for the right lens.
//   - The two right rooms never come in the same truth: some of the plain ways to one would block
//     the other.
//   - What still can block a later wheel are a few long detours through four sockets or more, such
//     as going to the lower left room past the upper left wheel. There the light moves over to
//     the shortest way from its main lens that leaves room (see wayThatLeavesRoom).

export const CENTRE = 0;
export const LEFT_HALL = 1;
export const RIGHT_HALL = 2;
export const BEHIND = 3;
export const L1 = 4;
export const L2 = 5;
export const R1 = 6;
export const R2 = 7;
export const ROOMS = [L1, L2, R1, R2];
export const AREA_NAMES = ["the centre", "the left hall", "the right hall", "behind the wheel", "the lower left room", "the upper left room", "the lower right room", "the upper right room"];

// Which areas lie next to each other. This is our own reading, not a fact from the dungeon:
// the plan draws unbroken walls between the centre and both halls, and between the centre and
// the space behind the wheel, where only the light crosses. We join those three directly to
// keep the walks short. A red doorway under the wheel in one picture supports the third.
const DOORS = [
  [CENTRE, LEFT_HALL], [CENTRE, RIGHT_HALL], [CENTRE, BEHIND], [CENTRE, L2], [CENTRE, R2],
  [LEFT_HALL, L1], [RIGHT_HALL, R1], [L1, L2], [R1, R2],
];

export const NODES = [
  // 0 to 2: the main lenses, front, left and right.
  { kind: "main", area: CENTRE, x: 985, y: 453, exits: [6, 11, null] },
  { kind: "main", area: CENTRE, x: 923, y: 361, exits: [7, 9, 14] },
  { kind: "main", area: CENTRE, x: 1047, y: 361, exits: [8, 10, 14] },
  // 3 to 5: the sockets of the left side rooms.
  { kind: "socket", area: L2, x: 523, y: 148, exits: [{ room: L2 }, 4] },
  { kind: "socket", area: L2, x: 523, y: 300, exits: [3, 5] },
  { kind: "socket", area: L1, x: 523, y: 510, exits: [4, 26, null] },
  // 6 to 8: behind the wheel, middle, left and right.
  { kind: "socket", area: BEHIND, x: 985, y: 148, exits: [22, 27, null] },
  { kind: "socket", area: BEHIND, x: 911, y: 233, exits: [23, 8, 9] },
  { kind: "socket", area: BEHIND, x: 1067, y: 233, exits: [28, 10, null] },
  // 9 to 13: the two halls' upper sockets, and the left hall's others.
  { kind: "socket", area: LEFT_HALL, x: 815, y: 400, exits: [22, 24, 7] },
  { kind: "socket", area: RIGHT_HALL, x: 1157, y: 400, exits: [27, 15, 14] },
  { kind: "socket", area: LEFT_HALL, x: 915, y: 576, exits: [12, 9, null] },
  { kind: "socket", area: LEFT_HALL, x: 801, y: 519, exits: [9, 5, 13] },
  { kind: "socket", area: LEFT_HALL, x: 740, y: 551, exits: [12, 25, null] },
  // 14 to 16: the right hall's others.
  { kind: "socket", area: RIGHT_HALL, x: 1113, y: 486, exits: [15, 16, null] },
  { kind: "socket", area: RIGHT_HALL, x: 1188, y: 516, exits: [17, 30, null] },
  { kind: "socket", area: RIGHT_HALL, x: 1098, y: 657, exits: [30, null] },
  // 17 to 21: the sockets of the right side rooms.
  { kind: "socket", area: R1, x: 1382, y: 499, exits: [20, null] },
  { kind: "socket", area: R2, x: 1437, y: 148, exits: [{ room: R2 }, 19, 29] },
  { kind: "socket", area: R2, x: 1437, y: 296, exits: [18, 20] },
  { kind: "socket", area: R1, x: 1437, y: 582, exits: [{ room: R1 }, 19, 21] },
  { kind: "socket", area: R1, x: 1437, y: 657, exits: [{ room: R1 }, 20] },
  // 22 to 30: the fixed lenses.
  { kind: "fixed", area: L2, x: 727, y: 148, exits: [3] },
  { kind: "fixed", area: LEFT_HALL, x: 683, y: 300, exits: [4] },
  { kind: "fixed", area: LEFT_HALL, x: 723, y: 335, exits: [13] },
  { kind: "fixed", area: LEFT_HALL, x: 703, y: 657, exits: [26] },
  { kind: "fixed", area: L1, x: 523, y: 657, exits: [{ room: L1 }] },
  { kind: "fixed", area: R2, x: 1240, y: 148, exits: [18] },
  { kind: "fixed", area: RIGHT_HALL, x: 1296, y: 296, exits: [19] },
  { kind: "fixed", area: RIGHT_HALL, x: 1257, y: 325, exits: [30] },
  { kind: "fixed", area: RIGHT_HALL, x: 1257, y: 657, exits: [21] },
];

export const MAIN_COUNT = 3;

// The number of steps from one area to another.
export function stepsBetween(from, to) {
  let reached = [from];
  for (let steps = 0; steps < AREA_NAMES.length; steps += 1) {
    if (reached.includes(to)) {
      return steps;
    }
    const next = [...reached];
    for (const [first, second] of DOORS) {
      if (reached.includes(first)) {
        next.push(second);
      }
      if (reached.includes(second)) {
        next.push(first);
      }
    }
    reached = next;
  }
  return AREA_NAMES.length;
}

// The answer for a floor without any locked light.
function isNeverLocked() {
  return false;
}

// Follows the light from a main lens. `turns` holds the chosen exit of every node, and
// `hasLens(node)` says whether a socket holds a lens. Returns { path, end }: the nodes the
// light passes (the main lens first) and where it stops: { kind: "wheel", room },
// { kind: "socket", node } for an empty one, { kind: "wall", node }, { kind: "loop", node }, or
// { kind: "locked", node } for a lens that another light has locked. `isLocked(node)` may be left
// out when no light is locked.
export function traceBeam(main, turns, hasLens, isLocked = isNeverLocked) {
  const path = [main];
  let node = main;
  while (true) {
    const exit = NODES[node].exits[turns[node]];
    if (exit === null) {
      return { path, end: { kind: "wall", node } };
    }
    if (typeof exit === "object") {
      return { path, end: { kind: "wheel", room: exit.room } };
    }
    if (path.includes(exit)) {
      return { path, end: { kind: "loop", node: exit } };
    }
    if (isLocked(exit)) {
      return { path, end: { kind: "locked", node: exit } };
    }
    if (NODES[exit].kind === "socket" && !hasLens(exit)) {
      return { path, end: { kind: "socket", node: exit } };
    }
    path.push(exit);
    node = exit;
  }
}

// What a missing lens counts for in bestWay. A turn counts 1, and no way needs this many.
const MISSING_LENS_COST = 1000;

// The way to a side room's wheel that takes the least work as the lenses stand now: the
// fewest lenses still missing, and among those the fewest turns still to make. `turns` and
// `hasLens` are the same as for traceBeam. With `turns` null, turns count for nothing. The way
// keeps clear of every node `isLocked(node)` names. Returns [{ node, turn }] from the main lens
// on, only for the nodes that can be turned. The list is empty when there is no way.
export function bestWay(room, turns, hasLens, isLocked = isNeverLocked) {
  // The least work found so far to bring the light to each node, and the step it came by.
  const costs = NODES.map((node, index) => {
    if (node.kind === "main" && !isLocked(index)) {
      return 0;
    }
    return Infinity;
  });
  const cameBy = NODES.map(() => {
    return null;
  });
  const isDone = NODES.map(() => {
    return false;
  });
  let best = { cost: Infinity, node: null, turn: null };
  while (true) {
    // The node that is reached with the least work goes on next.
    let nearest = null;
    costs.forEach((cost, node) => {
      if (!isDone[node] && cost < Infinity && (nearest === null || cost < costs[nearest])) {
        nearest = node;
      }
    });
    if (nearest === null || costs[nearest] >= best.cost) {
      break;
    }
    const from = nearest;
    isDone[from] = true;
    const { exits } = NODES[from];
    exits.forEach((exit, turn) => {
      let cost = costs[from];
      if (turns !== null) {
        cost += (turn - turns[from] + exits.length) % exits.length;
      }
      if (exit === null) {
        return;
      }
      if (typeof exit === "object") {
        if (exit.room === room && cost < best.cost) {
          best = { cost, node: from, turn };
        }
        return;
      }
      if (isLocked(exit)) {
        return;
      }
      if (NODES[exit].kind === "socket" && !hasLens(exit)) {
        cost += MISSING_LENS_COST;
      }
      if (cost < costs[exit]) {
        costs[exit] = cost;
        cameBy[exit] = { node: from, turn };
      }
    });
  }
  if (best.node === null) {
    return [];
  }
  // Back from the wheel to the main lens.
  const way = [];
  let step = { node: best.node, turn: best.turn };
  while (step !== null) {
    if (NODES[step.node].kind !== "fixed") {
      way.unshift(step);
    }
    step = cameBy[step.node];
  }
  return way;
}

// The floor never changes, so each room's shortest way is worked out once.
const shortestWays = new Map();

// The way to a side room that needs the fewest lenses when none is set yet, as bestWay
// gives it. The list is shared: don't change it.
export function shortestWay(room) {
  if (!shortestWays.has(room)) {
    const way = bestWay(room, null, () => {
      return false;
    });
    shortestWays.set(room, way);
  }
  return shortestWays.get(room);
}

// Every way of the light to each side room, worked out once.
const allWays = new Map();

// Every way the light can take to a side room, from any main lens: a list of
// { path: the nodes from the main lens on, turns: the exit each of them needs }, those with the
// fewest lenses first. The list is shared: don't change it.
export function everyWay(room) {
  if (allWays.has(room)) {
    return allWays.get(room);
  }
  const ways = [];
  // Goes on from the last node of a path to everything it can look at.
  function follow(path, turns) {
    const node = path[path.length - 1];
    NODES[node].exits.forEach((exit, turn) => {
      if (exit === null) {
        return;
      }
      if (typeof exit === "object") {
        if (exit.room === room) {
          ways.push({ path, turns: [...turns, turn] });
        }
      } else if (!path.includes(exit)) {
        follow([...path, exit], [...turns, turn]);
      }
    });
  }
  for (let main = 0; main < MAIN_COUNT; main += 1) {
    follow([main], []);
  }
  ways.sort((first, second) => {
    if (lensCount(first) !== lensCount(second)) {
      return lensCount(first) - lensCount(second);
    }
    return first.path.length - second.path.length;
  });
  allWays.set(room, ways);
  return ways;
}

// How many lenses a way needs.
function lensCount(way) {
  return way.path.filter((node) => {
    return NODES[node].kind === "socket";
  }).length;
}

// Whether a way keeps clear of a list of locked nodes.
function isClear(way, lockedNodes) {
  return way.path.every((node) => {
    return !lockedNodes.includes(node);
  });
}

// Whether each of these side rooms can still get a light of its own, one after the other, when
// the given nodes are locked.
export function canReachAll(rooms, lockedNodes) {
  if (rooms.length === 0) {
    return true;
  }
  const [room, ...others] = rooms;
  return everyWay(room).some((way) => {
    return isClear(way, lockedNodes) && canReachAll(others, [...lockedNodes, ...way.path]);
  });
}

// The way a light locks when it has reached the right side room by `path`: that way itself, or,
// when it would shut a later wheel of the same truth off, the shortest one from the same main lens
// that doesn't. `turns` holds the exits of all nodes, `lockedNodes` what is locked already, and
// `laterRooms` the rooms the truth still asks for, in order. Returns { path, turns, isMoved }.
export function wayThatLeavesRoom(room, path, turns, lockedNodes, laterRooms) {
  const ownTurns = path.map((node) => {
    return turns[node];
  });
  const own = { path, turns: ownTurns, isMoved: false };
  if (canReachAll(laterRooms, [...lockedNodes, ...path])) {
    return own;
  }
  const better = everyWay(room).find((way) => {
    return way.path[0] === path[0] && isClear(way, lockedNodes) && canReachAll(laterRooms, [...lockedNodes, ...way.path]);
  });
  if (better === undefined) {
    return own;
  }
  return { path: better.path, turns: better.turns, isMoved: true };
}

// The next area on the shortest walk from one area to another.
export function nextArea(from, to) {
  if (from === to) {
    return from;
  }
  const steps = stepsBetween(from, to);
  for (let area = 0; area < AREA_NAMES.length; area += 1) {
    if (stepsBetween(from, area) === 1 && stepsBetween(area, to) === steps - 1) {
      return area;
    }
  }
  return from;
}
