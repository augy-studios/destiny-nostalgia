// Where everything stands in Solve the Riddle's rooms, in metres: the walls of each of the
// eight areas, the lenses you see from it, its doorways, its lamps and where the camera stands.
// No 3D library is used here.
//
// A tenth of a metre is one unit of the plan players drew (js/games/solve-the-riddle-map.js):
// x goes right, y up, z towards the entrance, and the middle of the three main lenses is 0, 0.
// The plan has no scale; this one is read from how wide a pedestal looks in one screenshot.
// Each area is a set of its own, so the great hall can have the shape it has in the pictures. A
// lens that belongs to the next area stands just behind the opening its light comes through.

import { BEHIND, CENTRE, L1, L2, LEFT_HALL, NODES, R1, R2, RIGHT_HALL } from "../games/solve-the-riddle-map.js";
import { aimOf } from "./solve-the-riddle-plan.js";

// How high the middle of a lens hangs over the foot of its pedestal.
export const LENS_HEIGHT = 3.7;
// How high a fixed lens and its fork reach, upside down from the ceiling: twice the height of
// the lens itself.
export const HANGING_HEIGHT = LENS_HEIGHT * 2;
// How high the steps under the great wheel lead.
export const STEPS_HEIGHT = 1.7;
// How far behind a wall a lens of the next area stands.
const BEYOND = 4.6;

// A place on the plan in metres: [x, z].
function metres([x, y]) {
  return [(x - 985) / 10, (y - 361) / 10];
}

