// Explore: the tools that the Hall of Heroes round the Pouka Pond is built with
// (see neomuna-pouka-pond-around.js): solid pieces, gathered into a few meshes.
//
// Every corner carries what the shader (neomuna-pouka-pond-around-look.js) needs:
// its colour, its place in one of the tiling pictures, and the room it is in, as
// each room has a light of its own. A `look` is { colour ([red, green, blue], 0 to
// 255, as on the screen), kind (KIND), tile (metres that one picture covers),
// zone (ZONE) }. Sizes are in metres.

// The pictures a surface can wear. "windows" is drawn by the shader, and "polish" is the
// grain of dark, brushed metal that mirrors the bright and dark sides of its room.
export const KIND = { grain: 0, wood: 1, mat: 2, maze: 3, windows: 4, polish: 5 };
// Whose light falls on a piece; "glowing" pieces shine by themselves.
export const ZONE = { hall: 0, memorial: 1, passage: 2, outside: 3, glowing: 4 };

const FULL_TURN = Math.PI * 2;

// A look like another one, but for what `changes` holds.
export function lookLike(look, changes) {
  return Object.assign({}, look, changes);
}

// A colour made `times` as bright.
export function shade(colour, times) {
  return [colour[0] * times, colour[1] * times, colour[2] * times];
}

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

