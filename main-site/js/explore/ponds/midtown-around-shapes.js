// Explore: the shapes Midtown is built from. A yard gathers faces, bars, pipes and
// round things and joins them into a few meshes, one for each part of the map, so
// that what is behind you isn't drawn. Thin things go into a second mesh for each part,
// whose name ends in "-fine", so that they can be left out from far away.
//
// Every corner knows its place, the way it faces, its colour, where it is on one of
// the painted sheets (midtown-around-paint.js) and how much it shines by itself.

// Twice the area of an outline of [x, z] corners: above 0 when it runs from +x toward
// +z.
function areaOf(outline) {
  let total = 0;
  let previous = outline[outline.length - 1];
  for (const corner of outline) {
    total += previous[0] * corner[1] - corner[0] * previous[1];
    previous = corner;
  }
  return total;
}

// The same outline, always running the one way that the other functions here expect.
export function ordered(outline) {
  if (areaOf(outline) < 0) {
    return outline.slice().reverse();
  }
  return outline;
}

// Cuts an outline into triangles, ear by ear. Returns lists of three corner numbers.
function cutUp(outline) {
  const left = outline.map((corner, index) => { return index; });
  const triangles = [];

  // On which side of the line from one corner to the next a third one lies.
  function sideOf(first, second, third) {
    const from = outline[first];
    const to = outline[second];
    const place = outline[third];
    return (to[0] - from[0]) * (place[1] - from[1]) - (to[1] - from[1]) * (place[0] - from[0]);
  }

  let tries = 0;
  while (left.length > 3 && tries < 4000) {
    for (let index = 0; index < left.length; index += 1) {
      tries += 1;
      const before = left[(index + left.length - 1) % left.length];
      const here = left[index];
      const after = left[(index + 1) % left.length];
      if (sideOf(before, here, after) <= 0) {
        continue;
      }
      const isEar = left.every((other) => {
        if (other === before || other === here || other === after) {
          return true;
        }
        return sideOf(before, here, other) < 0 || sideOf(here, after, other) < 0 || sideOf(after, before, other) < 0;
      });
      if (isEar) {
        triangles.push([before, here, after]);
        left.splice(index, 1);
        break;
      }
    }
  }
  if (left.length === 3) {
    triangles.push(left);
  }
  return triangles;
}

// Moves every side of an outline out by `away` metres (in, below 0).
export function widened(outline, away) {
  const corners = ordered(outline);
  return corners.map((corner, index) => {
    const before = corners[(index + corners.length - 1) % corners.length];
    const after = corners[(index + 1) % corners.length];
    const firstLong = Math.hypot(corner[0] - before[0], corner[1] - before[1]);
    const secondLong = Math.hypot(after[0] - corner[0], after[1] - corner[1]);
    const first = [(corner[1] - before[1]) / firstLong, -(corner[0] - before[0]) / firstLong];
    const second = [(after[1] - corner[1]) / secondLong, -(after[0] - corner[0]) / secondLong];
    const both = [first[0] + second[0], first[1] + second[1]];
    // At a sharp corner it goes no further than twice as far.
    const share = 2 / Math.max(1, both[0] * both[0] + both[1] * both[1]);
    return [corner[0] + both[0] * share * away, corner[1] + both[1] * share * away];
  });
}

// The sides of an outline: { from, to, long, along: [x, z], out: [x, z] } each.
export function sidesOf(outline) {
  const corners = ordered(outline);
  return corners.map((from, index) => {
    const to = corners[(index + 1) % corners.length];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const along = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    return { from, to, long, along, out: [along[1], -along[0]] };
  });
}

// What is thinner than this (metres) is a fine thing.
const FINE = 0.35;

