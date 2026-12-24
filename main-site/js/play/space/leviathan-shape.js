// The shape of the Leviathan, the world-eating flagship of the Cabal emperor Calus. It
// follows Bungie's own plan of the ship (top, side, front and back view) and its
// paintings, but every surface is modelled here.
//
// The ship is one mesh in a space of its own: nose toward +z, up +y, its left side
// (port) toward +x. One unit is its width; from the lower lip to the engines
// it is about 2.6 long. Its colours and light, and the stop it
// belongs to, are in leviathan-ship.js.
//
// Two numbers name a place on the hull: `around` runs once round it (0 along the top,
// 0.25 to port, 0.5 along the keel) and `along` from the mouth (0) back to the stern.

import { seededRandom } from "./noise.js";

// What a piece of the ship is made of, as the shader is told.
export const MAKES = { hull: 0, lip: 1, gullet: 2, throat: 3, dome: 4, machine: 5, gold: 6, terrace: 7, tooth: 8, works: 9, pad: 10, engine: 11, rock: 12 };

// The broken world it is about to swallow: a ball of split blocks that hangs in the mouth. Its
// middle in the ship's space, and its radius.
export const PREY = { middle: [-0.06, 0.145, 0.05], radius: 0.108 };

/* The outlines. */

// One half of the hull cut across, from the middle of the top to the middle of the
// keel, as [share of the half width, height from -1 to 1]. The mouth is a rounded triangle on
// its flat side; further back the shoulders fill out.
const MOUTH_OUTLINE = [[0, 1], [0.17, 0.965], [0.35, 0.8], [0.58, 0.4], [0.8, -0.03], [0.95, -0.4], [1, -0.63], [0.955, -0.83], [0.8, -0.955], [0.45, -1], [0, -1]];
const HULL_OUTLINE = [[0, 1], [0.24, 0.95], [0.48, 0.78], [0.7, 0.5], [0.87, 0.17], [0.975, -0.14], [1, -0.36], [0.95, -0.55], [0.78, -0.74], [0.45, -0.93], [0, -1]];

// The hull from the lip to the stern: [along, half width, top, bottom, how far the
// outline has turned from the mouth's into the hull's].
const HULL_STATIONS = [
  [0.1, 0.432, 0.238, -0.255, 0],
  [0, 0.44, 0.244, -0.26, 0],
  [-0.2, 0.455, 0.258, -0.268, 0.12],
  [-0.5, 0.471, 0.276, -0.282, 0.4],
  [-0.9, 0.482, 0.29, -0.315, 0.8],
  [-1.3, 0.484, 0.292, -0.345, 1],
  [-1.6, 0.478, 0.288, -0.35, 1],
  [-1.9, 0.463, 0.278, -0.32, 1],
  [-2.15, 0.436, 0.258, -0.262, 1],
  [-2.35, 0.41, 0.245, -0.24, 1],
  [-2.7, 0.4, 0.235, -0.23, 1],
];

// The joints that run right round the hull: [along, depth]. The first divides the collar
// behind the lip from the rest.
export const SEAMS = [[-0.2, 0.012], [-1.02, 0.005], [-1.98, 0.007]];

// The mouth leans back: this far for each unit of height, less and less further back.
export const LEAN = 0.42;
const LEAN_REACH = 1.5;
export const LOWER_LIP = -0.26;

// The lip is a round roll this thick.
const LIP_RADIUS = 0.008;

// The gullet: how deep it goes, and the glowing throat at its end as [half width, top,
// bottom].
export const GULLET_DEPTH = 0.36;
const THROAT = [0.265, 0.125, -0.13];

// The domes on the hull: [across, along, half width, half length, how much of its height
// stands out]. Those off the middle stand on both sides.
const DOMES = [
  [0, -1.84, 0.135, 0.31, 0.62],
  [0.175, -1.27, 0.05, 0.125, 0.8],
  [0.31, -1.61, 0.068, 0.175, 0.8],
  [0.375, -1.1, 0.046, 0.115, 0.8],
];
// The long blister on each flank: [across, height, along, half width, half length].
const BLISTER = [0.42, -0.075, -1.65, 0.088, 0.48];