// Each area:
//   outline   the corners of its walls, going round
//   height    how high the walls are
//   style     which surfaces and lights it gets (see solve-the-riddle-scene-halls.js)
//   camera    where you stand and what you look at
//   doors     the doorways: which area they lead to, and a point in the wall
//   wheel     its wheel: middle, radius and the way it faces, or null
//   foes      where the Truthspeaker, the Lens Bearer and the Tormentor stand
//   friends   where the others in your party stand
//   doorway   in a hall: the doorway with the jade light behind an empty holder
//   pillars   in a side room: big pillars, placed where they hide nothing you need
//   drop      where a lens or a symbol somebody dropped floats
export const PLACES = {
  [CENTRE]: {
    outline: [[-11.5, -20], [11.5, -20], [20.5, -10], [21, 13], [15.5, 33], [-15.5, 33], [-21, 13], [-20.5, -10]],
    height: 18,
    style: "centre",
    camera: { from: [5.3, 1.9, 12.4], to: [-9.2, 6.2, -13.4] },
    doors: [{ to: LEFT_HALL, at: [-20.7, 5.2] }, { to: RIGHT_HALL, at: [20.7, 5.2] }, { to: BEHIND, at: [0, -20] }, { to: L2, at: [-16.6, -14.3] }, { to: R2, at: [16.6, -14.3] }],
    wheel: { at: [0, 11.3, -20.4], radius: 5.2, faces: 0 },
    foes: [[0, 4, -4], [6, 0, 4], [0.4, 0, 3.2]],
    friends: [[2.9, 0, 7.4], [3.9, 0, 5.4]],
    drop: [3, 1.5, 14],
  },
  [LEFT_HALL]: {
    outline: [[-31.7, -6], [-9, -6], [-4, 2], [-3, 34.5], [-31.7, 34.5]],
    height: 11,
    style: "hall",
    camera: { from: [-14.5, 1.9, 32.6], to: [-16.5, 3.1, 12] },
    doors: [{ to: CENTRE, at: [-3.9, 5.5] }, { to: L1, at: [-31.7, 20] }],
    wheel: null,
    foes: [[-20, 4, 14], [-21, 0, 12], [-15.5, 0, 20.5]],
    friends: [[-11, 0, 26.5], [-19, 0, 26]],
    drop: [-15, 1.5, 24],
    doorway: { at: [-17.2, 8], wide: 5.6, faces: 1, back: 13.4, grateSide: 1 },
  },
  [RIGHT_HALL]: {
    outline: [[3.5, -4], [9, -8], [31.7, -8], [31.7, 34.8], [3, 34.8], [3, 4]],
    height: 11,
    style: "hall",
    camera: { from: [8.2, 1.9, -4.6], to: [16.6, 3.1, 14] },
    doors: [{ to: CENTRE, at: [3, 8.5] }, { to: R1, at: [31.7, 20] }],
    wheel: null,
    foes: [[18, 4, 9], [21, 0, 10], [15.6, 0, 7.6]],
    friends: [[11, 0, 2.6], [17, 0, 0]],
    drop: [13, 1.5, 4],
    doorway: { at: [11.4, 25.4], wide: 5, faces: -1, back: 8.8, grateSide: -1 },
  },
  [BEHIND]: {
    outline: [[-18.5, -10.4], [-11, -24], [12, -24], [18.5, -10.4]],
    height: 11,
    style: "behind",
    camera: { from: [-11, 1.9, -17.4], to: [4, 3.9, -14.2] },
    doors: [{ to: CENTRE, at: [0, -10.4] }],
    wheel: null,
    foes: [[2, 4, -17], [2, 0, -17], [-1.5, 0, -16.8]],
    friends: [[-5, 0, -18.4], [-1.5, 0, -14]],
    drop: [-5, 1.5, -16],
  },
  [L1]: {
    outline: [[-56.4, 5.9], [-31.7, 5.9], [-31.7, 34.8], [-56.4, 34.8]],
    height: 11,
    style: "gold",
    camera: { from: [-33.2, 1.9, 15.4], to: [-47, 3.6, 23] },
    doors: [{ to: LEFT_HALL, at: [-31.7, 20] }, { to: L2, at: [-54.2, 5.9] }],
    wheel: { at: [-55.8, 5.2, 27.4], radius: 3.3, faces: Math.PI / 2 },
    foes: [[-43.2, 4.8, 23.8], [-49.6, 0, 20.4], [-41, 0, 21]],
    friends: [[-38.5, 0, 21.5], [-39, 0, 14]],
    drop: [-40.6, 1.7, 20.2],
    pillars: [{ at: [-36.8, 24.9], wide: 3.2 }, { at: [-49.1, 16.8], wide: 2.4 }, { at: [-39.4, 25.6], wide: 1.6 }, { at: [-42.9, 12.8], wide: 1.6 }],
  },
  [L2]: {
    outline: [[-56.4, -28.7], [-32.6, -28.7], [-32.6, 2.7], [-56.4, 2.7]],
    height: 11,
    style: "gold",
    camera: { from: [-34.2, 1.9, -0.6], to: [-45, 3.8, -14] },
    doors: [{ to: CENTRE, at: [-32.6, -12.4] }, { to: L1, at: [-54.2, 2.7] }],
    wheel: { at: [-47.6, 5.2, -28.1], radius: 3.3, faces: 0 },
    foes: [[-37.6, 4.8, -12], [-39, 0, -18.6], [-41, 0, -9]],
    friends: [[-37, 0, -7.4], [-41, 0, -2.6]],
    drop: [-39.6, 1.7, -9.8],
    pillars: [{ at: [-43.4, -11.2], wide: 2.3 }, { at: [-43.1, -1.8], wide: 2.4 }, { at: [-34.9, -14.2], wide: 2.8 }],
  },
  [R1]: {
    outline: [[32.6, 5.9], [57, 5.9], [57, 34.8], [32.6, 34.8]],
    height: 11,
    style: "red",
    camera: { from: [34, 1.9, 17.4], to: [46, 3.7, 20.8] },
    doors: [{ to: RIGHT_HALL, at: [32.6, 21.5] }, { to: R2, at: [43.8, 5.9] }],
    wheel: { at: [56.4, 5.2, 21], radius: 3.3, faces: -Math.PI / 2 },
    foes: [[45.4, 4.4, 15.6], [50.6, 0, 14.6], [41.6, 0, 18.6]],
    friends: [[38, 0, 22.6], [36.6, 0, 25]],
    drop: [40.4, 1.7, 18.4],
    pillars: [{ at: [42.2, 13.4], wide: 2.1 }, { at: [49, 16.8], wide: 1.6 }, { at: [42.3, 23.6], wide: 1.6 }, { at: [39.2, 26.3], wide: 2.4 }],
  },
  [R2]: {
    outline: [[33.4, -28.7], [50.4, -28.7], [57.5, -20.4], [57.5, 2.7], [33.4, 2.7]],
    height: 11,
    style: "red",
    camera: { from: [34.8, 1.9, -1.4], to: [46.2, 3.8, -16] },
    doors: [{ to: CENTRE, at: [33.4, -12.4] }, { to: R1, at: [43.8, 2.7] }],
    wheel: { at: [53.4, 5.2, -24.2], radius: 3.3, faces: -0.86 },
    foes: [[41.6, 4.4, -14.6], [51.6, 0, -13.4], [40.6, 0, -10.4]],
    friends: [[39.4, 0, -5], [44, 0, -1.6]],
    drop: [40.6, 1.7, -10.8],
    pillars: [{ at: [36.7, -9.2], wide: 2.1 }, { at: [48.4, -7.8], wide: 2.8 }, { at: [35.6, -16.6], wide: 2.6 }, { at: [49.4, -4.8], wide: 3 }],
  },
};

// Whether a point lies inside an outline.
function isInside([x, z], outline) {
  let isIn = false;
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    if (corner[1] > z !== next[1] > z && x < ((next[0] - corner[0]) * (z - corner[1])) / (next[1] - corner[1]) + corner[0]) {
      isIn = !isIn;
    }
  });
  return isIn;
}