function cross(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

function unit(way) {
  const size = Math.max(0.000001, Math.hypot(way[0], way[1], way[2]));
  return [way[0] / size, way[1] / size, way[2] / size];
}

// A cross-section without the bands that are shorter than `least`, for weak devices.
// The first and the last point stay, a point without a look stays the end, and small
// things, such as a ring lamp, stay whole.
function withoutShortBands(section, least) {
  let whole = 0;
  for (let index = 1; index < section.length; index += 1) {
    whole += Math.hypot(section[index][0] - section[index - 1][0], section[index][1] - section[index - 1][1]);
  }
  if (whole < 0.6) {
    return section;
  }
  const kept = [section[0]];
  for (let index = 1; index < section.length - 1; index += 1) {
    const last = kept[kept.length - 1];
    if (section[index][2] === undefined || last[2] === undefined || Math.hypot(section[index][0] - last[0], section[index][1] - last[1]) >= least) {
      kept.push(section[index]);
    }
  }
  kept.push(section[section.length - 1]);
  return kept;
}

// Starts the works: everything that is added goes to the part that was chosen last
// with use(name), and each part becomes one mesh. `detail` is 2 (high), 1 or 0.
export function makeWorks(THREE, random, detail) {
  const parts = new Map();
  let current = null;
  // The smallest edge that is worth cutting: fine ones only show on a strong device.
  let leastBevel = 0;
  // Whether boxes go without the side that they stand on.
  let isStanding = false;

  // Where a corner is in its tiling picture, by the side its face looks to.
  function spotOf(place, normal, look) {
    let across = place[0];
    let up = place[1];
    if (Math.abs(normal[1]) > 0.7) {
      up = place[2];
    } else if (Math.abs(normal[0]) > Math.abs(normal[2])) {
      across = place[2];
    }
    if (look.isTurned === true) {
      return [up / look.tile, across / look.tile];
    }
    return [across / look.tile, up / look.tile];
  }

  // Puts one corner into the current part and returns its number.
  function corner(place, normal, look, spot) {
    let where = spot;
    if (where === undefined) {
      where = spotOf(place, normal, look);
    }
    const number = current.positions.length / 3;
    current.positions.push(place[0], place[1], place[2]);
    current.normals.push(normal[0], normal[1], normal[2]);
    current.colours.push(look.colour[0] / 255, look.colour[1] / 255, look.colour[2] / 255);
    current.surfaces.push(where[0], where[1], look.kind, look.zone);
    return number;
  }

  // A flat piece through corners that run round it counter-clockwise, seen from
  // the side it shows.
  function flat(places, look, spots) {
    const normal = unit(cross(minus(places[1], places[0]), minus(places[places.length - 1], places[0])));
    const first = current.positions.length / 3;
    places.forEach((place, index) => {
      let spot = undefined;
      if (spots !== undefined) {
        spot = spots[index];
      }
      corner(place, normal, look, spot);
    });
    for (let index = 1; index < places.length - 1; index += 1) {
      current.indices.push(first, first + index, first + index + 1);
    }
  }

  // A curved sheet. pointAt(columnShare, rowShare) gives [x, y, z] and
  // normalAt(columnShare, rowShare) the way it faces there. `spotAt` is optional.
  function sheet(columns, rows, pointAt, normalAt, look, spotAt) {
    const first = current.positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const share = [column / columns, row / rows];
        let ownLook = look;
        if (typeof look === "function") {
          ownLook = look(share[0], share[1]);
        }
        let spot = undefined;
        if (spotAt !== undefined) {
          spot = spotAt(share[0], share[1]);
        }
        corner(pointAt(share[0], share[1]), normalAt(share[0], share[1]), ownLook, spot);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const here = first + row * (columns + 1) + column;
        triangle(here, here + 1, here + columns + 2);
        triangle(here, here + columns + 2, here + columns + 1);
      }
    }
  }

  // Joins three corners, wound so that their front is the side that their normals
  // look to. A triangle without any area is left out.
  function triangle(one, two, three) {
    const { positions, normals } = current;
    const places = [one, two, three].map((number) => { return positions.slice(number * 3, number * 3 + 3); });
    const facing = cross(minus(places[1], places[0]), minus(places[2], places[0]));
    if (Math.hypot(facing[0], facing[1], facing[2]) < 0.0000001) {
      return;
    }
    let agrees = 0;
    for (const number of [one, two, three]) {
      agrees += facing[0] * normals[number * 3] + facing[1] * normals[number * 3 + 1] + facing[2] * normals[number * 3 + 2];
    }
    if (agrees < 0) {
      current.indices.push(one, three, two);
    } else {
      current.indices.push(one, two, three);
    }
  }

  // A ready geometry, moved by `matrix` where one is given.
  function geometry(source, look, matrix) {
    if (matrix !== undefined) {
      source.applyMatrix4(matrix);
    }
    const positions = source.getAttribute("position");
    const normals = source.getAttribute("normal");
    const first = current.positions.length / 3;
    for (let index = 0; index < positions.count; index += 1) {
      corner([positions.getX(index), positions.getY(index), positions.getZ(index)], [normals.getX(index), normals.getY(index), normals.getZ(index)], look);
    }
    const order = source.getIndex();
    if (order === null) {
      for (let index = 0; index < positions.count; index += 1) {
        current.indices.push(first + index);
      }
    } else {
      for (let index = 0; index < order.count; index += 1) {
        current.indices.push(first + order.getX(index));
      }
    }
    source.dispose();
  }

  // Turns a place round the upright line through `middle` ([x, z]).
  function turned(place, middle, turn) {
    if (turn === 0) {
      return place;
    }
    const x = place[0] - middle[0];
    const z = place[2] - middle[1];
    return [middle[0] + x * Math.cos(turn) + z * Math.sin(turn), place[1], middle[1] - x * Math.sin(turn) + z * Math.cos(turn)];
  }

  // A box between two corners. With a `bevel` over 0 its edges are cut off, so that
  // they catch the light. `turn` turns it about its own upright middle.
  function box(from, to, look, bevel = 0, turn = 0) {
    const low = [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.min(from[2], to[2])];
    const high = [Math.max(from[0], to[0]), Math.max(from[1], to[1]), Math.max(from[2], to[2])];
    const middle = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
    let cut = Math.min(bevel, (high[0] - low[0]) * 0.45, (high[1] - low[1]) * 0.45, (high[2] - low[2]) * 0.45);
    if (cut < leastBevel) {
      cut = 0;
    }
    // The corner of the face that looks along `axis`, at the ends `ends`.
    function at(ends, axis) {
      const place = [];
      for (let part = 0; part < 3; part += 1) {
        let inset = cut;
        if (part === axis) {
          inset = 0;
        }
        if (ends[part] > 0) {
          place.push(high[part] - inset);
        } else {
          place.push(low[part] + inset);
        }
      }
      return turned(place, middle, turn);
    }
    // Adds a flat piece the right way round: away from the middle of the box.
    function outward(places) {
      const normal = cross(minus(places[1], places[0]), minus(places[places.length - 1], places[0]));
      const away = minus(places[0], [middle[0], (low[1] + high[1]) / 2, middle[1]]);
      if (normal[0] * away[0] + normal[1] * away[1] + normal[2] * away[2] < 0) {
        places.reverse();
      }
      flat(places, look);
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const second = (axis + 1) % 3;
      const third = (axis + 2) % 3;
      for (const side of [-1, 1]) {
        if (isStanding && axis === 1 && side === -1) {
          continue;
        }
        const ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((pair) => {
          const end = [0, 0, 0];
          end[axis] = side;
          end[second] = pair[0];
          end[third] = pair[1];
          return end;
        });
        outward(ends.map((end) => { return at(end, axis); }));
        if (cut > 0) {
          // The cut edge between this face and the next one round.
          for (const other of [-1, 1]) {
            const near = [0, 0, 0];
            near[axis] = side;
            near[second] = other;
            near[third] = -1;
            const far = near.slice();
            far[third] = 1;
            outward([at(near, axis), at(far, axis), at(far, second), at(near, second)]);
          }
        }
      }
    }
    if (cut > 0) {
      for (let number = 0; number < 8; number += 1) {
        const end = [(number % 2) * 2 - 1, (Math.floor(number / 2) % 2) * 2 - 1, Math.floor(number / 4) * 2 - 1];
        outward([at(end, 0), at(end, 1), at(end, 2)]);
      }
    }
  }

  // Something turned like a pot, on [x, y, z]: `section` lists [radius, height,
  // look for the band above it]. `arc` may hold the part of a round it goes
  // through: [from, to] in radians. isInward shows its inner side.
  function turnedPot(middle, wantedSection, wantedSides, arc = [0, FULL_TURN], isInward = false) {
    let sides = wantedSides;
    let section = wantedSection;
    if (detail === 0) {
      section = withoutShortBands(wantedSection, 0.17);
      sides = Math.max(4, Math.round(wantedSides * 0.72));
    }
    let across = 0;
    for (let ring = 0; ring < section.length - 1; ring += 1) {
      const from = section[ring];
      const to = section[ring + 1];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const start = across;
      across += long;
      if (from[2] === undefined || long < 0.0001) {
        continue;
      }
      const look = from[2];
      const out = (to[1] - from[1]) / long;
      const up = -(to[0] - from[0]) / long;
      let way = 1;
      if (isInward) {
        way = -1;
      }
      const girth = Math.max(from[0], to[0]) * (arc[1] - arc[0]);
      sheet(sides, 1, (columnShare, rowShare) => {
        const turn = arc[0] + (arc[1] - arc[0]) * columnShare;
        const radius = from[0] + (to[0] - from[0]) * rowShare;
        return [middle[0] + Math.cos(turn) * radius, middle[1] + from[1] + (to[1] - from[1]) * rowShare, middle[2] + Math.sin(turn) * radius];
      }, (columnShare) => {
        const turn = arc[0] + (arc[1] - arc[0]) * columnShare;
        return [Math.cos(turn) * out * way, up * way, Math.sin(turn) * out * way];
      }, look, (columnShare, rowShare) => {
        return [(columnShare * Math.max(1, Math.round(girth / look.tile)) * look.tile) / look.tile, (start + long * rowShare) / look.tile];
      });
    }
  }

  // Runs a cross-section along a closed or open line of places. `sideAt` gives, for a
  // step of the line, the two ways its section is measured in: { out, up }, each
  // [x, y, z]. `section` lists [out, up, look for the strip after it].
  function run(line, section, sideAt, isClosed) {
    let steps = line.length - 1;
    if (isClosed) {
      steps = line.length;
    }
    const alongs = [0];
    for (let step = 1; step <= steps; step += 1) {
      const here = line[step % line.length];
      const before = line[step - 1];
      alongs.push(alongs[step - 1] + Math.hypot(here[0] - before[0], here[1] - before[1], here[2] - before[2]));
    }
    let across = 0;
    for (let strip = 0; strip < section.length - 1; strip += 1) {
      const from = section[strip];
      const to = section[strip + 1];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const start = across;
      across += long;
      if (from[2] === undefined || long < 0.0001) {
        continue;
      }
      const look = from[2];
      sheet(steps, 1, (columnShare, rowShare) => {
        const step = Math.round(columnShare * steps) % line.length;
        const sides = sideAt(step);
        const out = from[0] + (to[0] - from[0]) * rowShare;
        const up = from[1] + (to[1] - from[1]) * rowShare;
        return [0, 1, 2].map((part) => { return line[step][part] + sides.out[part] * out + sides.up[part] * up; });
      }, (columnShare) => {
        const sides = sideAt(Math.round(columnShare * steps) % line.length);
        const outShare = -(to[1] - from[1]) / long;
        const upShare = (to[0] - from[0]) / long;
        return unit([0, 1, 2].map((part) => { return sides.out[part] * outShare + sides.up[part] * upShare; }));
      }, look, (columnShare, rowShare) => {
        return [alongs[Math.round(columnShare * steps)] / look.tile, (start + long * rowShare) / look.tile];
      });
    }
  }

  // A round bar through places, `thick` at its start and `thin` at its end.
  function bar(places, thick, thin, segments, sides, look) {
    const curve = new THREE.CatmullRomCurve3(places.map((place) => { return new THREE.Vector3(place[0], place[1], place[2]); }));
    const middles = curve.getPoints(segments);
    const frames = curve.computeFrenetFrames(segments, false);
    function wayAt(columnShare, rowShare) {
      const step = Math.round(rowShare * segments);
      const turn = columnShare * FULL_TURN;
      const side = Math.cos(turn);
      const lift = Math.sin(turn);
      const normal = frames.normals[step];
      const other = frames.binormals[step];
      return [normal.x * side + other.x * lift, normal.y * side + other.y * lift, normal.z * side + other.z * lift];
    }
    sheet(sides, segments, (columnShare, rowShare) => {
      const middle = middles[Math.round(rowShare * segments)];
      const way = wayAt(columnShare, rowShare);
      const reach = thick + (thin - thick) * rowShare;
      return [middle.x + way[0] * reach, middle.y + way[1] * reach, middle.z + way[2] * reach];
    }, wayAt, look, (columnShare, rowShare) => {
      return [columnShare, (rowShare * segments * 0.3) / look.tile];
    });
  }

  // An upright solid over an outline of [x, z] places (counter-clockwise from above
  // or not, it is put right), from one height to another, with a cut top edge.
  function prism(outline, bottom, top, look, bevel = 0, topLook = look) {
    let area = 0;
    for (let index = 0; index < outline.length; index += 1) {
      const here = outline[index];
      const next = outline[(index + 1) % outline.length];
      area += here[0] * next[1] - next[0] * here[1];
    }
    const line = outline.slice();
    if (area > 0) {
      line.reverse();
    }
    const middle = [0, 0];
    for (const place of line) {
      middle[0] += place[0] / line.length;
      middle[1] += place[1] / line.length;
    }
    const inner = line.map((place) => {
      const long = Math.max(0.001, Math.hypot(place[0] - middle[0], place[1] - middle[1]));
      const share = Math.max(0, 1 - bevel / long);
      return [middle[0] + (place[0] - middle[0]) * share, middle[1] + (place[1] - middle[1]) * share];
    });
    for (let index = 0; index < line.length; index += 1) {
      const next = (index + 1) % line.length;
      const here = line[index];
      const there = line[next];
      flat([[here[0], bottom, here[1]], [there[0], bottom, there[1]], [there[0], top - bevel, there[1]], [here[0], top - bevel, here[1]]], look);
      if (bevel > 0) {
        flat([[here[0], top - bevel, here[1]], [there[0], top - bevel, there[1]], [inner[next][0], top, inner[next][1]], [inner[index][0], top, inner[index][1]]], look);
      }
      flat([[middle[0], top, middle[1]], [inner[index][0], top, inner[index][1]], [inner[next][0], top, inner[next][1]]], topLook);
    }
  }

  // A wall standing in the plane x = `at`, from z to z and up to a height, with holes
  // in it: each a list of [z, y]. It is as thick as `thick` toward +x, and shows both
  // of its sides, each with a look of its own.
  function wallWithHoles(at, thick, outline, holes, look, backLook) {
    for (const [offset, sideLook, isBack] of [[0, look, false], [thick, backLook, true]]) {
      const shape = new THREE.Shape();
      shape.moveTo(outline[0][0], outline[0][1]);
      for (const place of outline.slice(1)) {
        shape.lineTo(place[0], place[1]);
      }
      shape.closePath();
      for (const hole of holes) {
        const path = new THREE.Shape();
        path.moveTo(hole[0][0], hole[0][1]);
        for (const place of hole.slice(1)) {
          path.lineTo(place[0], place[1]);
        }
        path.closePath();
        shape.holes.push(path);
      }
      const cut = new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 1 });
      let source = cut;
      if (cut.getIndex() !== null) {
        source = cut.toNonIndexed();
      }
      const positions = source.getAttribute("position");
      let normal = [-1, 0, 0];
      if (isBack) {
        normal = [1, 0, 0];
      }
      // Only the front of the thin slab is used: its other faces are left out.
      for (let index = 0; index < positions.count; index += 3) {
        const isFront = [0, 1, 2].every((step) => { return positions.getZ(index + step) < 0.001; });
        const spread = Math.abs((positions.getX(index + 1) - positions.getX(index)) * (positions.getY(index + 2) - positions.getY(index)) - (positions.getX(index + 2) - positions.getX(index)) * (positions.getY(index + 1) - positions.getY(index)));
        if (!isFront || spread < 0.000001) {
          continue;
        }
        const first = current.positions.length / 3;
        for (let step = 0; step < 3; step += 1) {
          corner([at + offset, positions.getY(index + step), positions.getX(index + step)], normal, sideLook);
        }
        triangle(first, first + 1, first + 2);
      }
      cut.dispose();
      source.dispose();
    }
  }

  return {
    THREE,
    random,
    detail,
    // Chooses the mesh that the next pieces go to. Edges are left uncut on what is only
    // seen from afar (`isFar`), but for broad ones on the strongest devices. What nobody can get
    // under (`hasNoFeet`) goes without its lower side.
    use(name, isFar = false, hasNoFeet = false) {
      isStanding = hasNoFeet;
      leastBevel = [Infinity, 0.03, 0][detail];
      if (isFar) {
        leastBevel = [Infinity, Infinity, 0.07][detail];
      }
      if (!parts.has(name)) {
        parts.set(name, { positions: [], normals: [], colours: [], surfaces: [], indices: [] });
      }
      current = parts.get(name);
    },
    // Picks one of three numbers by how fine everything is.
    pick(high, medium, low) {
      return [low, medium, high][detail];
    },
    flat,
    sheet,
    geometry,
    box,
    pot: turnedPot,
    run,
    bar,
    prism,
    wallWithHoles,
    // Makes the meshes, all of one material.
    build(material) {
      const meshes = [];
      for (const [name, part] of parts) {
        const made = new THREE.BufferGeometry();
        made.setAttribute("position", new THREE.BufferAttribute(new Float32Array(part.positions), 3));
        made.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(part.normals), 3));
        made.setAttribute("paint", new THREE.BufferAttribute(new Float32Array(part.colours), 3));
        made.setAttribute("surface", new THREE.BufferAttribute(new Float32Array(part.surfaces), 4));
        made.setIndex(new THREE.BufferAttribute(new Uint32Array(part.indices), 1));
        made.computeBoundingSphere();
        const mesh = new THREE.Mesh(made, material);
        mesh.name = "hall-" + name;
        meshes.push(mesh);
      }
      parts.clear();
      return meshes;
    },
  };
}

