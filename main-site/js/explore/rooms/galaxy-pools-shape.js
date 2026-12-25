// Explore: how the stone of the Galaxy Pools is cut. A mason collects triangles:
// blocks with worn edges, stairs, sloping skirts and lone plates, all from lists
// of corners. Every face is flat, as on split stone.
//
// Each corner has a `shade` from 0 (deep in a joint) to 1 (open) and a `rough`:
// 0 for a worn floor, 1 for a hewn wall, 2 for the pitted broken ends and
// 3 for the black rock underneath.

// A number from 0 to 1 that is always the same for the same place.
export function chanceAt(x, y, z) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

// A place rounded, so that two blocks which share a corner get the same chance.
function steadyChance(x, y, z, salt) {
  return chanceAt(Math.round(x * 50) / 50 + salt, Math.round(y * 50) / 50, Math.round(z * 50) / 50);
}

// Twice the area of an outline [[x, z], ...], negative when it runs the other way.
function areaOf(outline) {
  let area = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const [x, z] = outline[index];
    const [nextX, nextZ] = outline[(index + 1) % outline.length];
    area += x * nextZ - nextX * z;
  }
  return area;
}

// Which side of the line from one corner to the next a third one is on.
function sideOf(first, second, third) {
  return (second[0] - first[0]) * (third[1] - first[1]) - (second[1] - first[1]) * (third[0] - first[0]);
}

// Cuts an outline (with a positive area) into triangles, as [first, second,
// third] of its corners. It may have dents, but no holes.
export function cutIntoTriangles(outline) {
  const left = outline.map((corner, index) => {
    return index;
  });
  const triangles = [];
  let tries = 0;
  while (left.length > 3 && tries < 5000) {
    let hasCut = false;
    for (let place = 0; place < left.length; place += 1) {
      tries += 1;
      const before = left[(place + left.length - 1) % left.length];
      const here = left[place];
      const after = left[(place + 1) % left.length];
      if (sideOf(outline[before], outline[here], outline[after]) <= 0.000001) {
        continue;
      }
      const isEar = left.every((other) => {
        if (other === before || other === here || other === after) {
          return true;
        }
        const corner = outline[other];
        return !(sideOf(outline[before], outline[here], corner) >= 0 && sideOf(outline[here], outline[after], corner) >= 0 && sideOf(outline[after], outline[before], corner) >= 0);
      });
      if (isEar) {
        triangles.push([before, here, after]);
        left.splice(place, 1);
        hasCut = true;
        break;
      }
    }
    if (!hasCut) {
      // Corners in one line: any of them may go.
      left.splice(0, 1);
    }
  }
  if (left.length === 3) {
    triangles.push([left[0], left[1], left[2]]);
  }
  return triangles;
}