// Where a line from inside leaves the outline: { point, wall } (the number of the wall).
function leavesAt(from, to, outline) {
  const wayX = to[0] - from[0];
  const wayZ = to[1] - from[1];
  let best = { share: Infinity, wall: 0 };
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    const sideX = next[0] - corner[0];
    const sideZ = next[1] - corner[1];
    const cross = wayX * sideZ - wayZ * sideX;
    if (Math.abs(cross) < 0.0001) {
      return;
    }
    const share = ((corner[0] - from[0]) * sideZ - (corner[1] - from[1]) * sideX) / cross;
    const along = ((corner[0] - from[0]) * wayZ - (corner[1] - from[1]) * wayX) / cross;
    if (share > 0.001 && share < best.share && along >= -0.001 && along <= 1.001) {
      best = { share, wall: index };
    }
  });
  return { point: [from[0] + wayX * best.share, from[1] + wayZ * best.share], wall: best.wall };
}

// Works out what an area shows of the light's ways. Returns
//   nodes     a Map from the number of a lens to { x, y, z, isOwn }: y is the foot of its pedestal
//   openings  [{ wall, point: [x, z] }] where doorways and the light go through the walls
//   segment(node, turn)  where the light goes from a lens in this area: { from, to }, each
//             [x, y, z], or null when nothing of it can be seen from here
export function layOut(area) {
  const { outline, doors, wheel, style } = PLACES[area];
  const nodes = new Map();
  const openings = [];

  // Raises a lens that stands on the steps under the great wheel.
  function footOf(z) {
    if (style === "centre" && z < -19) {
      return STEPS_HEIGHT;
    }
    return 0;
  }
  NODES.forEach((node, index) => {
    const [x, z] = metres([node.x, node.y]);
    if (node.area === area && isInside([x, z], outline)) {
      nodes.set(index, { x, y: 0, z, isOwn: true });
    }
  });

  // Puts a lens of another area behind the wall the light to or from it goes through.
  function addBeyond(own, other) {
    if (nodes.has(other)) {
      return;
    }
    const from = [nodes.get(own).x, nodes.get(own).z];
    const { point, wall } = leavesAt(from, metres([NODES[other].x, NODES[other].y]), outline);
    const length = Math.hypot(point[0] - from[0], point[1] - from[1]);
    const share = (length + BEYOND) / length;
    const z = from[1] + (point[1] - from[1]) * share;
    nodes.set(other, { x: from[0] + (point[0] - from[0]) * share, y: footOf(z), z, isOwn: false });
    openings.push({ wall, point });
  }
  const owned = [...nodes.keys()];
  for (const own of owned) {
    for (const exit of NODES[own].exits) {
      if (Number.isInteger(exit)) {
        addBeyond(own, exit);
      }
    }
    NODES.forEach((node, other) => {
      if (node.exits.includes(own)) {
        addBeyond(own, other);
      }
    });
  }
  // More light may cross the walls than each lens's first way.
  for (const own of owned) {
    NODES.forEach((node, other) => {
      const isJoined = NODES[own].exits.includes(other) || node.exits.includes(own);
      if (isJoined && !nodes.get(other).isOwn) {
        const from = nodes.get(own);
        const to = nodes.get(other);
        openings.push(leavesAt([from.x, from.z], [to.x, to.z], outline));
      }
    });
  }
  for (const { at } of doors) {
    const middle = outline.reduce((sum, corner) => {
      return [sum[0] + corner[0] / outline.length, sum[1] + corner[1] / outline.length];
    }, [0, 0]);
    openings.push(leavesAt(middle, [middle[0] + (at[0] - middle[0]) * 1.2, middle[1] + (at[1] - middle[1]) * 1.2], outline));
  }

  function segment(node, turn) {
    if (!nodes.has(node)) {
      return null;
    }
    const start = nodes.get(node);
    const from = [start.x, start.y + LENS_HEIGHT, start.z];
    const exit = NODES[node].exits[turn];
    if (Number.isInteger(exit) && nodes.has(exit)) {
      const end = nodes.get(exit);
      return { from, to: [end.x, end.y + LENS_HEIGHT, end.z] };
    }
    if (!start.isOwn) {
      return null;
    }
    if (exit !== null && typeof exit === "object") {
      return { from, to: wheel.at };
    }
    const { point } = leavesAt([start.x, start.z], metres(aimOf(node, turn)), outline);
    return { from, to: [point[0], LENS_HEIGHT, point[1]] };
  }
  return { nodes, openings, segment };
}

// Which way a lens looks when it is turned to `turn`, as an angle round the upright: 0 is
// towards the entrance.
export function headingOf(layout, node, turn) {
  const way = layout.segment(node, turn);
  if (way !== null) {
    return Math.atan2(way.to[0] - way.from[0], way.to[2] - way.from[2]);
  }
  const [toX, toZ] = metres(aimOf(node, turn));
  const [fromX, fromZ] = metres([NODES[node].x, NODES[node].y]);
  return Math.atan2(toX - fromX, toZ - fromZ);
}
