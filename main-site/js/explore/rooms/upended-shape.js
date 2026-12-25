// Explore: how the solid things of Dominion are put together. A builder collects
// flat faces from lists of corners, all for one mesh.
//
// Besides its place and the way it faces, each corner has a `look`:
//   kind    which of the surfaces in KINDS it is made of
//   shade   from 0 (deep in a corner) to 1 (open)
//   u, v    where it lies on a painted picture, or on its own face in metres

// The surfaces. The numbers are read by the shaders.
export const KINDS = {
  stone: 0, block: 1, crystal: 2, edge: 3, giant: 4, amber: 5, altar: 6, plate: 7, gloss: 8, hide: 9, glyph: 10, lamp: 11, wall: 12, floor: 13, slab: 14,
};

// A number from 0 to 1 that is always the same for the same key.
export function chanceAt(first, second = 0, third = 0) {
  const value = Math.sin(first * 127.1 + second * 311.7 + third * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function mixed(first, second, share) {
  return first + (second - first) * share;
}

// An outline of a rectangle on the ground, in the order all outlines run.
export function rectangle(west, east, back, front) {
  return [[west, front], [east, front], [east, back], [west, back]];
}

// The same outline with rounded corners. `pieces` is how many sides a corner gets.
export function roundedRectangle(west, east, back, front, radius, pieces) {
  const middles = [[east - radius, front - radius, Math.PI / 2], [east - radius, back + radius, 0], [west + radius, back + radius, -Math.PI / 2], [west + radius, front - radius, -Math.PI]];
  const outline = [];
  for (const [x, z, from] of middles) {
    for (let piece = 0; piece <= pieces; piece += 1) {
      const angle = from - (piece / pieces) * (Math.PI / 2);
      outline.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
    }
  }
  return outline;
}

export function createBuilder() {
  const positions = [];
  const normals = [];
  const looks = [];

  // One flat triangle. A corner is [x, y, z, shade, u, v]; `toward` is a way
  // [x, y, z] its front looks along, more or less.
  function triangle(first, second, third, toward, kind) {
    const one = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
    const two = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
    let normal = [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
    const size = Math.hypot(normal[0], normal[1], normal[2]);
    if (size < 0.0000001) {
      return;
    }
    let corners = [first, second, third];
    let turn = 1 / size;
    if (normal[0] * toward[0] + normal[1] * toward[1] + normal[2] * toward[2] < 0) {
      corners = [first, third, second];
      turn = -turn;
    }
    normal = normal.map((part) => {
      return part * turn;
    });
    for (const corner of corners) {
      positions.push(corner[0], corner[1], corner[2]);
      normals.push(normal[0], normal[1], normal[2]);
      looks.push(kind, corner[3], corner[4], corner[5]);
    }
  }

  // Four corners in a ring, cut the shorter way.
  function quad(first, second, third, fourth, toward, kind) {
    const across = Math.hypot(first[0] - third[0], first[1] - third[1], first[2] - third[2]);
    const other = Math.hypot(second[0] - fourth[0], second[1] - fourth[1], second[2] - fourth[2]);
    if (across <= other) {
      triangle(first, second, third, toward, kind);
      triangle(first, third, fourth, toward, kind);
      return;
    }
    triangle(second, third, fourth, toward, kind);
    triangle(second, fourth, first, toward, kind);
  }

  // A face with corners [x, y, z] in a ring, bent outwards everywhere.
  function face(corners, toward, kind, shade = 1) {
    const full = corners.map((corner) => {
      if (corner.length === 6) {
        return corner;
      }
      return [corner[0], corner[1], corner[2], shade, 0, 0];
    });
    for (let index = 1; index < full.length - 1; index += 1) {
      triangle(full[0], full[index], full[index + 1], toward, kind);
    }
  }

  // A solid between a lower and an upper outline with the same number of corners,
  // [[x, z], ...]. Its upper edge is broken by `bevel` metres.
  //   lift(x, z)   how much higher the top is at a place
  //   hasFlatSides false leaves the sides out, hasUnderside adds the bottom
  function solid(lower, upper, bottom, top, kind, { bevel = 0.05, topKind = kind, sideKind = kind, footShade = 0.55, topShade = 1, lift = null, hasTop = true, hasUnderside = false, underShade = 0.5, mark = 0 } = {}) {
    const count = upper.length;
    let middleX = 0;
    let middleZ = 0;
    for (const [x, z] of upper) {
      middleX += x / count;
      middleZ += z / count;
    }
    function topAt(x, z) {
      if (lift === null) {
        return top;
      }
      return top + lift(x, z);
    }
    // The upper edge, and the flat top a little inside of it.
    const inner = upper.map(([x, z], index) => {
      const before = upper[(index + count - 1) % count];
      const after = upper[(index + 1) % count];
      const one = Math.hypot(before[0] - x, before[1] - z);
      const two = Math.hypot(after[0] - x, after[1] - z);
      let inX = (before[0] - x) / Math.max(one, 0.001) + (after[0] - x) / Math.max(two, 0.001);
      let inZ = (before[1] - z) / Math.max(one, 0.001) + (after[1] - z) / Math.max(two, 0.001);
      if (inX * (middleX - x) + inZ * (middleZ - z) < 0 || Math.hypot(inX, inZ) < 0.05) {
        inX = middleX - x;
        inZ = middleZ - z;
      }
      const size = Math.max(0.001, Math.max(Math.abs(inX), Math.abs(inZ)));
      return [x + (inX / size) * bevel, z + (inZ / size) * bevel];
    });
    let around = 0;
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const toward = [upper[index][1] - upper[next][1], 0, upper[next][0] - upper[index][0]];
      const outX = (upper[index][0] + upper[next][0]) / 2 - middleX;
      const outZ = (upper[index][1] + upper[next][1]) / 2 - middleZ;
      if (toward[0] * outX + toward[2] * outZ < 0) {
        toward[0] *= -1;
        toward[2] *= -1;
      }
      const length = Math.hypot(upper[next][0] - upper[index][0], upper[next][1] - upper[index][1]);
      const yOne = topAt(...upper[index]);
      const yTwo = topAt(...upper[next]);
      const low = [[lower[index][0], bottom, lower[index][1], footShade, around, bottom], [lower[next][0], bottom, lower[next][1], footShade, around + length, bottom]];
      const high = [[upper[index][0], yOne - bevel, upper[index][1], topShade, around, yOne], [upper[next][0], yTwo - bevel, upper[next][1], topShade, around + length, yTwo]];
      quad(low[0], low[1], high[1], high[0], toward, sideKind);
      if (bevel > 0) {
        const inside = [[inner[index][0], topAt(...inner[index]), inner[index][1], topShade, mark, 0], [inner[next][0], topAt(...inner[next]), inner[next][1], topShade, mark, 0]];
        quad(high[0], high[1], inside[1], inside[0], [toward[0], length, toward[2]], sideKind);
      }
      around += length;
    }
    if (hasTop) {
      face(inner.map(([x, z]) => {
        return [x, topAt(x, z), z, topShade, mark, 0];
      }), [0, 1, 0], topKind);
    }
    if (hasUnderside) {
      face(lower.map(([x, z]) => {
        return [x, bottom, z, underShade, 0, 0];
      }), [0, -1, 0], sideKind);
    }
  }

  // An upright box.
  function box(west, east, bottom, top, back, front, kind, options = {}) {
    const outline = rectangle(west, east, back, front);
    solid(outline, outline, bottom, top, kind, options);
  }

  // Stairs that rise away from +z, between two sides.
  function stairs(west, east, { front, back, from, to, count }, kind) {
    const run = (front - back) / count;
    const rise = (to - from) / count;
    for (let index = 0; index < count; index += 1) {
      const near = front - run * index;
      const height = from + rise * (index + 1);
      const nose = 0.05;
      const middle = near - run / 2;
      quad([west, height, near - nose, 1, 0, 0], [east, height, near - nose, 1, 0, 0], [east, height, near - run, 0.5, 0, 0], [west, height, near - run, 0.5, 0, 0], [0, 1, 0], kind);
      quad([west, height, near - nose, 1, 0, 0], [east, height, near - nose, 1, 0, 0], [east, height - nose, near, 1, 0, 0], [west, height - nose, near, 1, 0, 0], [0, 1, 1], kind);
      quad([west, height - rise, near, 0.45, 0, 0], [east, height - rise, near, 0.45, 0, 0], [east, height - nose, near, 0.8, 0, 0], [west, height - nose, near, 0.8, 0, 0], [0, 0, 1], kind);
      for (const [side, way] of [[west, -1], [east, 1]]) {
        quad([side, from - 0.4, near, 0.6, middle, 0], [side, from - 0.4, near - run, 0.6, middle, 0], [side, height, near - run, 0.9, middle, 1], [side, height, near, 0.9, middle, 1], [way, 0, 0], kind);
      }
    }
  }

  // A round, bending body through `line` ([[x, y, z, radius], ...]).
  function tube(line, sides, kind, { squash = 1, shadeAt = null } = {}) {
    const rings = line.map(([x, y, z, radius], index) => {
      const before = line[Math.max(0, index - 1)];
      const after = line[Math.min(line.length - 1, index + 1)];
      const along = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
      const length = Math.max(0.001, Math.hypot(...along));
      const way = along.map((part) => {
        return part / length;
      });
      // Sideways lies flat; up is what is left.
      let side = [-way[2], 0, way[0]];
      const size = Math.hypot(side[0], side[2]);
      if (size < 0.05) {
        side = [1, 0, 0];
      } else {
        side = [side[0] / size, 0, side[2] / size];
      }
      const up = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
      const turn = Math.sign(up[1] || 1);
      const ring = [];
      for (let step = 0; step < sides; step += 1) {
        const angle = (step / sides) * Math.PI * 2;
        const across = Math.cos(angle) * radius;
        const high = Math.sin(angle) * radius * squash * turn;
        let shade = 0.55 + 0.45 * Math.sin(angle);
        if (shadeAt !== null) {
          shade = shadeAt(index, angle);
        }
        ring.push([x + side[0] * across + up[0] * high, y + up[1] * high, z + side[2] * across + up[2] * high, shade, index, step / sides]);
      }
      return { ring, middle: [x, y, z] };
    });
    for (let index = 0; index < rings.length - 1; index += 1) {
      for (let step = 0; step < sides; step += 1) {
        const next = (step + 1) % sides;
        const one = rings[index].ring[step];
        const { middle } = rings[index];
        const far = rings[index + 1].ring[next];
        const toward = [(one[0] + far[0]) / 2 - (middle[0] + rings[index + 1].middle[0]) / 2, (one[1] + far[1]) / 2 - (middle[1] + rings[index + 1].middle[1]) / 2, (one[2] + far[2]) / 2 - (middle[2] + rings[index + 1].middle[2]) / 2];
        quad(one, rings[index].ring[next], far, rings[index + 1].ring[step], toward, kind);
      }
    }
  }

  // A spike with four sides from a foot of this size to a tip.
  function spike(foot, tip, size, kind) {
    const corners = [[-size, 0, 0], [0, 0, -size], [size, 0, 0], [0, 0, size]].map(([x, y, z]) => {
      return [foot[0] + x, foot[1] + y, foot[2] + z, 0.4, 0, 0];
    });
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % 4];
      triangle(corner, next, [...tip, 1, 0, 1], [(corner[0] + next[0]) / 2 - foot[0], 0.1, (corner[2] + next[2]) / 2 - foot[2]], kind);
    });
  }

  return {
    triangle,
    quad,
    face,
    solid,
    box,
    stairs,
    tube,
    spike,
    // All of it as one geometry.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("look", new THREE.BufferAttribute(new Float32Array(looks), 4));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}