// Makes a mason. `detail` is how long a piece of an edge may be, in metres.
export function createMason(detail) {
  const positions = [];
  const normals = [];
  const looks = [];

  // One flat triangle. Corners are [x, y, z, shade]; `toward` is a direction
  // [x, y, z] its front looks along, more or less.
  function triangle(first, second, third, toward, rough) {
    const oneX = second[0] - first[0];
    const oneY = second[1] - first[1];
    const oneZ = second[2] - first[2];
    const twoX = third[0] - first[0];
    const twoY = third[1] - first[1];
    const twoZ = third[2] - first[2];
    let x = oneY * twoZ - oneZ * twoY;
    let y = oneZ * twoX - oneX * twoZ;
    let z = oneX * twoY - oneY * twoX;
    const size = Math.hypot(x, y, z);
    if (size < 0.000001) {
      return;
    }
    let corners = [first, second, third];
    let turn = 1;
    if (x * toward[0] + y * toward[1] + z * toward[2] < 0) {
      corners = [first, third, second];
      turn = -1;
    }
    x *= turn / size;
    y *= turn / size;
    z *= turn / size;
    for (const corner of corners) {
      positions.push(corner[0], corner[1], corner[2]);
      normals.push(x, y, z);
      looks.push(corner[3], rough);
    }
  }

  function quad(first, second, third, fourth, toward, rough) {
    triangle(first, second, third, toward, rough);
    triangle(first, third, fourth, toward, rough);
  }

  // Splits the sides of an outline into short pieces, each corner of them
  // knocked a little out of line by `wear` metres.
  function wornOutline(outline, wear, salt) {
    const worn = [];
    outline.forEach((corner, index) => {
      const next = outline[(index + 1) % outline.length];
      const length = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
      const pieces = Math.max(1, Math.round(length / detail));
      for (let piece = 0; piece < pieces; piece += 1) {
        const share = piece / pieces;
        const x = corner[0] + (next[0] - corner[0]) * share;
        const z = corner[1] + (next[1] - corner[1]) * share;
        const knock = (steadyChance(x, salt, z, 0) - 0.5) * 2 * wear;
        const acrossX = (next[1] - corner[1]) / length;
        const acrossZ = -(next[0] - corner[0]) / length;
        worn.push([x + acrossX * knock, z + acrossZ * knock]);
      }
    });
    return worn;
  }

  // Which way is out of the outline at each of its corners.
  function outwards(outline) {
    return outline.map((corner, index) => {
      const before = outline[(index + outline.length - 1) % outline.length];
      const after = outline[(index + 1) % outline.length];
      const alongX = after[0] - before[0];
      const alongZ = after[1] - before[1];
      const length = Math.max(0.0001, Math.hypot(alongX, alongZ));
      return [alongZ / length, -alongX / length];
    });
  }

  // A block standing on `outline` ([[x, z], ...]) from `bottom` to `top`.
  //   wear        how far its edges are out of line
  //   bevel       how much of its upper edge is broken off
  //   lean        [x, z]: how much the top rises for each metre that way
  //   rough       of its sides; the top is `topRough`
  //   footShade   how dark its sides get at the bottom
  //   hew         how far its sides bulge
  function block(outline, bottom, top, { wear = 0.05, bevel = 0.08, lean = [0, 0], rough = 1, topRough = 0, footShade = 0.35, topShade = 1, hew = 0.06, hasUnderside = false } = {}) {
    let corners = outline;
    if (areaOf(corners) < 0) {
      corners = [...outline].reverse();
    }
    corners = wornOutline(corners, wear, top);
    const ways = outwards(corners);
    // The height of the top at a place.
    function topAt(x, z) {
      return top + lean[0] * (x - outline[0][0]) + lean[1] * (z - outline[0][1]);
    }
    const upper = corners.map(([x, z], index) => {
      const broken = bevel * (0.35 + 1.5 * steadyChance(x, top, z, 3) ** 3);
      const inX = x - ways[index][0] * broken;
      const inZ = z - ways[index][1] * broken;
      return { broken, inside: [inX, topAt(inX, inZ), inZ, topShade] };
    });
    const flat = upper.map(({ inside }) => {
      return [inside[0], inside[2]];
    });
    for (const [first, second, third] of cutIntoTriangles(flat)) {
      triangle(upper[first].inside, upper[second].inside, upper[third].inside, [0, 1, 0], topRough);
      if (hasUnderside) {
        const under = [first, second, third].map((index) => {
          return [corners[index][0], bottom, corners[index][1], footShade];
        });
        triangle(under[0], under[1], under[2], [0, -1, 0], rough);
      }
    }
    // The sides, in rows from the top down.
    const tall = top - bottom;
    const rows = Math.max(1, Math.round(tall / (detail * 1.3)));
    const rings = [];
    for (let row = 0; row <= rows; row += 1) {
      const down = row / rows;
      rings.push(corners.map(([x, z], index) => {
        const edge = topAt(x, z) - upper[index].broken * 0.8;
        let y = edge + (bottom - edge) * down;
        let bulge = 0;
        if (row > 0 && row < rows) {
          bulge = (steadyChance(x, row, z, 7) - 0.5) * 2 * hew;
          y += (steadyChance(x, row, z, 9) - 0.5) * 0.3 * (tall / rows);
        }
        return [x + ways[index][0] * bulge, y, z + ways[index][1] * bulge, topShade + (footShade - topShade) * down];
      }));
    }
    corners.forEach((corner, index) => {
      const next = (index + 1) % corners.length;
      const toward = [corners[next][1] - corner[1], 0.02, -(corners[next][0] - corner[0])];
      quad(upper[index].inside, upper[next].inside, rings[0][next], rings[0][index], [toward[0], 0.3, toward[2]], Math.min(rough, 1));
      for (let row = 0; row < rows; row += 1) {
        quad(rings[row][index], rings[row][next], rings[row + 1][next], rings[row + 1][index], toward, rough);
      }
    });
  }

  // A sloping skirt between two lines of the same number of corners, each
  // [x, y, z]. Knocked about by `wear`.
  function skirt(upperLine, lowerLine, { wear = 0.08, rough = 1, upperShade = 0.9, lowerShade = 0.4, rows = 3 } = {}) {
    const lines = [];
    for (let row = 0; row <= rows; row += 1) {
      const down = row / rows;
      const line = [];
      for (let index = 0; index < upperLine.length; index += 1) {
        const pieces = 3;
        for (let piece = 0; piece < pieces && (piece === 0 || index < upperLine.length - 1); piece += 1) {
          const share = piece / pieces;
          const next = Math.min(index + 1, upperLine.length - 1);
          const place = [0, 1, 2].map((axis) => {
            const above = upperLine[index][axis] + (upperLine[next][axis] - upperLine[index][axis]) * share;
            const below = lowerLine[index][axis] + (lowerLine[next][axis] - lowerLine[index][axis]) * share;
            return above + (below - above) * down;
          });
          let knock = 0;
          if (row > 0 && row < rows) {
            knock = (steadyChance(place[0], place[1], place[2], 5) - 0.5) * 2 * wear;
          }
          line.push([place[0] + knock, place[1] + knock, place[2] + knock, upperShade + (lowerShade - upperShade) * down]);
        }
      }
      lines.push(line);
    }
    for (let row = 0; row < rows; row += 1) {
      for (let index = 0; index < lines[row].length - 1; index += 1) {
        const middle = lines[row][index];
        quad(middle, lines[row][index + 1], lines[row + 1][index + 1], lines[row + 1][index], [middle[0], 5, middle[2]], rough);
      }
    }
  }

  // A loose flat stone: its upper corners [[x, y, z], ...] in a ring, `thick`
  // metres deep.
  function plate(corners, thick, { rough = 1, shade = 0.8 } = {}) {
    const middle = [0, 0, 0];
    for (const corner of corners) {
      for (let axis = 0; axis < 3; axis += 1) {
        middle[axis] += corner[axis] / corners.length;
      }
    }
    for (let index = 1; index < corners.length - 1; index += 1) {
      const face = [corners[0], corners[index], corners[index + 1]];
      triangle([...face[0], shade], [...face[1], shade], [...face[2], shade], [0, 1, 0], Math.min(rough, 1));
      const under = face.map(([x, y, z]) => {
        return [x, y - thick, z, shade * 0.3];
      });
      triangle(under[0], under[1], under[2], [0, -1, 0], rough);
    }
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % corners.length];
      const toward = [(corner[0] + next[0]) / 2 - middle[0], 0, (corner[2] + next[2]) / 2 - middle[2]];
      quad([...corner, shade], [...next, shade], [next[0], next[1] - thick, next[2], shade * 0.4], [corner[0], corner[1] - thick, corner[2], shade * 0.4], toward, rough);
    });
  }

  // One step: a tread between two lines and the riser under its outer one. The
  // lines are [[x, z], ...] with the same number of corners. The front edge is
  // worn wavy.
  function step(innerLine, outerLine, height, rise) {
    const inner = [];
    const outer = [];
    for (let index = 0; index < innerLine.length - 1; index += 1) {
      const from = outerLine[index];
      const to = outerLine[index + 1];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const pieces = Math.max(1, Math.round(length / (detail * 0.7)));
      for (let piece = 0; piece <= pieces; piece += 1) {
        const share = piece / pieces;
        if (piece === pieces && index < innerLine.length - 2) {
          continue;
        }
        const x = from[0] + (to[0] - from[0]) * share;
        const z = from[1] + (to[1] - from[1]) * share;
        const innerX = innerLine[index][0] + (innerLine[index + 1][0] - innerLine[index][0]) * share;
        const innerZ = innerLine[index][1] + (innerLine[index + 1][1] - innerLine[index][1]) * share;
        const back = Math.max(0.01, Math.hypot(x - innerX, z - innerZ));
        const worn = 0.13 * steadyChance(x, height, z, 11);
        const dip = 0.05 * steadyChance(x, height, z, 13);
        inner.push([innerX, height, innerZ, 0.42]);
        outer.push([x - ((x - innerX) / back) * worn, height - dip, z - ((z - innerZ) / back) * worn, 1]);
      }
    }
    for (let index = 0; index < inner.length - 1; index += 1) {
      quad(inner[index], inner[index + 1], outer[index + 1], outer[index], [0, 1, 0], 0);
      const toward = [outer[index][0] - inner[index][0], 0.01, outer[index][2] - inner[index][2]];
      const under = [outer[index], outer[index + 1]].map(([x, , z]) => {
        return [x - toward[0] * 0.12, height - rise, z - toward[2] * 0.12, 0.05];
      });
      quad([...outer[index].slice(0, 3), 0.55], [...outer[index + 1].slice(0, 3), 0.55], under[1], under[0], toward, 1);
    }
  }

  return {
    triangle,
    quad,
    block,
    skirt,
    plate,
    step,
    // All of it as one geometry.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("look", new THREE.BufferAttribute(new Float32Array(looks), 2));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}