// The outline of a flat pill or a rounded rectangle, as [across, up] places round its
// middle: half its width and height, and the radius of its corners.
export function roundedOutline(halfWide, halfHigh, radius, steps) {
  const places = [];
  for (const [right, up, quarter] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let step = 0; step <= steps; step += 1) {
      const turn = ((quarter + step / steps) * Math.PI) / 2;
      places.push([right * (halfWide - radius) + Math.cos(turn) * radius, up * (halfHigh - radius) + Math.sin(turn) * radius]);
    }
  }
  return places;
}

// For each place of a closed outline ([across, up]), the way out of it there. Corners
// lean out further, so that a frame round it stays equally wide.
export function outwardWays(outline) {
  let area = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    area += here[0] * next[1] - next[0] * here[1];
  }
  const facing = Math.sign(area);
  return outline.map((here, index) => {
    const before = outline[(index + outline.length - 1) % outline.length];
    const after = outline[(index + 1) % outline.length];
    const ways = [];
    for (const [from, to] of [[before, here], [here, after]]) {
      const long = Math.max(0.00001, Math.hypot(to[0] - from[0], to[1] - from[1]));
      ways.push([((to[1] - from[1]) / long) * facing, (-(to[0] - from[0]) / long) * facing]);
    }
    const sum = [ways[0][0] + ways[1][0], ways[0][1] + ways[1][1]];
    const size = Math.max(0.3, (sum[0] * sum[0] + sum[1] * sum[1]) / 2);
    return [sum[0] / size, sum[1] / size];
  });
}

