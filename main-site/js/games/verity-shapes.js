// The shapes of Verity and the little maths around them. Three flat (2D)
// shapes: C circle, S square, T triangle. Two flat shapes make a solid (3D)
// shape, written as the two letters in alphabetical order:
//   CC sphere, SS cube, TT pyramid, CS cylinder, CT cone, ST prism.
// The callout (the "key") is the three flat shapes the inside statues hold,
// left to right, always one each of C, S and T. The outside statue under
// inside statue i must end up as the solid made from the OTHER two shapes.
// This file is pure: no DOM, no clock, no random.

export const SHAPES = ["C", "S", "T"];
export const SHAPE_NAMES = { C: "Circle", S: "Square", T: "Triangle" };
export const SOLID_NAMES = { CC: "Sphere", SS: "Cube", TT: "Pyramid", CS: "Cylinder", CT: "Cone", ST: "Prism" };
export const SOLIDS = ["CC", "SS", "TT", "CS", "CT", "ST"];

// The solid made from two flat shapes, as two letters in alphabetical order.
export function solidOf(first, second) {
  const letters = [first, second];
  letters.sort();
  return letters.join("");
}

// The solid an outside statue needs when its inside statue holds this shape:
// the other two shapes (C needs ST, S needs CT, T needs CS).
export function needOf(shape) {
  const others = SHAPES.filter((candidate) => {
    return candidate !== shape;
  });
  return solidOf(others[0], others[1]);
}

// All six possible keys as three-letter strings ("CST", "CTS", ...).
export function allKeys() {
  const keys = [];
  for (const first of SHAPES) {
    for (const second of SHAPES) {
      for (const third of SHAPES) {
        if (first !== second && second !== third && first !== third) {
          keys.push(first + second + third);
        }
      }
    }
  }
  return keys;
}

// True when every statue holds the solid its inside statue needs.
export function isSolved(statues, key) {
  for (let index = 0; index < 3; index += 1) {
    if (statues[index] !== needOf(key[index])) {
      return false;
    }
  }
  return true;
}

// The different flat shapes inside a solid ("CC" gives ["C"], "CS" gives ["C", "S"]).
function shapesIn(solid) {
  if (solid[0] === solid[1]) {
    return [solid[0]];
  }
  return [solid[0], solid[1]];
}

// A solid with one copy of a flat shape taken out and another put in.
function replaceShape(solid, removed, added) {
  const rest = solid.replace(removed, "");
  return solidOf(rest, added);
}

// Every swap that changes something: dissect shape x at statue i and shape y
// at statue j (i before j, x and y different) and the two shapes trade places.
// Returns [{ first, firstShape, second, secondShape, statues }].
function swapsFrom(statues) {
  const swaps = [];
  for (let first = 0; first < 3; first += 1) {
    for (let second = first + 1; second < 3; second += 1) {
      for (const firstShape of shapesIn(statues[first])) {
        for (const secondShape of shapesIn(statues[second])) {
          if (firstShape !== secondShape) {
            const next = statues.slice();
            next[first] = replaceShape(statues[first], firstShape, secondShape);
            next[second] = replaceShape(statues[second], secondShape, firstShape);
            swaps.push({ first, firstShape, second, secondShape, statues: next });
          }
        }
      }
    }
  }
  return swaps;
}

// Breadth first search from the current statues to the solved ones. Returns
// the shortest list of swaps, or null if no list reaches it.
function shortestSwaps(statues, key) {
  const startName = statues.join("|");
  const cameFrom = new Map();
  cameFrom.set(startName, null);
  let frontier = [statues.slice()];
  if (isSolved(statues, key)) {
    return [];
  }
  while (frontier.length > 0) {
    const nextFrontier = [];
    for (const current of frontier) {
      const currentName = current.join("|");
      for (const swap of swapsFrom(current)) {
        const nextName = swap.statues.join("|");
        if (!cameFrom.has(nextName)) {
          cameFrom.set(nextName, { from: currentName, swap });
          if (isSolved(swap.statues, key)) {
            const path = [];
            let walkName = nextName;
            while (cameFrom.get(walkName) !== null) {
              const step = cameFrom.get(walkName);
              path.unshift(step.swap);
              walkName = step.from;
            }
            return path;
          }
          nextFrontier.push(swap.statues);
        }
      }
    }
    frontier = nextFrontier;
  }
  return null;
}

// The fewest swaps (a swap is two dissections) that turn the statues into the
// solved ones for this key. 0 when already solved; null if it cannot be done.
export function minimumSwaps(statues, key) {
  const path = shortestSwaps(statues, key);
  if (path === null) {
    return null;
  }
  return path.length;
}

// The dissections of a shortest solution, in order, as [{ s, x }]: statue
// index and flat shape. Two in a row make one swap. Empty when solved.
export function dissectPlan(statues, key) {
  const path = shortestSwaps(statues, key);
  const halves = [];
  if (path === null) {
    return halves;
  }
  for (const swap of path) {
    halves.push({ s: swap.first, x: swap.firstShape });
    halves.push({ s: swap.second, x: swap.secondShape });
  }
  return halves;
}