// Makes an empty yard. `partOf(x, z)` names the part of the map a place is in; each part
// becomes a mesh of its own. `smallest` is the thinnest bar (metres) worth drawing, and
// bars thinner than `simplest` get plain edges; the thinnest of them have no ends.
// Above 0.8 (slow devices) thin pipes and small round things get fewer sides too.
export function makeYard(THREE, partOf, smallest, simplest) {
  const parts = new Map();
  let part = null;
  let forced = null;
  let shift = 0;

  // The part that new corners go into; `thick` is the size of what is being built.
  function choose(place, thick = 1) {
    let name = forced;
    if (name === null) {
      name = partOf(place[0], place[2]);
    }
    if (thick < FINE) {
      name += "-fine";
    }
    if (!parts.has(name)) {
      parts.set(name, { positions: [], normals: [], colours: [], sheets: [], indices: [] });
    }
    part = parts.get(name);
  }

  // One corner. Returns its number.
  function corner(place, normal, look, across, up, light) {
    part.positions.push(place[0], place[1], place[2]);
    part.normals.push(normal[0], normal[1], normal[2]);
    part.colours.push(look.colour[0] * light, look.colour[1] * light, look.colour[2] * light);
    let glow = 0;
    if (look.glow !== undefined) {
      glow = look.glow;
    }
    part.sheets.push(across, up, look.sheet, glow);
    return part.positions.length / 3 - 1;
  }

  // The way three places face.
  function facing(first, second, third) {
    const alongX = second[0] - first[0];
    const alongY = second[1] - first[1];
    const alongZ = second[2] - first[2];
    const upX = third[0] - first[0];
    const upY = third[1] - first[1];
    const upZ = third[2] - first[2];
    const normal = [alongY * upZ - alongZ * upY, alongZ * upX - alongX * upZ, alongX * upY - alongY * upX];
    const long = Math.hypot(normal[0], normal[1], normal[2]);
    if (long === 0) {
      return [0, 1, 0];
    }
    return [normal[0] / long, normal[1] / long, normal[2] / long];
  }

  // Where a place is on a tiling sheet: by the side its face looks to.
  function tiled(place, normal, look) {
    const tile = look.tile;
    let across = place[0];
    let up = place[1];
    if (Math.abs(normal[1]) > 0.8) {
      up = place[2];
    } else if (Math.abs(normal[0]) > 0.02 || Math.abs(normal[2]) > 0.02) {
      const flat = Math.hypot(normal[0], normal[2]);
      across = (place[0] * normal[2] - place[2] * normal[0]) / flat;
      up = place[1] / Math.max(0.3, flat);
    }
    if (look.isTurned === true) {
      return [up / tile + shift, across / tile];
    }
    return [across / tile + shift, up / tile + shift * 0.37];
  }

  const yard = {
    // Puts what follows into the part called `name`, or by its place when that is null.
    within(name) {
      forced = name;
    },
    // Moves the pictures of what follows along by a share, so that two houses don't
    // have the same stains.
    shiftBy(share) {
      shift = share;
    },
    // A flat face through three or four corners, running left round as seen from its
    // front. `lights` darkens single corners.
    face(places, look, lights) {
      choose(places[0]);
      const normal = facing(places[0], places[1], places[2]);
      const first = part.positions.length / 3;
      for (let index = 0; index < places.length; index += 1) {
        const spot = tiled(places[index], normal, look);
        let light = 1;
        if (lights !== undefined) {
          light = lights[index];
        }
        corner(places[index], normal, look, spot[0], spot[1], light);
      }
      for (let index = 1; index < places.length - 1; index += 1) {
        part.indices.push(first, first + index, first + index + 1);
      }
    },
    // A face that shows a part of a sheet: [left, foot, right, top], from 0 to 1. The
    // corners run left foot, right foot, right top, left top.
    picture(places, look, area) {
      choose(places[0]);
      const normal = facing(places[0], places[1], places[2]);
      const first = corner(places[0], normal, look, area[0], area[1], 1);
      corner(places[1], normal, look, area[2], area[1], 1);
      corner(places[2], normal, look, area[2], area[3], 1);
      corner(places[3], normal, look, area[0], area[3], 1);
      part.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    // A level face with any outline of [x, z] corners, seen from above, or from below
    // when `isUnder`.
    level(outline, height, look, isUnder = false) {
      const corners = ordered(outline);
      choose([corners[0][0], height, corners[0][1]]);
      let normal = [0, 1, 0];
      if (isUnder) {
        normal = [0, -1, 0];
      }
      const first = part.positions.length / 3;
      for (const place of corners) {
        corner([place[0], height, place[1]], normal, look, place[0] / look.tile + shift, place[1] / look.tile, 1);
      }
      for (const [one, two, three] of cutUp(corners)) {
        if (isUnder) {
          part.indices.push(first + one, first + two, first + three);
        } else {
          part.indices.push(first + one, first + three, first + two);
        }
      }
    },
    // The upright sides of an outline between two heights, darker at the foot.
    sides(outline, bottom, top, look, footLight = 1) {
      for (const side of sidesOf(outline)) {
        yard.face([[side.to[0], bottom, side.to[1]], [side.from[0], bottom, side.from[1]], [side.from[0], top, side.from[1]], [side.to[0], top, side.to[1]]], look, [footLight, footLight, 1, 1]);
      }
    },
    // A solid piece with any outline: sides, a top and, when `hasUnder`, a bottom.
    block(outline, bottom, top, look, topLook = look, hasUnder = false) {
      yard.sides(outline, bottom, top, look);
      yard.level(outline, top, topLook);
      if (hasUnder) {
        yard.level(outline, bottom, look, true);
      }
    },
    // A bar between two places, `wide` across and `high` up, its edges cut a little
    // when `cut` is above 0. All six sides are there.
    bar(from, to, wide, high, look, cut = 0) {
      const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const long = Math.hypot(way[0], way[1], way[2]);
      if (Math.max(wide, high) < smallest || long < 0.01) {
        return;
      }
      choose(from, Math.max(wide, high));
      way[0] /= long;
      way[1] /= long;
      way[2] /= long;
      let across = [way[2], 0, -way[0]];
      const flat = Math.hypot(across[0], across[2]);
      if (flat < 0.001) {
        across = [1, 0, 0];
      } else {
        across[0] /= flat;
        across[2] /= flat;
      }
      const up = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]];
      const halfWide = wide / 2;
      const halfHigh = high / 2;
      let ring = [[halfWide, -halfHigh], [halfWide, halfHigh], [-halfWide, halfHigh], [-halfWide, -halfHigh]];
      if (cut > 0 && Math.max(wide, high) >= simplest) {
        ring = [[halfWide, -halfHigh], [halfWide, halfHigh - cut], [halfWide - cut, halfHigh], [cut - halfWide, halfHigh], [-halfWide, halfHigh - cut], [-halfWide, -halfHigh]];
      }
      // The place of one corner of the ring at one end.
      function placeOf(end, spot) {
        return [end[0] + across[0] * spot[0] + up[0] * spot[1], end[1] + across[1] * spot[0] + up[1] * spot[1], end[2] + across[2] * spot[0] + up[2] * spot[1]];
      }
      let girth = 0;
      for (let index = 0; index < ring.length; index += 1) {
        const next = ring[(index + 1) % ring.length];
        const wideHere = Math.hypot(next[0] - ring[index][0], next[1] - ring[index][1]);
        const places = [placeOf(from, ring[index]), placeOf(from, next), placeOf(to, next), placeOf(to, ring[index])];
        const normal = facing(places[0], places[1], places[2]);
        const first = corner(places[0], normal, look, girth / look.tile, shift, 1);
        corner(places[1], normal, look, (girth + wideHere) / look.tile, shift, 1);
        corner(places[2], normal, look, (girth + wideHere) / look.tile, shift + long / look.tile, 1);
        corner(places[3], normal, look, girth / look.tile, shift + long / look.tile, 1);
        part.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        girth += wideHere;
      }
      if (Math.max(wide, high) < simplest * 0.3) {
        return;
      }
      for (const end of [from, to]) {
        let normal = way;
        if (end === from) {
          normal = [-way[0], -way[1], -way[2]];
        }
        const first = part.positions.length / 3;
        for (const spot of ring) {
          corner(placeOf(end, spot), normal, look, spot[0] / look.tile, spot[1] / look.tile, 1);
        }
        for (let index = 1; index < ring.length - 1; index += 1) {
          if (end === from) {
            part.indices.push(first, first + index + 1, first + index);
          } else {
            part.indices.push(first, first + index, first + index + 1);
          }
        }
      }
    },
    // A box standing on a place: `wide` along the direction `turn` (0 is +x), `deep`
    // across it.
    box(middle, wide, high, deep, turn, look, cut = 0) {
      const half = [Math.cos(turn) * wide / 2, Math.sin(turn) * wide / 2];
      const height = middle[1] + high / 2;
      yard.bar([middle[0] - half[0], height, middle[2] - half[1]], [middle[0] + half[0], height, middle[2] + half[1]], deep, high, look, cut);
    },
    // A round pipe along a path of places. `radii` is one number or one a place.
    pipe(path, radii, sides, look, isEnded = false) {
      let count = sides;
      if (simplest > 0.8 && !Array.isArray(radii) && radii < 0.35) {
        count = Math.min(4, sides);
      }
      const rings = path.length;
      let first = -1;
      let past = 0;
      for (let index = 0; index < rings; index += 1) {
        if (index > 0) {
          past += Math.hypot(path[index][0] - path[index - 1][0], path[index][1] - path[index - 1][1], path[index][2] - path[index - 1][2]) / look.tile;
        }
        let radius = radii;
        if (Array.isArray(radii)) {
          radius = radii[index];
        }
        const before = path[Math.max(0, index - 1)];
        const after = path[Math.min(rings - 1, index + 1)];
        const way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
        const long = Math.max(0.0001, Math.hypot(way[0], way[1], way[2]));
        let across = [way[2] / long, 0, -way[0] / long];
        const flat = Math.hypot(across[0], across[2]);
        if (flat < 0.05) {
          across = [1, 0, 0];
        } else {
          across = [across[0] / flat, 0, across[2] / flat];
        }
        const up = [(way[1] * across[2] - way[2] * across[1]) / long, (way[2] * across[0] - way[0] * across[2]) / long, (way[0] * across[1] - way[1] * across[0]) / long];
        if (first < 0) {
          let thick = 1;
          if (!Array.isArray(radii)) {
            thick = radii * 4;
          }
          choose(path[0], thick);
          first = part.positions.length / 3;
        }
        for (let step = 0; step <= count; step += 1) {
          const angle = (step / count) * Math.PI * 2;
          const cosine = Math.cos(angle);
          const sine = Math.sin(angle);
          const normal = [across[0] * cosine + up[0] * sine, across[1] * cosine + up[1] * sine, across[2] * cosine + up[2] * sine];
          corner([path[index][0] + normal[0] * radius, path[index][1] + normal[1] * radius, path[index][2] + normal[2] * radius], normal, look, (step / count) * Math.max(1, Math.round(radius * 6 / look.tile)), past + shift, 1);
        }
      }
      for (let index = 0; index < rings - 1; index += 1) {
        for (let step = 0; step < count; step += 1) {
          const here = first + index * (count + 1) + step;
          part.indices.push(here, here + 1, here + count + 1, here + 1, here + count + 2, here + count + 1);
        }
      }
      if (isEnded) {
        for (const ring of [0, rings - 1]) {
          // The lid has corners of its own, that look along the pipe.
          const near = path[ring];
          const other = path[Math.max(ring - 1, 1 - ring)];
          const long = Math.max(0.0001, Math.hypot(near[0] - other[0], near[1] - other[1], near[2] - other[2]));
          const outward = [(near[0] - other[0]) / long, (near[1] - other[1]) / long, (near[2] - other[2]) / long];
          const from = (first + ring * (count + 1)) * 3;
          const lid = part.positions.length / 3;
          for (let step = 0; step < count; step += 1) {
            const at = from + step * 3;
            const angle = (step / count) * Math.PI * 2;
            corner([part.positions[at], part.positions[at + 1], part.positions[at + 2]], outward, look, 0.5 + Math.cos(angle) * 0.1, 0.5 + Math.sin(angle) * 0.1, 1);
          }
          for (let step = 1; step < count - 1; step += 1) {
            part.indices.push(lid, lid + step, lid + step + 1);
          }
        }
      }
    },
    // A thing turned about an upright line through [x, z]: `profile` is a list of
    // [radius, height], from the bottom up, or down again inside a bowl.
    turned(middle, profile, sides, look, startAngle = 0, turnBy = Math.PI * 2) {
      let count = sides;
      if (simplest > 0.8 && profile.every((spot) => { return spot[0] < 1; })) {
        count = Math.min(6, sides);
      }
      choose([middle[0], 0, middle[1]]);
      for (let ring = 0; ring < profile.length - 1; ring += 1) {
        const low = profile[ring];
        const high = profile[ring + 1];
        const slope = [high[1] - low[1], low[0] - high[0]];
        const long = Math.max(0.0001, Math.hypot(slope[0], slope[1]));
        const first = part.positions.length / 3;
        for (let step = 0; step <= count; step += 1) {
          const angle = startAngle + (step / count) * turnBy;
          const cosine = Math.cos(angle);
          const sine = Math.sin(angle);
          const normal = [cosine * slope[0] / long, slope[1] / long, sine * slope[0] / long];
          const across = (step / count) * Math.max(1, Math.round((Math.abs(turnBy) * Math.max(low[0], high[0])) / look.tile));
          corner([middle[0] + cosine * low[0], low[1], middle[1] + sine * low[0]], normal, look, across, low[1] / look.tile, 1);
          corner([middle[0] + cosine * high[0], high[1], middle[1] + sine * high[0]], normal, look, across, (low[1] + long) / look.tile, 1);
        }
        for (let step = 0; step < count; step += 1) {
          const here = first + step * 2;
          part.indices.push(here, here + 1, here + 2, here + 1, here + 3, here + 2);
        }
      }
    },
    // Joins each part into a mesh. Returns [{ name, mesh }].
    build(material) {
      const meshes = [];
      for (const [name, gathered] of parts) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(gathered.positions), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(gathered.normals), 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(gathered.colours), 3));
        geometry.setAttribute("sheet", new THREE.BufferAttribute(new Float32Array(gathered.sheets), 4));
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(gathered.indices), 1));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = "around-" + name;
        meshes.push({ name, mesh });
      }
      parts.clear();
      return meshes;
    },
  };
  return yard;
}

// The places of a cable that hangs `sag` metres through between two places.
export function hangingPath(from, to, sag, pieces) {
  const path = [];
  for (let index = 0; index <= pieces; index += 1) {
    const share = index / pieces;
    path.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share]);
  }
  return path;
}