// A flat place to build on: [across, up, out] of it are turned into the room's x, y, z.
// `across`, `up` and `out` are the ways it lies in.
export function planeOf(origin, across, up, out) {
  return {
    out,
    // The place at these steps from the plane's origin.
    at(right, high, near) {
      return [0, 1, 2].map((part) => { return origin[part] + across[part] * right + up[part] * high + out[part] * near; });
    },
    // The way that goes so far across and so far up.
    way(right, high) {
      return [0, 1, 2].map((part) => { return across[part] * right + up[part] * high; });
    },
  };
}

// Runs a frame round an outline ([across, up] places) on a plane. `section` lists
// [how far outside the outline, how far out of the plane, look for the strip after it].
export function frameRound(works, plane, outline, section) {
  const ways = outwardWays(outline);
  const line = outline.map((place) => { return plane.at(place[0], place[1], 0); });
  let bands = section;
  if (works.detail === 0) {
    bands = withoutShortBands(section, 0.11);
  }
  works.run(line, bands, (step) => { return { out: plane.way(ways[step][0], ways[step][1]), up: plane.out }; }, true);
}

// Fills an outline on a plane with one flat piece round its middle.
export function fillOutline(works, plane, outline, near, look) {
  const middle = [0, 0];
  for (const place of outline) {
    middle[0] += place[0] / outline.length;
    middle[1] += place[1] / outline.length;
  }
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    works.flat([plane.at(middle[0], middle[1], near), plane.at(here[0], here[1], near), plane.at(next[0], next[1], near)], look);
  }
}
