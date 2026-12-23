// Fishing: the shape of the raft's inner edge, for the two ponds that have one.
// The planks (fishing-set.js) are laid along it, and in rough weather the water
// breaks against it (the ponds' looks, scene-wall.js).

// The left half, from its far end to the middle, [x, z]; the right half mirrors it.
export const RAFT_EDGE = [[-6.9, -11.4], [-6.3, -9.8], [-6.1, -8.0], [-6.1, -6.6], [-5.7, -5.5], [-4.8, -4.85], [-2.7, -4.5], [0, -4.45]];

// The whole edge from left to right, leaving out the ends of its arms, which
// are too far off to matter.
function wholeEdge() {
  const left = RAFT_EDGE.slice(1);
  const right = left.slice(0, -1).reverse().map(function mirrored(point) {
    return [-point[0], point[1]];
  });
  return left.concat(right);
}

// What the water breaks against (see scene-wall.js).
export const RAFT_WALL = { line: wholeEdge(), top: 0 };