// How finely each quality level is cut, and how many of the small things it has.
//   corners, steps  points round the hull, and rows along it
//   domeCorners, domeSteps  the same for a dome
//   towers          buildings of the palace; blocks: machines in the gullet
//   studs           round machines on the gullet's walls; works: ribs on the flanks
//   teeth, tubes    ribs on the lower lip, and sides of an engine tube
//   prey            points round the broken world in the mouth, and half as many rows
const DETAIL = {
  ultra: { corners: 118, steps: 58, domeCorners: 28, domeSteps: 14, towers: 350, blocks: 190, studs: 230, works: 120, teeth: 34, tubes: 18, prey: 60, isPlain: false },
  high: { corners: 84, steps: 40, domeCorners: 20, domeSteps: 10, towers: 210, blocks: 100, studs: 115, works: 80, teeth: 34, tubes: 12, prey: 42, isPlain: false },
  medium: { corners: 54, steps: 26, domeCorners: 14, domeSteps: 7, towers: 90, blocks: 36, studs: 46, works: 36, teeth: 24, tubes: 7, prey: 26, isPlain: false },
  low: { corners: 32, steps: 15, domeCorners: 9, domeSteps: 5, towers: 40, blocks: 12, studs: 8, works: 12, teeth: 16, tubes: 4, prey: 16, isPlain: true },
};

// A smooth line through four numbers, `share` of the way from the second to the third.
function smoothBetween(before, from, to, after, share) {
  const bend = (to - before) * 0.5;
  const nextBend = (after - from) * 0.5;
  const squared = share * share;
  const cubed = squared * share;
  return from * (2 * cubed - 3 * squared + 1) + bend * (cubed - 2 * squared + share) + to * (3 * squared - 2 * cubed) + nextBend * (cubed - squared);
}

// The point of an outline at `share` of the way from the top to the keel.
function outlinePoint(outline, share) {
  const last = outline.length - 1;
  const place = Math.min(Math.max(share, 0), 1) * last;
  const index = Math.min(Math.floor(place), last - 1);
  // Beyond both ends the line goes on as the other half's mirror image.
  let before = [-outline[1][0], outline[1][1]];
  if (index > 0) {
    before = outline[index - 1];
  }
  let after = [-outline[last - 1][0], outline[last - 1][1]];
  if (index + 2 <= last) {
    after = outline[index + 2];
  }
  return [0, 1].map((axis) => {
    return smoothBetween(before[axis], outline[index][axis], outline[index + 1][axis], after[axis], place - index);
  });
}

// The hull's measures at a place along it: [half width, top, bottom, outline].
function stationAt(along) {
  let index = 1;
  while (index < HULL_STATIONS.length - 3 && along < HULL_STATIONS[index + 1][0]) {
    index += 1;
  }
  const from = HULL_STATIONS[index];
  const to = HULL_STATIONS[index + 1];
  const share = Math.min(Math.max((along - from[0]) / (to[0] - from[0]), 0), 1);
  return [1, 2, 3, 4].map((part) => {
    return smoothBetween(HULL_STATIONS[index - 1][part], from[part], to[part], HULL_STATIONS[index + 2][part], share);
  });
}

// Eases from 0 to 1 as `value` goes from `low` to `high`.
function ease(low, high, value) {
  const share = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return share * share * (3 - 2 * share);
}

// How far a point of the hull is set back because the mouth leans and is bowed.
function setBack(across, height, along) {
  const share = 1 - ease(0, LEAN_REACH, -along);
  return (LEAN * (height - LOWER_LIP) + 0.2 * across * across) * share;
}

