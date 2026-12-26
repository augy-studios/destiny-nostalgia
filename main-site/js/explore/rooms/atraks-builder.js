// Explore: how the walls, floors and things of Clarity Control and the Morning
// Star are put together. A builder collects triangles from simple shapes: plates,
// blocks with worn edges, walls swept along a line, turned shapes and pipes. All
// that one builder collects becomes one mesh, so a whole room is drawn at once.
//
// Every shape takes a `paint` (atraks-paints.js): what it is made of. Whatever is
// built between push() and pop() is moved, turned or mirrored together.
import { cutIntoTriangles } from "./galaxy-pools-shape.js";

const FULL_TURN = Math.PI * 2;

// The cross product of the edges from `first` to `second` and to `third`.
function normalOf(first, second, third) {
  const aX = second[0] - first[0];
  const aY = second[1] - first[1];
  const aZ = second[2] - first[2];
  const bX = third[0] - first[0];
  const bY = third[1] - first[1];
  const bZ = third[2] - first[2];
  return unit([aY * bZ - aZ * bY, aZ * bX - aX * bZ, aX * bY - aY * bX]);
}

// The same way with length 1. No length at all points up.
function unit([x, y, z]) {
  const long = Math.hypot(x, y, z);
  if (long < 0.0000001) {
    return [0, 1, 0];
  }
  return [x / long, y / long, z / long];
}

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

// A smooth line through `points`, with `steps` pieces between two of them.
export function smoothLine(points, steps) {
  const line = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const before = points[Math.max(index - 1, 0)];
    const from = points[index];
    const to = points[index + 1];
    const after = points[Math.min(index + 2, points.length - 1)];
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      line.push(from.map((value, axis) => {
        const bend = 2 * before[axis] - 5 * value + 4 * to[axis] - after[axis];
        const twist = -before[axis] + 3 * value - 3 * to[axis] + after[axis];
        return 0.5 * (2 * value + (to[axis] - before[axis]) * share + bend * share * share + twist * share * share * share);
      }));
    }
  }
  line.push([...points[points.length - 1]]);
  return line;
}

// Part of a circle as [x, z] places, from one angle to another (0 is +x, a
// quarter turn is +z).
export function arc(x, z, radius, from, to, steps) {
  const line = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = from + ((to - from) * step) / steps;
    line.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
  }
  return line;
}

