// Explore: what the desert round the Hexahedron is put together from: blocks
// with worn edges, round things turned on a lathe, bent horns and rods. They
// all end up in one mesh. Each shape also says what shadow it throws on the
// sand, as a flat outline, because the light never moves.
import { LIGHT_WAY } from "./hexahedron-ground.js";

// What a surface is made of, for the shader in hexahedron-shade.js.
export const STONE = 0;
export const BRONZE = 1;
export const METAL = 2;
export const HORN = 3;
export const LIGHT = 4;
export const CONCRETE = 5;

const CORNERS = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];

// Turns a direction: first `turn` round the upright axis, after leaning `lean`
// round x and `roll` round z. All in radians.
function turned([x, y, z], [turn, lean, roll]) {
  const rolledX = x * Math.cos(roll) - y * Math.sin(roll);
  const rolledY = x * Math.sin(roll) + y * Math.cos(roll);
  const leantY = rolledY * Math.cos(lean) - z * Math.sin(lean);
  const leantZ = rolledY * Math.sin(lean) + z * Math.cos(lean);
  return [rolledX * Math.cos(turn) + leantZ * Math.sin(turn), leantY, leantZ * Math.cos(turn) - rolledX * Math.sin(turn)];
}

function moved(spot, at, turns) {
  const [x, y, z] = turned(spot, turns);
  return [at[0] + x, at[1] + y, at[2] + z];
}

// Where the shadow of a point falls on flat ground at `height`.
function shadowOf([x, y, z], height) {
  const far = Math.max(0, y - height) / LIGHT_WAY[1];
  return [x - LIGHT_WAY[0] * far, z - LIGHT_WAY[2] * far];
}

// The outline round flat points, as a list that goes round once.
function outlineOf(points) {
  const sorted = points.slice().sort((one, other) => { return one[0] - other[0] || one[1] - other[1]; });
  function isLeft(first, second, third) {
    return (second[0] - first[0]) * (third[1] - first[1]) - (second[1] - first[1]) * (third[0] - first[0]) > 0;
  }
  function halfOf(list) {
    const half = [];
    for (const point of list) {
      while (half.length >= 2 && !isLeft(half[half.length - 2], half[half.length - 1], point)) {
        half.pop();
      }
      half.push(point);
    }
    half.pop();
    return half;
  }
  return [...halfOf(sorted), ...halfOf(sorted.reverse())];
}