// A point of the hull, `inset` below its surface.
function hullPoint(around, along, inset) {
  const station = stationAt(along);
  let turn = around - Math.floor(around);
  let side = 1;
  if (turn > 0.5) {
    turn = 1 - turn;
    side = -1;
  }
  const middle = (station[1] + station[2]) / 2;
  const half = (station[1] - station[2]) / 2;

  // The outline here, for a share of the way down.
  function flatPoint(share) {
    const first = outlinePoint(MOUTH_OUTLINE, share);
    const second = outlinePoint(HULL_OUTLINE, share);
    return [(first[0] + (second[0] - first[0]) * station[3]) * station[0], middle + (first[1] + (second[1] - first[1]) * station[3]) * half];
  }

  const point = flatPoint(turn * 2);
  const ahead = flatPoint(Math.min(turn * 2 + 0.01, 1));
  const behind = flatPoint(Math.max(turn * 2 - 0.01, 0));
  const length = Math.hypot(ahead[0] - behind[0], ahead[1] - behind[1]);
  let outwardAcross = (behind[1] - ahead[1]) / length;
  const outwardUp = (ahead[0] - behind[0]) / length;
  if (turn === 0 || turn === 0.5) {
    outwardAcross = 0;
  }
  const across = Math.max(point[0] - outwardAcross * inset, 0) * side;
  const height = point[1] - outwardUp * inset;
  return [across, height, along - setBack(across, height, along)];
}

// A point on the wall of the gullet: `depth` runs from the lip (0) to the throat (1).
function gulletPoint(around, depth) {
  const along = -0.004 - depth * GULLET_DEPTH;
  // Four frames stand out from the wall like the rings of a windpipe.
  let frame = 0;
  for (const place of [0.16, 0.34, 0.52, 0.7]) {
    frame = Math.max(frame, 1 - Math.abs(depth - place) / 0.022);
  }
  const wall = hullPoint(around, Math.max(along, -0.3), 2 * LIP_RADIUS + 0.055 * ease(0, 0.14, depth) + 0.012 * Math.min(frame * 2, 1) * Math.max(Math.sign(frame), 0));
  let turn = around - Math.floor(around);
  let side = 1;
  if (turn > 0.5) {
    turn = 1 - turn;
    side = -1;
  }
  const flat = outlinePoint(MOUTH_OUTLINE, turn * 2);
  const middle = (THROAT[1] + THROAT[2]) / 2;
  const throat = [flat[0] * THROAT[0] * side, middle + flat[1] * (THROAT[1] - THROAT[2]) * 0.5, -GULLET_DEPTH - 0.1];
  const narrowing = Math.pow(ease(0.05, 1.15, depth), 1.15) * 1.012;
  return [0, 1, 2].map((axis) => {
    return wall[axis] + (throat[axis] - wall[axis]) * Math.min(narrowing, 1);
  });
}

/* Putting surfaces together. */