// Makes a builder. `detail` from 0 to 1 says how finely round things are cut.
export function createBuilder(detail) {
  const positions = [];
  const normals = [];
  const tints = [];
  const styles = [];
  const pictures = [];
  const indices = [];
  const stack = [];
  // How everything is placed: three axes and an origin.
  let place = { across: [1, 0, 0], up: [0, 1, 0], along: [0, 0, 1], origin: [0, 0, 0], isMirrored: false };

  function turned([x, y, z]) {
    const { across, up, along } = place;
    return [across[0] * x + up[0] * y + along[0] * z, across[1] * x + up[1] * y + along[1] * z, across[2] * x + up[2] * y + along[2] * z];
  }

  function placed(corner) {
    const [x, y, z] = turned(corner);
    return [x + place.origin[0], y + place.origin[1], z + place.origin[2]];
  }

  // Adds one corner. `shade` is how open it lies, `picture` where on the sheet of
  // pictures it is, or null.
  function corner(at, normal, paint, shade, picture) {
    positions.push(...placed(at));
    const [x, y, z] = unit(turned(normal));
    normals.push(Math.round(x * 127), Math.round(y * 127), Math.round(z * 127), 0);
    tints.push(paint.tint[0], paint.tint[1], paint.tint[2], Math.round(Math.min(Math.max(shade, 0), 1) * 255));
    styles.push(paint.gloss, paint.glow, paint.kind, paint.metal);
    if (picture === null) {
      pictures.push(-1, -1);
    } else {
      pictures.push(picture[0], picture[1]);
    }
    return positions.length / 3 - 1;
  }

  function triangle(first, second, third) {
    if (place.isMirrored) {
      indices.push(first, third, second);
    } else {
      indices.push(first, second, third);
    }
  }

  // How many pieces a round thing of `most` pieces gets.
  function pieces(most, least = 5) {
    return Math.max(least, Math.round(most * detail));
  }

  const builder = {
    detail,
    pieces,
    // Everything after this is placed by `move`, turned by `turn` round the
    // upright (then `tip` round the x axis and `roll` round the z axis), and
    // mirrored left to right with `isMirrored`.
    push({ at = [0, 0, 0], turn = 0, tip = 0, roll = 0, scale = 1, isMirrored = false }) {
      stack.push(place);
      let across = [Math.cos(turn), 0, -Math.sin(turn)];
      let along = [Math.sin(turn), 0, Math.cos(turn)];
      let up = [0, 1, 0];
      const tippedUp = up.map((value, axis) => { return value * Math.cos(tip) + along[axis] * Math.sin(tip); });
      along = along.map((value, axis) => { return value * Math.cos(tip) - up[axis] * Math.sin(tip); });
      const rolledAcross = across.map((value, axis) => { return value * Math.cos(roll) + tippedUp[axis] * Math.sin(roll); });
      up = tippedUp.map((value, axis) => { return value * Math.cos(roll) - across[axis] * Math.sin(roll); });
      across = rolledAcross;
      let side = scale;
      if (isMirrored) {
        side = -scale;
      }
      place = {
        origin: placed(at),
        across: turned(across.map((value) => { return value * side; })),
        up: turned(up.map((value) => { return value * scale; })),
        along: turned(along.map((value) => { return value * scale; })),
        isMirrored: place.isMirrored !== isMirrored,
      };
    },
    pop() {
      place = stack.pop();
    },
    // Whether what is built now comes out as its mirror image.
    isMirroredHere() {
      return place.isMirrored;
    },
    // Builds something at a place: push(), build(), pop().
    at(options, build) {
      builder.push(options);
      build();
      builder.pop();
    },
    // A flat plate with four corners, seen from the side where they run against
    // the clock. `picture` is a region of the sheet, { left, top, right, bottom },
    // and runs from the first corner (its foot, left) round.
    plate(corners, paint, { picture = null, shades = [1, 1, 1, 1] } = {}) {
      const normal = normalOf(corners[0], corners[1], corners[2]);
      let places = [null, null, null, null];
      if (picture !== null) {
        const { left, top, right, bottom } = picture;
        places = [[left, bottom], [right, bottom], [right, top], [left, top]];
      }
      const four = corners.map((at, index) => {
        return corner(at, normal, paint, shades[index], places[index]);
      });
      triangle(four[0], four[1], four[2]);
      triangle(four[0], four[2], four[3]);
    },
    // An upright or lying picture: `middle`, half its width along `across`, half
    // its height along `up`.
    picture(middle, across, up, paint, region) {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, height]) => {
        return middle.map((value, axis) => { return value + across[axis] * side + up[axis] * height; });
      });
      builder.plate(corners, paint, { picture: region });
    },
    // A block from one corner to the other. `edge` cuts its edges off; `skip` is a
    // string with the sides nobody sees: "x" and "X" are left and right, "y" and
    // "Y" bottom and top, "z" and "Z" north and south.
    block([fromX, fromY, fromZ], [toX, toY, toZ], paint, { edge = 0, skip = "", top = paint } = {}) {
      let cut = edge;
      if (detail < 0.45 && edge < 0.12) {
        cut = 0;
      }
      const low = [fromX, fromY, fromZ];
      const high = [toX, toY, toZ];
      const names = ["x", "y", "z"];
      for (let axis = 0; axis < 3; axis += 1) {
        const second = (axis + 1) % 3;
        const third = (axis + 2) % 3;
        for (const isHigh of [false, true]) {
          let name = names[axis];
          let value = low[axis];
          if (isHigh) {
            name = name.toUpperCase();
            value = high[axis];
          }
          if (skip.includes(name)) {
            continue;
          }
          const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => {
            const at = [0, 0, 0];
            at[axis] = value;
            at[second] = [low[second] + cut, high[second] - cut][a];
            at[third] = [low[third] + cut, high[third] - cut][b];
            return at;
          });
          if (!isHigh) {
            corners.reverse();
          }
          let used = paint;
          if (name === "Y") {
            used = top;
          }
          const shades = corners.map((at) => { return shadeInBlock(at[1], fromY, toY); });
          builder.plate(corners, used, { shades });
        }
      }
      if (cut > 0) {
        builder.cutEdges(low, high, cut, paint, skip);
      }
    },
    // The slanted strips along the edges of a block, and its cut corners.
    cutEdges(low, high, cut, paint, skip) {
      const middle = low.map((value, axis) => { return (value + high[axis]) / 2; });
      const half = low.map((value, axis) => { return (high[axis] - value) / 2; });
      const isLeft = [skip.includes("x"), skip.includes("y"), skip.includes("z")];
      function addFacing(corners, outward) {
        const normal = normalOf(corners[0], corners[1], corners[2]);
        if (normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2] < 0) {
          corners.reverse();
        }
        if (corners.length === 4) {
          builder.plate(corners, paint);
        } else {
          const three = corners.map((at) => { return corner(at, outward, paint, 1, null); });
          triangle(three[0], three[1], three[2]);
        }
      }
      for (let axis = 0; axis < 3; axis += 1) {
        const second = (axis + 1) % 3;
        const third = (axis + 2) % 3;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          if ((isLeft[second] && a < 0) || (isLeft[third] && b < 0)) {
            continue;
          }
          const outward = [0, 0, 0];
          outward[second] = a;
          outward[third] = b;
          const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([end, flip]) => {
            const at = [0, 0, 0];
            at[axis] = middle[axis] + end * (half[axis] - cut);
            at[second] = middle[second] + a * (half[second] - cut * flip);
            at[third] = middle[third] + b * (half[third] - cut * (1 - flip));
            return at;
          });
          addFacing(corners, outward);
        }
      }
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          for (const c of [-1, 1]) {
            if (b < 0 && isLeft[1]) {
              continue;
            }
            const signs = [a, b, c];
            const corners = [0, 1, 2].map((full) => {
              return signs.map((sign, axis) => {
                let inset = cut;
                if (axis === full) {
                  inset = 0;
                }
                return middle[axis] + sign * (half[axis] - inset);
              });
            });
            addFacing(corners, unit(signs));
          }
        }
      }
    },
    // A flat floor (or a ceiling with isCeiling) from an outline of [x, z] places.
    floor(outline, height, paint, { isCeiling = false, shade = 1 } = {}) {
      let turnedRight = outline;
      let area = 0;
      outline.forEach(([x, z], index) => {
        const [nextX, nextZ] = outline[(index + 1) % outline.length];
        area += x * nextZ - nextX * z;
      });
      if (area < 0) {
        turnedRight = [...outline].reverse();
      }
      let normal = [0, 1, 0];
      if (isCeiling) {
        normal = [0, -1, 0];
      }
      const corners = turnedRight.map(([x, z]) => {
        return corner([x, height, z], normal, paint, shade, null);
      });
      for (const [first, second, third] of cutIntoTriangles(turnedRight)) {
        if (isCeiling) {
          triangle(corners[first], corners[second], corners[third]);
        } else {
          triangle(corners[first], corners[third], corners[second]);
        }
      }
    },
    // An outline of [across, up] places pushed from `from` to `to` along z.
    prism(outline, from, to, paint, { sides = paint, isOpenBack = false, isSmooth = false } = {}) {
      let area = 0;
      outline.forEach(([x, y], index) => {
        const [nextX, nextY] = outline[(index + 1) % outline.length];
        area += x * nextY - nextX * y;
      });
      let ring = outline;
      if (area < 0) {
        ring = [...outline].reverse();
      }
      const front = ring.map(([x, y]) => { return corner([x, y, to], [0, 0, 1], paint, 1, null); });
      let back = [];
      if (!isOpenBack) {
        back = ring.map(([x, y]) => { return corner([x, y, from], [0, 0, -1], paint, 1, null); });
      }
      for (const [first, second, third] of cutIntoTriangles(ring)) {
        triangle(front[first], front[second], front[third]);
        if (!isOpenBack) {
          triangle(back[first], back[third], back[second]);
        }
      }
      const profile = [...ring, ring[0]];
      for (let index = 0; index < ring.length; index += 1) {
        const [x, y] = profile[index];
        const [nextX, nextY] = profile[index + 1];
        if (isSmooth) {
          const middleX = ring.reduce((sum, at) => { return sum + at[0]; }, 0) / ring.length;
          const middleY = ring.reduce((sum, at) => { return sum + at[1]; }, 0) / ring.length;
          const four = [[x, y, to], [x, y, from], [nextX, nextY, from], [nextX, nextY, to]].map((at) => {
            return corner(at, [at[0] - middleX, at[1] - middleY, 0], sides, 1, null);
          });
          triangle(four[0], four[1], four[2]);
          triangle(four[0], four[2], four[3]);
        } else {
          builder.plate([[x, y, to], [x, y, from], [nextX, nextY, from], [nextX, nextY, to]], sides);
        }
      }
    },
    // Sweeps `profile`, a list of [out, height, paint, shade], along `path`, a list
    // of [x, z]. The paint of a corner is that of the piece after it. `out` is to
    // the right of the path as seen from above with north up; the face looks to the
    // left of the way the profile climbs. isFlipped turns it to the other side.
    // paintAt(paint, share) may give each place along the path a paint of its own.
    sweep(profile, path, { isClosed = false, isFlipped = false, isSmooth = true, isRound = false, paintAt = null } = {}) {
      const count = path.length;
      const ways = path.map((from, index) => {
        let next = path[(index + 1) % count];
        if (!isClosed && index === count - 1) {
          next = [2 * from[0] - path[index - 1][0], 2 * from[1] - path[index - 1][1]];
        }
        const long = Math.max(Math.hypot(next[0] - from[0], next[1] - from[1]), 0.000001);
        return [(next[0] - from[0]) / long, (next[1] - from[1]) / long];
      });
      // At a bend the profile is stretched so that both pieces meet.
      const bends = path.map((from, index) => {
        let before = ways[(index + count - 1) % count];
        if (!isClosed && index === 0) {
          before = ways[0];
        }
        const after = ways[index];
        const rightX = -(before[1] + after[1]);
        const rightZ = before[0] + after[0];
        const stretch = 2 / Math.max(rightX * rightX + rightZ * rightZ, 0.5);
        return [rightX * stretch, rightZ * stretch];
      });
      let last = count - 1;
      if (isClosed) {
        last = count;
      }
      function at(step, [out, height]) {
        const index = step % count;
        return [path[index][0] + bends[index][0] * out, height, path[index][1] + bends[index][1] * out];
      }
      // The slope of the profile at a corner, for one piece or shared by two.
      function slopeOf(row) {
        const [out, height] = profile[row];
        const [nextOut, nextHeight] = profile[row + 1];
        const long = Math.max(Math.hypot(nextOut - out, nextHeight - height), 0.000001);
        return [(nextHeight - height) / long, -(nextOut - out) / long];
      }
      for (let row = 0; row < profile.length - 1; row += 1) {
        const paint = profile[row][2];
        if (paint === null) {
          continue;
        }
        let slopes = [slopeOf(row), slopeOf(row)];
        if (isRound) {
          const others = [slopeOf(Math.max(row - 1, 0)), slopeOf(Math.min(row + 1, profile.length - 2))];
          slopes = slopes.map((slope, end) => { return [slope[0] + others[end][0], slope[1] + others[end][1]]; });
        }
        for (let step = 0; step < last; step += 1) {
          const four = [[step, row], [step + 1, row], [step + 1, row + 1], [step, row + 1]];
          const places = four.map(([along, height]) => { return at(along, profile[height]); });
          const numbers = four.map(([along, height], index) => {
            let bend = bends[along % count];
            if (!isSmooth) {
              bend = [-ways[step][1], ways[step][0]];
            }
            const slope = slopes[height - row];
            let normal = [-bend[0] * slope[0], -slope[1], -bend[1] * slope[0]];
            if (isFlipped) {
              normal = normal.map((value) => { return -value; });
            }
            let shade = 1;
            if (profile[height][3] !== undefined) {
              shade = profile[height][3];
            }
            let used = paint;
            if (paintAt !== null) {
              used = paintAt(paint, along / last);
            }
            return corner(places[index], normal, used, shade, null);
          });
          if (isFlipped) {
            triangle(numbers[0], numbers[1], numbers[2]);
            triangle(numbers[0], numbers[2], numbers[3]);
          } else {
            triangle(numbers[0], numbers[2], numbers[1]);
            triangle(numbers[0], numbers[3], numbers[2]);
          }
        }
      }
    },
    // Turns `profile`, a list of [radius, height, paint, shade] from its foot up,
    // round the upright through [x, z]. isRound shares the light between pieces.
    lathe(x, z, profile, most, { from = 0, to = FULL_TURN, isRound = false, isInside = false, isFaceted = false } = {}) {
      let steps = pieces(most, 6);
      if (isFaceted) {
        steps = most;
      }
      function slopeOf(row) {
        const [radius, height] = profile[row];
        const [nextRadius, nextHeight] = profile[row + 1];
        return unit([nextHeight - height, -(nextRadius - radius), 0]);
      }
      for (let row = 0; row < profile.length - 1; row += 1) {
        const paint = profile[row][2];
        if (paint === null) {
          continue;
        }
        let slopes = [slopeOf(row), slopeOf(row)];
        if (isRound) {
          const others = [slopeOf(Math.max(row - 1, 0)), slopeOf(Math.min(row + 1, profile.length - 2))];
          slopes = slopes.map((slope, end) => { return unit([slope[0] + others[end][0], slope[1] + others[end][1], 0]); });
        }
        for (let step = 0; step < steps; step += 1) {
          const angles = [from + ((to - from) * step) / steps, from + ((to - from) * (step + 1)) / steps];
          const numbers = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([side, height]) => {
            const [radius, level, , shade = 1] = profile[row + height];
            const angle = angles[side];
            let facing = angle;
            if (isFaceted) {
              facing = (angles[0] + angles[1]) / 2;
            }
            let normal = [Math.cos(facing) * slopes[height][0], slopes[height][1], Math.sin(facing) * slopes[height][0]];
            if (isInside) {
              normal = normal.map((value) => { return -value; });
            }
            return corner([x + Math.cos(angle) * radius, level, z + Math.sin(angle) * radius], normal, paint, shade, null);
          });
          if (isInside) {
            triangle(numbers[0], numbers[1], numbers[2]);
            triangle(numbers[0], numbers[2], numbers[3]);
          } else {
            triangle(numbers[0], numbers[2], numbers[1]);
            triangle(numbers[0], numbers[3], numbers[2]);
          }
        }
      }
    },
    // A pipe along `line`, places [x, y, z]. `ribs` above 0 makes a hose of rings.
    pipe(line, radius, most, paint, { ribs = 0, isCapped = false } = {}) {
      const sides = pieces(most, 4);
      let up = [0, 1, 0];
      const rings = line.map((at, index) => {
        const way = unit(minus(line[Math.min(index + 1, line.length - 1)], line[Math.max(index - 1, 0)]));
        if (Math.abs(way[0] * up[0] + way[1] * up[1] + way[2] * up[2]) > 0.95) {
          up = [1, 0, 0];
          if (Math.abs(way[0]) > 0.9) {
            up = [0, 0, 1];
          }
        }
        const right = unit(crossOf(way, up));
        up = crossOf(right, way);
        let wide = radius;
        if (ribs > 0 && index % 2 === 1) {
          wide = radius * (1 + ribs);
        }
        const ring = [];
        for (let side = 0; side <= sides; side += 1) {
          const angle = (side / sides) * FULL_TURN;
          const normal = right.map((value, axis) => { return value * Math.cos(angle) + up[axis] * Math.sin(angle); });
          let shade = 1;
          if (ribs > 0 && index % 2 === 0) {
            shade = 0.4;
          }
          ring.push(corner(at.map((value, axis) => { return value + normal[axis] * wide; }), normal, paint, shade, null));
        }
        return ring;
      });
      for (let index = 0; index < rings.length - 1; index += 1) {
        for (let side = 0; side < sides; side += 1) {
          const four = [rings[index][side], rings[index][side + 1], rings[index + 1][side + 1], rings[index + 1][side]];
          triangle(four[0], four[2], four[1]);
          triangle(four[0], four[3], four[2]);
        }
      }
      if (isCapped) {
        for (const [ring, at, way] of [[rings[0], line[0], minus(line[0], line[1])], [rings[rings.length - 1], line[line.length - 1], minus(line[line.length - 1], line[line.length - 2])]]) {
          const middle = corner(at, way, paint, 1, null);
          for (let side = 0; side < sides; side += 1) {
            if (ring !== rings[0]) {
              triangle(middle, ring[side + 1], ring[side]);
            } else {
              triangle(middle, ring[side], ring[side + 1]);
            }
          }
        }
      }
    },
    // A square bar between two places.
    bar(from, to, thick, paint) {
      const way = unit(minus(to, from));
      let up = [0, 1, 0];
      if (Math.abs(way[1]) > 0.95) {
        up = [0, 0, 1];
      }
      const right = unit(crossOf(way, up)).map((value) => { return (value * thick) / 2; });
      const above = crossOf(right, way);
      const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      function at(end, [side, height]) {
        return end.map((value, axis) => { return value + right[axis] * side + above[axis] * height; });
      }
      signs.forEach((sign, index) => {
        const next = signs[(index + 1) % 4];
        builder.plate([at(from, next), at(from, sign), at(to, sign), at(to, next)], paint);
      });
    },
    // A smooth skin over a net of places: `where(across, along)` gives [x, y, z]
    // for shares from 0 to 1. Its light side is where across x along points.
    skin(columns, rows, where, paint, { shadeAt = null, isDouble = false } = {}) {
      const grid = [];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          grid.push(where(column / columns, row / rows));
        }
      }
      function gridAt(column, row) {
        return grid[Math.min(Math.max(row, 0), rows) * (columns + 1) + Math.min(Math.max(column, 0), columns)];
      }
      for (const side of [1, -1]) {
        if (side < 0 && !isDouble) {
          break;
        }
        const numbers = grid.map((at, index) => {
          const column = index % (columns + 1);
          const row = Math.floor(index / (columns + 1));
          const normal = crossOf(minus(gridAt(column + 1, row), gridAt(column - 1, row)), minus(gridAt(column, row + 1), gridAt(column, row - 1)));
          let shade = 1;
          if (shadeAt !== null) {
            shade = shadeAt(column / columns, row / rows);
          }
          return corner(at, normal.map((value) => { return value * side; }), paint, shade, null);
        });
        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const first = row * (columns + 1) + column;
            const four = [first, first + 1, first + columns + 2, first + columns + 1].map((index) => { return numbers[index]; });
            if (side < 0) {
              four.reverse();
            }
            triangle(four[0], four[1], four[2]);
            triangle(four[0], four[2], four[3]);
          }
        }
      }
    },
    isEmpty() {
      return indices.length === 0;
    },
    // Everything so far as a geometry.
    build(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(normals), 4, true));
      geometry.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(tints), 4, true));
      geometry.setAttribute("style", new THREE.BufferAttribute(new Uint8Array(styles), 4, true));
      geometry.setAttribute("picture", new THREE.BufferAttribute(new Float32Array(pictures), 2));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
  return builder;
}

// A block is a little darker at its foot, where it stands on something.
function shadeInBlock(height, from, to) {
  const tall = Math.max(to - from, 0.001);
  return 0.72 + 0.28 * Math.min(1, ((height - from) / tall) * Math.max(1, tall));
}