// Collects shapes. `detail` (0.4 to 1) is how round the round ones are.
export function createShapes(THREE, detail) {
  const positions = [];
  const normals = [];
  const tints = [];
  const shadows = [];

  function addCorner(spot, normal, tint, kind) {
    positions.push(spot[0], spot[1], spot[2]);
    normals.push(normal[0], normal[1], normal[2]);
    tints.push(tint[0], tint[1], tint[2], kind);
  }

  function normalOf(first, second, third) {
    const a = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
    const b = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
    const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const length = Math.max(1e-9, Math.hypot(...normal));
    return normal.map((part) => { return part / length; });
  }

  const shapes = {
    // A flat face, corners anticlockwise from its front.
    face(corners, tint, kind) {
      const normal = normalOf(corners[0], corners[1], corners[2]);
      for (let index = 1; index < corners.length - 1; index += 1) {
        for (const corner of [corners[0], corners[index], corners[index + 1]]) {
          addCorner(corner, normal, tint, kind);
        }
      }
    },

    // Throws the shadow of these points on the ground at `height`.
    shadow(points, height) {
      shadows.push(outlineOf(points.map((point) => { return shadowOf(point, height); })));
    },

    // A block, its middle at `at`. `edge` is how much of its edges is worn off,
    // `taper` how much narrower its top is. Without `ground` it has no shadow.
    block({ at, size, turns = [0, 0, 0], tint, kind = STONE, edge = 0.07, taper = 0, ground = null }) {
      const half = size.map((part) => { return part / 2; });
      const worn = Math.min(edge, half[0] * 0.4, half[1] * 0.4, half[2] * 0.4);
      // Each corner of the block becomes three, one for each face that meets there.
      function cornerAt(signs, axis) {
        const spot = signs.map((sign, index) => {
          let reach = half[index];
          if (index !== axis) {
            reach -= worn;
          }
          return sign * reach;
        });
        const narrow = 1 - taper * (spot[1] / size[1] + 0.5);
        return moved([spot[0] * narrow, spot[1], spot[2] * narrow], at, turns);
      }
      const middle = at;
      // Any face is right when it looks away from the middle.
      function addFacing(corners) {
        const normal = normalOf(corners[0], corners[1], corners[2]);
        const outward = corners[0].reduce((sum, value, index) => { return sum + (value - middle[index]) * normal[index]; }, 0);
        if (outward < 0) {
          corners.reverse();
        }
        shapes.face(corners, tint, kind);
      }
      for (let axis = 0; axis < 3; axis += 1) {
        const first = (axis + 1) % 3;
        const second = (axis + 2) % 3;
        for (const sign of [-1, 1]) {
          addFacing([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([one, two]) => {
            const signs = [0, 0, 0];
            signs[axis] = sign;
            signs[first] = one;
            signs[second] = two;
            return cornerAt(signs, axis);
          }));
        }
        // The worn strips along this axis, between the two faces that meet there.
        for (const [one, two] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const ends = [-1, 1].map((end) => {
            const signs = [0, 0, 0];
            signs[axis] = end;
            signs[first] = one;
            signs[second] = two;
            return [cornerAt(signs, first), cornerAt(signs, second)];
          });
          addFacing([ends[0][0], ends[1][0], ends[1][1], ends[0][1]]);
        }
      }
      for (const signs of CORNERS) {
        addFacing([cornerAt(signs, 0), cornerAt(signs, 1), cornerAt(signs, 2)]);
      }
      if (ground !== null) {
        shapes.shadow(CORNERS.map((signs) => { return cornerAt(signs, 1); }), ground);
      }
    },

    // Something round: `outline` is a list of [radius, height] from its foot up.
    // `from` and `to` make it part of a round only, in turns from 0 to 1.
    lathe({ at, outline, turns = [0, 0, 0], tint, kind = STONE, segments = 24, from = 0, to = 1, ground = null }) {
      const count = Math.max(5, Math.round(segments * detail));
      const slopes = outline.map((unused, index) => {
        const before = outline[Math.max(0, index - 1)];
        const after = outline[Math.min(outline.length - 1, index + 1)];
        const length = Math.max(1e-9, Math.hypot(after[0] - before[0], after[1] - before[1]));
        return [(after[1] - before[1]) / length, (before[0] - after[0]) / length];
      });
      function pointAt(ring, step) {
        const angle = (from + ((to - from) * step) / count) * Math.PI * 2;
        const [radius, height] = outline[ring];
        const [out, up] = slopes[ring];
        return {
          spot: moved([Math.cos(angle) * radius, height, Math.sin(angle) * radius], at, turns),
          normal: turned([Math.cos(angle) * out, up, Math.sin(angle) * out], turns),
        };
      }
      const low = [];
      for (let ring = 0; ring < outline.length; ring += 1) {
        for (let step = 0; step < count; step += 1) {
          if (ground !== null) {
            low.push(pointAt(ring, step).spot);
          }
          if (ring + 1 < outline.length) {
            const [one, two, three, four] = [pointAt(ring, step), pointAt(ring + 1, step), pointAt(ring + 1, step + 1), pointAt(ring, step + 1)];
            for (const corner of [one, two, three, one, three, four]) {
              addCorner(corner.spot, corner.normal, tint, kind);
            }
          }
        }
      }
      if (ground !== null) {
        shapes.shadow(low, ground);
      }
    },

    // A bent sheet of `rows` by `columns`: pointAt(row, column) gives { spot, normal }.
    net({ rows, columns, pointAt, tint, kind = STONE }) {
      let above = Array.from({ length: columns + 1 }, (unused, column) => { return pointAt(0, column); });
      for (let row = 1; row <= rows; row += 1) {
        const below = Array.from({ length: columns + 1 }, (unused, column) => { return pointAt(row, column); });
        for (let column = 0; column < columns; column += 1) {
          for (const corner of [above[column], above[column + 1], below[column + 1], above[column], below[column + 1], below[column]]) {
            addCorner(corner.spot, corner.normal, tint, kind);
          }
        }
        above = below;
      }
    },

    // A round rod along `path`, as thick as `radiusAt(share)` says.
    rod({ path, radiusAt, tint, kind = STONE, segments = 8, ground = null, tintAt = null }) {
      const count = Math.max(4, Math.round(segments * detail));
      const ways = path.map((spot, index) => {
        const before = path[Math.max(0, index - 1)];
        const after = path[Math.min(path.length - 1, index + 1)];
        const ahead = after.map((value, axis) => { return value - before[axis]; });
        const length = Math.max(1e-9, Math.hypot(...ahead));
        return ahead.map((value) => { return value / length; });
      });
      // The rings are laid out from the axis the rod runs along least, the same
      // one all the way, so that it never twists.
      const most = [0, 1, 2].map((axis) => { return Math.max(...ways.map((way) => { return Math.abs(way[axis]); })); });
      const helper = [0, 0, 0];
      helper[most.indexOf(Math.min(...most))] = 1;
      const rings = path.map((spot, index) => {
        const way = ways[index];
        const side = [way[1] * helper[2] - way[2] * helper[1], way[2] * helper[0] - way[0] * helper[2], way[0] * helper[1] - way[1] * helper[0]];
        const sideLength = Math.hypot(...side);
        const across = side.map((value) => { return value / sideLength; });
        const upward = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]];
        const radius = radiusAt(index / (path.length - 1));
        return Array.from({ length: count + 1 }, (unused, step) => {
          const angle = (step / count) * Math.PI * 2;
          const normal = across.map((value, axis) => { return value * Math.cos(angle) + upward[axis] * Math.sin(angle); });
          return { spot: spot.map((value, axis) => { return value + normal[axis] * radius; }), normal };
        });
      });
      for (let index = 0; index + 1 < rings.length; index += 1) {
        let colour = tint;
        if (tintAt !== null) {
          colour = tintAt(index / (rings.length - 1));
        }
        for (let step = 0; step < count; step += 1) {
          const [one, two, three, four] = [rings[index][step], rings[index][step + 1], rings[index + 1][step + 1], rings[index + 1][step]];
          for (const corner of [one, two, three, one, three, four]) {
            addCorner(corner.spot, corner.normal, colour, kind);
          }
        }
        if (ground !== null) {
          shapes.shadow([...rings[index], ...rings[index + 1]].map(({ spot }) => { return spot; }), ground);
        }
      }
    },

    // The outlines of all shadows, on the ground.
    shadows,

    // Makes the geometry. The slants are kept as small whole numbers.
    build() {
      const packed = new Int8Array((normals.length / 3) * 4);
      for (let index = 0; index < normals.length / 3; index += 1) {
        for (let axis = 0; axis < 3; axis += 1) {
          packed[index * 4 + axis] = Math.round(normals[index * 3 + axis] * 127);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(packed, 4, true));
      geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(tints), 4));
      return geometry;
    },
  };
  return shapes;
}