// Collects the ship's surfaces into one geometry. Every point has a "make" (what it is of,
// from MAKES, and a number from 0 to 1 that sets one piece apart from the next) and a
// "place" (two numbers that say where on its surface it lies, for the patterns).
function createBuilder(THREE) {
  const positions = [];
  const normals = [];
  const makes = [];
  const places = [];
  const indices = [];
  const corner = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();

  // Adds one point and returns its number.
  function addPoint(point, normal, make, tone, place) {
    positions.push(point[0], point[1], point[2]);
    normals.push(normal.x, normal.y, normal.z);
    makes.push(make, tone);
    places.push(place[0], place[1]);
    return positions.length / 3 - 1;
  }

  // Adds a smooth sheet through rows of points, each row a closed ring that starts at the
  // top and turns toward port. With rows that follow one another from front to back the
  // sheet faces outward; `isInside` turns it round. `placeOf(row, index)` gives the "place"
  // of a point, and index may be one past the end.
  function addRings(rows, isInside, make, tone, placeOf) {
    const across = rows[0].length;
    const sums = rows.map((row) => {
      return row.map(() => {
        return new THREE.Vector3();
      });
    });
    const triangles = [];
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let index = 0; index < across; index += 1) {
        const next = index + 1;
        triangles.push([[row, index], [row + 1, index], [row, next]], [[row, next], [row + 1, index], [row + 1, next]]);
      }
    }
    for (const triangle of triangles) {
      if (!isInside) {
        triangle.reverse();
      }
      const points = triangle.map((spot) => {
        return rows[spot[0]][spot[1] % across];
      });
      corner.fromArray(points[0]);
      sideA.fromArray(points[1]).sub(corner);
      sideB.fromArray(points[2]).sub(corner);
      sideA.cross(sideB);
      for (const spot of triangle) {
        sums[spot[0]][spot[1] % across].add(sideA);
      }
    }
    // The first point of each row comes twice, so that its place can run on to the end.
    const start = positions.length / 3;
    rows.forEach((row, rowIndex) => {
      for (let index = 0; index <= across; index += 1) {
        const sum = sums[rowIndex][index % across];
        addPoint(row[index % across], sum.clone().normalize(), make, tone, placeOf(rowIndex, index));
      }
    });
    for (const triangle of triangles) {
      for (const spot of triangle) {
        indices.push(start + spot[0] * (across + 1) + spot[1]);
      }
    }
  }

  // Adds a block with flat sides that stands on a `frame` (see frameFrom). `size` is
  // [half width, half length, height], `sides` how many it has (4 is a box), and `taper`
  // how much of its width is left at the top. It starts `sunk` below the surface.
  function addBlock(frame, size, sides, taper, make, tone, sunk) {
    const ring = [];
    for (let index = 0; index < sides; index += 1) {
      const angle = ((index + 0.5) / sides) * Math.PI * 2;
      const reach = 1 / Math.cos(Math.PI / sides);
      ring.push([Math.cos(angle) * reach, Math.sin(angle) * reach]);
    }

    // A corner of the block at the foot (0) or the top (1).
    function cornerAt(index, level) {
      const spot = ring[index % sides];
      let share = 1;
      if (level === 1) {
        share = taper;
      }
      const point = frame.point.clone();
      point.addScaledVector(frame.side, spot[0] * size[0] * share);
      point.addScaledVector(frame.onward, spot[1] * size[1] * share);
      point.addScaledVector(frame.normal, size[2] * level - sunk * (1 - level));
      return point;
    }

    for (let index = 0; index < sides; index += 1) {
      const corners = [cornerAt(index, 0), cornerAt(index + 1, 0), cornerAt(index + 1, 1), cornerAt(index, 1)];
      const normal = corners[1].clone().sub(corners[0]).cross(corners[3].clone().sub(corners[0])).normalize();
      const outward = corners[0].clone().add(corners[1]).multiplyScalar(0.5).sub(frame.point);
      const isFacingIn = normal.dot(outward) < 0;
      if (isFacingIn) {
        normal.negate();
      }
      const spots = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const numbers = corners.map((point, spot) => {
        return addPoint(point.toArray(), normal, make, tone, spots[spot]);
      });
      if (isFacingIn) {
        numbers.reverse();
      }
      indices.push(numbers[0], numbers[1], numbers[2], numbers[0], numbers[2], numbers[3]);
    }
    if (taper > 0.06) {
      const numbers = ring.map((spot, index) => {
        return addPoint(cornerAt(index, 1).toArray(), frame.normal, make, tone, [0.5, 1]);
      });
      const first = new THREE.Vector3().subVectors(cornerAt(1, 1), cornerAt(0, 1));
      const second = new THREE.Vector3().subVectors(cornerAt(2, 1), cornerAt(0, 1));
      if (first.cross(second).dot(frame.normal) < 0) {
        numbers.reverse();
      }
      for (let index = 1; index < sides - 1; index += 1) {
        indices.push(numbers[0], numbers[index], numbers[index + 1]);
      }
    }
  }

  return {
    addRings,
    addBlock,
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("make", new THREE.BufferAttribute(new Float32Array(makes), 2));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

// Where a thing can stand on a surface: the point, the way out of the surface, the way on
// along it and the way across. `pointAt(around, along)` is the surface, and `step`
// says how far to look to find its slope; a negative step means the inside of it.
function frameFrom(THREE, pointAt, around, along, step) {
  const point = new THREE.Vector3().fromArray(pointAt(around, along));
  const onward = new THREE.Vector3().fromArray(pointAt(around, along + Math.abs(step))).sub(point).normalize();
  const side = new THREE.Vector3().fromArray(pointAt(around + step, along)).sub(new THREE.Vector3().fromArray(pointAt(around - step, along))).normalize();
  const normal = new THREE.Vector3().crossVectors(onward, side).normalize();
  side.crossVectors(normal, onward).normalize();
  return { point, normal, onward, side };
}

// The hull's own surface, for frameFrom.
function hullSurface(around, along) {
  return hullPoint(around, along, 0);
}

/* The parts of the ship. */

// The plates of the hull, the roll of the lip, the gullet and the throat.
function addBody(builder, detail) {
  const corners = detail.corners;

  // A ring of points made by `pointAt(around)`.
  function ringOf(pointAt) {
    const ring = [];
    for (let index = 0; index < corners; index += 1) {
      ring.push(pointAt(index / corners));
    }
    return ring;
  }

  // The rows: evenly spread, with five more across every joint.
  const cuts = [];
  for (let index = 0; index <= detail.steps; index += 1) {
    cuts.push([-2.15 * (index / detail.steps), 0]);
  }
  for (const seam of SEAMS) {
    cuts.push([seam[0] + 0.009, 0], [seam[0] + 0.005, seam[1]], [seam[0], seam[1]], [seam[0] - 0.005, seam[1]], [seam[0] - 0.009, 0]);
  }
  // The stern: a step in, a narrow waist and the plate the engines stand on.
  cuts.push([-2.165, 0.012], [-2.172, 0.05], [-2.3, 0.065], [-2.42, 0.05], [-2.425, 0.3]);
  const sorted = cuts.sort((first, second) => {
    return second[0] - first[0];
  });
  const spaced = sorted.filter((cut, index) => {
    return index === 0 || sorted[index - 1][0] - cut[0] > 0.0035;
  });
  const hullRows = spaced.map((cut) => {
    return ringOf((around) => {
      return hullPoint(around, cut[0], cut[1]);
    });
  });
  builder.addRings(hullRows, false, MAKES.hull, 0, (row, index) => {
    return [index / corners, spaced[row][0]];
  });

  // The lip: half a circle from the outside of the hull to the inside.
  const lipRows = [];
  for (let step = 0; step <= 6; step += 1) {
    const angle = (step / 6) * Math.PI;
    lipRows.push(
      ringOf((around) => {
        const point = hullPoint(around, 0, LIP_RADIUS * (1 - Math.cos(angle)) - 0.004 * Math.sin(angle));
        point[2] += LIP_RADIUS * 1.25 * Math.sin(angle);
        return point;
      })
    );
  }
  builder.addRings(lipRows, true, MAKES.lip, 0, (row, index) => {
    return [index / corners, row / 6];
  });

  // The gullet, with a row on each side of every frame.
  let depths = [0, 0.06, 0.13, 0.14, 0.155, 0.165, 0.18, 0.19, 0.25, 0.31, 0.32, 0.335, 0.345, 0.36, 0.37, 0.43, 0.49, 0.5, 0.515, 0.525, 0.54, 0.55, 0.62, 0.67, 0.68, 0.695, 0.705, 0.72, 0.73, 0.82, 0.91, 1];
  if (detail.isPlain) {
    depths = [0, 0.1, 0.3, 0.5, 0.75, 1];
  }
  const gulletRows = depths.map((depth) => {
    return ringOf((around) => {
      return gulletPoint(around, depth);
    });
  });
  builder.addRings(gulletRows, true, MAKES.gullet, 0, (row, index) => {
    return [index / corners, depths[row]];
  });

  // The throat: a shallow bowl of fire.
  const middle = [0, (THROAT[1] + THROAT[2]) / 2, -GULLET_DEPTH - 0.24];
  const throatRows = [1, 0.7, 0.35, 0.01].map((share) => {
    return ringOf((around) => {
      return gulletPoint(around, 1).map((value, axis) => {
        return middle[axis] + (value - middle[axis]) * share;
      });
    });
  });
  builder.addRings(throatRows, true, MAKES.throat, 0, (row, index) => {
    return [index / corners, row / 3];
  });
}

// An egg-shaped dome, long along z. Its place is [once round it, -1 back to 1 front].
function addEgg(builder, detail, centre, size, make, tone) {
  const rows = [];
  for (let step = 0; step <= detail.domeSteps; step += 1) {
    const angle = 0.02 + (step / detail.domeSteps) * (Math.PI - 0.04);
    const ring = [];
    for (let index = 0; index < detail.domeCorners; index += 1) {
      const turn = (index / detail.domeCorners) * Math.PI * 2;
      ring.push([centre.x + Math.sin(turn) * Math.sin(angle) * size.x, centre.y + Math.cos(turn) * Math.sin(angle) * size.y, centre.z + Math.cos(angle) * size.z]);
    }
    rows.push(ring);
  }
  builder.addRings(rows, false, make, tone, (row, index) => {
    return [index / detail.domeCorners, Math.cos(0.02 + (row / detail.domeSteps) * (Math.PI - 0.04))];
  });
}

// Finds how far round the hull a point `across` from the middle of its upper side lies.
function aroundAt(across, along) {
  let low = 0;
  let high = 0.3;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (hullPoint(middle, along, 0)[0] < across) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

// The domes and blisters. Returns the large ones as { centre, size } for the shader,
// which works out the shadows they throw.
function addDomes(THREE, builder, detail) {
  const large = [];
  for (const dome of DOMES) {
    let sides = [1, -1];
    if (dome[0] === 0) {
      sides = [1];
    }
    for (const side of sides) {
      const frame = frameFrom(THREE, hullSurface, side * aroundAt(dome[0], dome[1]), dome[1], 0.004);
      const centre = frame.point.clone().addScaledVector(frame.normal, dome[2] * (dome[4] - 1));
      large.push({ centre, size: new THREE.Vector3(dome[2], dome[2], dome[3]) });
    }
  }
  for (const side of [1, -1]) {
    large.push({ centre: new THREE.Vector3(BLISTER[0] * side, BLISTER[1], BLISTER[2]), size: new THREE.Vector3(BLISTER[3], BLISTER[3] * 1.35, BLISTER[4]) });
  }
  large.forEach((dome, index) => {
    addEgg(builder, detail, dome.centre, dome.size, MAKES.dome, (index + 0.5) / large.length);
  });
  // A row of small ones along the edge of the stern.
  if (!detail.isPlain) {
    const small = Object.assign({}, detail, { domeCorners: Math.round(detail.domeCorners * 0.45), domeSteps: Math.round(detail.domeSteps * 0.45) });
    for (let index = -6; index <= 6; index += 1) {
      const frame = frameFrom(THREE, hullSurface, index * 0.036, -2.1, 0.004);
      addEgg(builder, small, frame.point, new THREE.Vector3(0.019, 0.019, 0.026), MAKES.dome, 0.5);
    }
  }
  return large;
}

// The palace: terraces on the brow just behind the upper lip and a crowded golden city on
// them, tallest round one great tower and thinning out toward the back.
function addPalace(THREE, builder, detail) {
  const random = seededRandom(77);
  const foot = frameFrom(THREE, hullSurface, 0, -0.1, 0.004);
  const up = new THREE.Vector3(0, 1, 0);
  const onward = new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3(1, 0, 0);

  // A frame standing upright at a place on the terraces.
  function frameAt(across, back, height) {
    return { point: new THREE.Vector3(across, foot.point.y + height, foot.point.z - back), normal: up, onward, side };
  }

  let sides = 24;
  if (detail.isPlain) {
    sides = 10;
  }
  builder.addBlock(frameAt(0, 0.045, 0.01), [0.08, 0.13, 0.006], sides, 0.97, MAKES.terrace, 0.3, 0.05);
  builder.addBlock(frameAt(0, 0.03, 0.015), [0.064, 0.103, 0.006], sides, 0.96, MAKES.terrace, 0.6, 0.01);
  builder.addBlock(frameAt(0, 0.015, 0.021), [0.043, 0.067, 0.007], sides, 0.95, MAKES.terrace, 0.9, 0.01);
  // The great tower: four steps, each thinner than the last, and a needle.
  const steps = [[0.0135, 0.024, 0.85], [0.009, 0.023, 0.8], [0.0058, 0.021, 0.72], [0.0034, 0.026, 0.04]];
  let level = 0.028;
  for (const step of steps) {
    builder.addBlock(frameAt(0, 0.015, level), [step[0], step[0], step[1]], 8, step[2], MAKES.gold, 0.95, 0.001);
    level += step[1];
  }
  // One building in five stands in the long tail of the city, on the hull behind the terraces.
  const tail = Math.floor(detail.towers / 5);
  for (let index = 0; index < tail; index += 1) {
    const share = random();
    const along = -0.24 - 0.42 * share;
    const frame = frameFrom(THREE, hullSurface, (random() - 0.5) * 0.05 * (1 - 0.6 * share), along, 0.004);
    const width = 0.0016 + 0.0026 * random();
    builder.addBlock(frame, [width, width * (0.8 + 1.4 * random()), (0.004 + 0.016 * random() * random()) * (1.1 - 0.7 * share)], 4, 0.8, MAKES.gold, 0.3 + 0.7 * random(), 0.002);
  }
  for (let index = tail; index < detail.towers; index += 1) {
    const angle = random() * Math.PI * 2;
    const away = Math.pow(random(), 0.62);
    const across = Math.cos(angle) * away * 0.074;
    const back = 0.04 + Math.sin(angle) * away * 0.118;
    const inner = Math.hypot(across / 0.043, (back - 0.015) / 0.067);
    let floor = 0.015;
    if (inner < 1) {
      floor = 0.028;
    } else if (Math.hypot(across / 0.064, (back - 0.03) / 0.103) < 1) {
      floor = 0.021;
    }
    if (inner < 0.36) {
      continue;
    }
    const height = 0.004 + (0.009 + 0.062 * random() * random() * random()) * Math.exp(-inner * inner * 0.32) * (0.6 + 0.6 * random());
    const width = 0.0013 + 0.0026 * random();
    let corners = 4;
    let taper = 0.75 + 0.2 * random();
    if (random() > 0.72) {
      corners = 6;
      taper = 0.05;
    }
    builder.addBlock(frameAt(across, back, floor), [width, width * (0.7 + 0.7 * random()), height], corners, taper, MAKES.gold, random(), 0.001);
  }
}

// What fills the gullet: round machines in clusters on its walls, black blocks hanging
// behind the upper lip, and the row of ribs along the lower lip.
function addMachines(THREE, builder, detail) {
  const random = seededRandom(19);
  // Each cluster is one large machine with a ring of eight round it and one of fourteen
  // round that. The first ones lie where the camera looks in.
  const perCluster = 23;
  for (let index = 0; index < detail.studs; index += 1) {
    const cluster = Math.floor(index / perCluster);
    const spot = index % perCluster;
    const reach = 0.034 + 0.02 * ((cluster * 0.57) % 1);
    let around = (0.3 + cluster * 0.618) % 1;
    let depth = 0.3 + 0.42 * ((cluster * 0.382 + 0.2) % 1);
    let size = reach * 0.42;
    if (spot > 0) {
      let angle = (spot / 8) * Math.PI * 2;
      let away = reach * 0.78;
      size = 0.0084;
      if (spot > 8) {
        angle = ((spot - 8) / 14) * Math.PI * 2;
        away = reach * 1.28;
        size = 0.006 + 0.004 * random();
      }
      around += Math.cos(angle) * away * 0.46;
      depth += Math.sin(angle) * away * 2.1;
    }
    if (depth > 0.12 && depth < 0.9) {
      const frame = frameFrom(THREE, gulletPoint, around, depth, -0.004);
      builder.addBlock(frame, [size, size, size * 0.9], 7, 0.62, MAKES.machine, random(), 0.008);
    }
  }
  for (let index = 0; index < detail.blocks; index += 1) {
    // Thickest along the upper lip.
    const around = (random() - 0.5) * (random() * 0.42 + 0.42);
    const frame = frameFrom(THREE, gulletPoint, around, 0.075 + 0.13 * random(), -0.004);
    const size = [0.005 + 0.012 * random(), 0.008 + 0.016 * random(), 0.012 + 0.05 * random() * random()];
    builder.addBlock(frame, size, 4, 0.7 + 0.3 * random(), MAKES.machine, random(), 0.004);
  }
  for (let index = 0; index < detail.teeth; index += 1) {
    const around = 0.5 + ((index + 0.5) / detail.teeth - 0.5) * 0.262;
    const frame = frameFrom(THREE, gulletPoint, around, 0.012, -0.004);
    frame.normal.set(0, 0.96, -0.28);
    builder.addBlock(frame, [0.0058, 0.0085, 0.024], 6, 0.62, MAKES.tooth, (index % 7) / 7, 0.02);
  }
}

// The dark works along the lower side: ribs and boxes between the plates and the keel, the
// raised pads on the collar, and the engines.
function addWorks(THREE, builder, detail) {
  const random = seededRandom(53);
  for (let index = 0; index < detail.works; index += 1) {
    let side = 1;
    if (index % 2 === 0) {
      side = -1;
    }
    const along = -0.26 - 1.72 * random();
    const around = side * (0.296 + 0.09 * random());
    const frame = frameFrom(THREE, hullSurface, around, along, 0.004);
    let size = [0.03 + 0.03 * random(), 0.004 + 0.005 * random(), 0.005 + 0.006 * random()];
    if (index % 3 === 0) {
      size = [0.006 + 0.012 * random(), 0.03 + 0.07 * random(), 0.004 + 0.009 * random()];
    }
    builder.addBlock(frame, size, 4, 0.86, MAKES.works, random(), 0.02);
  }
  for (const side of [1, -1]) {
    for (const around of [0.075, 0.15, 0.225]) {
      const frame = frameFrom(THREE, hullSurface, side * around, -0.15, 0.004);
      builder.addBlock(frame, [0.034, 0.03, 0.0045], 4, 0.94, MAKES.pad, random(), 0.01);
    }
  }
  // The engines: three large tubes at the corners of the stern, small ones between.
  for (let index = 0; index < 21; index += 1) {
    const around = index / 21;
    const isLarge = index % 7 === 0;
    let radius = 0.034;
    let length = 0.17;
    if (isLarge) {
      radius = 0.062;
      length = 0.24;
    }
    const middle = new THREE.Vector3().fromArray(hullPoint(around, -2.4, 0.07));
    const rows = [[1, 0.05], [1, -length], [1.08, -length - 0.004], [1.08, -length - 0.02], [0.86, -length - 0.02], [0.8, -length + 0.03], [0.02, -length + 0.03]].map((step) => {
      const ring = [];
      for (let corner = 0; corner < detail.tubes; corner += 1) {
        const angle = (corner / detail.tubes) * Math.PI * 2;
        ring.push([middle.x + Math.sin(angle) * radius * step[0], middle.y + Math.cos(angle) * radius * step[0], -2.4 + step[1]]);
      }
      return ring;
    });
    builder.addRings(rows, false, MAKES.engine, around, (row, corner) => {
      return [corner / detail.tubes, row / 6];
    });
  }
}

// The broken world in the mouth, its surface jagged where blocks stand out or are gone.
function addPrey(builder, detail) {
  const random = seededRandom(61);
  const rows = [];
  const steps = detail.prey / 2;
  for (let step = 0; step <= steps; step += 1) {
    const angle = 0.02 + (step / steps) * (Math.PI - 0.04);
    const ring = [];
    for (let index = 0; index < detail.prey; index += 1) {
      const turn = (index / detail.prey) * Math.PI * 2;
      const radius = PREY.radius * (1 - 0.045 * random() * random());
      ring.push([PREY.middle[0] + Math.sin(turn) * Math.sin(angle) * radius, PREY.middle[1] + Math.cos(turn) * Math.sin(angle) * radius, PREY.middle[2] + Math.cos(angle) * radius]);
    }
    rows.push(ring);
  }
  builder.addRings(rows, false, MAKES.rock, 0, (row, index) => {
    return [index / detail.prey, row / steps];
  });
}

// Builds the whole ship. Returns its geometry and the domes that throw shadows.
export function buildShipShape(THREE, quality) {
  const detail = DETAIL[quality];
  const builder = createBuilder(THREE);
  addBody(builder, detail);
  const domes = addDomes(THREE, builder, detail);
  addPalace(THREE, builder, detail);
  addMachines(THREE, builder, detail);
  addWorks(THREE, builder, detail);
  addPrey(builder, detail);
  return { geometry: builder.build(), domes };
}
