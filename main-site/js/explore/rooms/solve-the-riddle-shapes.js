// Explore: collects the solid things of the flooded rooms into one mesh for
// each room. Every corner knows its tint, which picture lies on it and how
// dirty it is; the light and the dirt are done by the shader
// (solve-the-riddle-look.js).
//
// A `look` is { kind, tint, glow, grime, metres }:
//   kind    0 pale stone, 1 dark cut stone, 2 moss and earth, 3 woven panels
//   tint    [red, green, blue] on the picture
//   glow    how much it shines by itself
//   grime   how much black water has run down it, 0 to 1
//   metres  how many metres the picture covers
//   isWrapped  a sheet's picture follows the sheet round its bends, for rough rock

const PLAIN = { kind: 0, tint: [1, 1, 1], glow: 0, grime: 0.5, metres: 4 };

// The way from the second place to the first.
function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

// The way square to two others.
function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

// The same way, 1 long.
function unitOf(way) {
  const long = Math.max(Math.hypot(...way), 0.000001);
  return way.map((part) => { return part / long; });
}

// Makes a collector. `random` is a seeded maker of numbers from 0 to 1.
export function createShapes(THREE, random) {
  const heap = { position: [], normal: [], uv: [], tint: [], mark: [], index: [] };
  // Where everything is put until it is moved again: see stand().
  let stand = null;

  function lookOf(look) {
    return { ...PLAIN, ...look };
  }

  // Adds one corner and gives its number.
  function corner(place, normal, uv, look, shade = 1) {
    const number = heap.position.length / 3;
    if (stand === null) {
      heap.position.push(place[0], place[1], place[2]);
      heap.normal.push(normal[0], normal[1], normal[2]);
    } else {
      const { x, z, cosine, sine } = stand;
      heap.position.push(x + place[0] * cosine + place[2] * sine, place[1], z - place[0] * sine + place[2] * cosine);
      heap.normal.push(normal[0] * cosine + normal[2] * sine, normal[1], normal[2] * cosine - normal[0] * sine);
    }
    heap.uv.push(uv[0], uv[1]);
    heap.tint.push(look.tint[0] * shade, look.tint[1] * shade, look.tint[2] * shade, look.glow);
    heap.mark.push(look.kind, look.grime);
    return number;
  }

  // The picture is laid on by the metre, from the side a face looks to most, so
  // that neighbours fit together.
  function uvOf(place, normal, metres) {
    const [x, y, z] = normal.map(Math.abs);
    if (y >= x && y >= z) {
      return [place[0] / metres, place[2] / metres];
    }
    if (x > z) {
      return [place[2] / metres, place[1] / metres];
    }
    return [place[0] / metres, place[1] / metres];
  }

  // A flat piece with four corners, going round to the left as seen from its front.
  function quad(corners, wanted) {
    const look = lookOf(wanted);
    let normal = crossOf(minus(corners[1], corners[0]), minus(corners[3], corners[0]));
    if (Math.hypot(...normal) < 0.000001) {
      normal = crossOf(minus(corners[2], corners[1]), minus(corners[3], corners[2]));
    }
    normal = unitOf(normal);
    const numbers = corners.map((place) => {
      return corner(place, normal, uvOf(place, normal, look.metres), look);
    });
    heap.index.push(numbers[0], numbers[1], numbers[2], numbers[0], numbers[2], numbers[3]);
  }

  // Turns a place round the upright line through `at`.
  function turned(at, turn, x, y, z) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    return [at[0] + x * cosine + z * sine, at[1] + y, at[2] - x * sine + z * cosine];
  }

  // A square pillar turned on no lathe: `rings` is [half across, half along, y]
  // from the foot up. Its corners are cut off by `cut` metres.
  function squareTower(at, rings, wanted, { turn = 0, cut = 0.05, hasTop = true, hasFoot = false } = {}) {
    const look = lookOf(wanted);
    function around([across, along, y], middleX = 0, middleZ = 0) {
      const edge = Math.min(cut, across * 0.4, along * 0.4);
      const flat = [[across, -along + edge], [across, along - edge], [across - edge, along], [-across + edge, along], [-across, along - edge], [-across, -along + edge], [-across + edge, -along], [across - edge, -along]];
      return flat.map(([x, z]) => { return turned(at, turn, x + middleX, y, z + middleZ); });
    }
    const loops = rings.map((ring) => { return around(ring, ring[3], ring[4]); });
    for (let level = 1; level < loops.length; level += 1) {
      for (let side = 0; side < 8; side += 1) {
        const next = (side + 1) % 8;
        quad([loops[level - 1][next], loops[level - 1][side], loops[level][side], loops[level][next]], look);
      }
    }
    function lid(loop, isUp) {
      const normal = [0, -1, 0];
      if (isUp) {
        normal[1] = 1;
      }
      const numbers = loop.map((place) => { return corner(place, normal, uvOf(place, normal, look.metres), look); });
      for (let side = 1; side < 7; side += 1) {
        heap.index.push(numbers[0], numbers[side], numbers[side + 1]);
      }
    }
    if (hasTop) {
      lid(loops[loops.length - 1], true);
    }
    if (hasFoot) {
      lid(loops[0], false);
    }
  }

  // A block whose foot's middle is `at`. `top` is its top's size as shares of
  // the foot's, and `lean` moves the top.
  function block(at, size, wanted, { turn = 0, top = [1, 1], lean = [0, 0], cut = 0.04 } = {}) {
    squareTower(at, [[size[0] / 2, size[2] / 2, 0, 0, 0], [(size[0] / 2) * top[0], (size[2] / 2) * top[1], size[1], lean[0], lean[1]]], wanted, { turn, cut, hasFoot: true });
  }

  // A plain box without cut edges or an underside, for what is small or far off.
  // `at` is the middle of its foot.
  function box(at, size, wanted, turn = 0) {
    const [wide, high, deep] = [size[0] / 2, size[1], size[2] / 2];
    const ring = [[-wide, deep], [wide, deep], [wide, -deep], [-wide, -deep]];
    const low = ring.map(([x, z]) => { return turned(at, turn, x, 0, z); });
    const top = ring.map(([x, z]) => { return turned(at, turn, x, high, z); });
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      quad([low[side], low[next], top[next], top[side]], wanted);
    }
    quad(top, wanted);
  }

  // A sheet with `columns` by `rows` squares: pointAt(u, v) gives its places,
  // shadeAt(u, v, place) how bright it is there. Its light runs smoothly.
  function sheet(columns, rows, pointAt, wanted, shadeAt = null) {
    const look = lookOf(wanted);
    const numbers = [];
    const step = 0.004;
    // About how wide and how long the sheet is, along its bends.
    const spans = [0, 0];
    if (look.isWrapped) {
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          const here = pointAt(column / columns, row / rows);
          if (column > 0) {
            spans[0] += Math.hypot(...minus(here, pointAt((column - 1) / columns, row / rows))) / (rows + 1);
          }
          if (row > 0) {
            spans[1] += Math.hypot(...minus(here, pointAt(column / columns, (row - 1) / rows))) / (columns + 1);
          }
        }
      }
    }
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const u = column / columns;
        const v = row / rows;
        const place = pointAt(u, v);
        const across = minus(pointAt(u + step, v), pointAt(u - step, v));
        const up = minus(pointAt(u, v + step), pointAt(u, v - step));
        const normal = unitOf(crossOf(across, up));
        let shade = 1;
        if (shadeAt !== null) {
          shade = shadeAt(u, v, place);
        }
        let uv = uvOf(place, normal, look.metres);
        if (look.isWrapped) {
          uv = [(u * spans[0]) / look.metres, (v * spans[1]) / look.metres];
        }
        numbers.push(corner(place, normal, uv, look, shade));
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const first = row * (columns + 1) + column;
        heap.index.push(numbers[first], numbers[first + 1], numbers[first + columns + 2], numbers[first], numbers[first + columns + 2], numbers[first + columns + 1]);
      }
    }
  }

  // A limb along `line`, a list of [x, y, z, radius], with `sides` sides.
  function limb(line, sides, wanted) {
    const look = lookOf(wanted);
    const loops = [];
    let along = 0;
    line.forEach((spot, index) => {
      const before = line[Math.max(index - 1, 0)];
      const after = line[Math.min(index + 1, line.length - 1)];
      const way = unitOf(minus(after, before));
      let aside = [1, 0, 0];
      if (Math.abs(way[0]) > 0.8) {
        aside = [0, 0, 1];
      }
      const first = unitOf(crossOf(way, aside));
      const second = crossOf(way, first);
      along += Math.hypot(...minus(spot, before));
      const loop = [];
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        const normal = [0, 1, 2].map((axis) => { return first[axis] * Math.cos(angle) + second[axis] * Math.sin(angle); });
        const place = [0, 1, 2].map((axis) => { return spot[axis] + normal[axis] * spot[3]; });
        loop.push(corner(place, normal, [(side / sides) * 0.5, along / look.metres], look));
      }
      loops.push(loop);
    });
    for (let part = 1; part < loops.length; part += 1) {
      for (let side = 0; side < sides; side += 1) {
        heap.index.push(loops[part - 1][side + 1], loops[part - 1][side], loops[part][side], loops[part - 1][side + 1], loops[part][side], loops[part][side + 1]);
      }
    }
  }

  // Rows of small raised slabs on a wall, as if cut in with a knife. `wall` is
  // { from, along, up, out } (three ways, the last one pointing off the wall).
  function studs(wall, long, high, count, wanted, { least = 0.3, most = 2.6, depth = 0.09, skip = null } = {}) {
    for (let number = 0; number < count; number += 1) {
      const width = least + random() ** 2 * (most - least);
      const height = 0.1 + random() ** 2 * 0.55;
      const right = random() * Math.max(long - width, 0);
      const above = random() * Math.max(high - height, 0);
      if (skip !== null && skip(right, above, width, height)) {
        continue;
      }
      const thick = depth * (0.4 + random());
      const spot = (across, rise, off) => {
        return [0, 1, 2].map((axis) => { return wall.from[axis] + wall.along[axis] * across + wall.up[axis] * rise + wall.out[axis] * off; });
      };
      const low = [spot(right, above, 0), spot(right + width, above, 0), spot(right + width, above + height, 0), spot(right, above + height, 0)];
      const front = [spot(right, above, thick), spot(right + width, above, thick), spot(right + width, above + height, thick), spot(right, above + height, thick)];
      const shade = 0.75 + random() * 0.5;
      const look = lookOf(wanted);
      look.tint = look.tint.map((part) => { return part * shade; });
      quad(front, look);
      for (let side = 0; side < 4; side += 1) {
        const next = (side + 1) % 4;
        quad([low[side], low[next], front[next], front[side]], look);
      }
    }
  }

  // One blade of grass or reed: it bends over by `bend` ([x, z] in metres) and
  // sways more the higher up. `parts` is how many pieces it has.
  function blade(foot, high, wide, bend, tint, parts) {
    const look = { ...PLAIN, kind: 4, tint };
    const long = Math.max(Math.hypot(bend[0], bend[1]), 0.0001);
    const aside = [(-bend[1] / long) * wide * 0.5, (bend[0] / long) * wide * 0.5];
    const normal = unitOf([bend[0] / long, 0.5, bend[1] / long]);
    let before = null;
    for (let part = 0; part < parts; part += 1) {
      const share = part / parts;
      const narrow = 1 - share * share * 0.8;
      const middle = [foot[0] + bend[0] * share * share, foot[1] + high * (share - share * share * 0.12), foot[2] + bend[1] * share * share];
      look.grime = share * high * 0.6;
      const shade = 0.4 + share * 0.8;
      const pair = [corner([middle[0] - aside[0] * narrow, middle[1], middle[2] - aside[1] * narrow], normal, [0, share], look, shade), corner([middle[0] + aside[0] * narrow, middle[1], middle[2] + aside[1] * narrow], normal, [1, share], look, shade)];
      if (before !== null) {
        heap.index.push(before[0], before[1], pair[1], before[0], pair[1], pair[0]);
      }
      before = pair;
    }
    look.grime = high * 0.6;
    const tip = corner([foot[0] + bend[0], foot[1] + high * 0.88, foot[2] + bend[1]], normal, [0.5, 1], look, 1.25);
    heap.index.push(before[0], before[1], tip);
  }

  // One leaf, folded along its middle. `way` is where it points, `aside` its
  // half width as a way of its own.
  function leaf(foot, way, aside, tint) {
    const look = { ...PLAIN, kind: 4, tint, grime: 0.35 };
    const normal = unitOf(crossOf(way, aside));
    const middle = [0, 1, 2].map((axis) => { return foot[axis] + way[axis] * 0.45; });
    const fold = [0, 1, 2].map((axis) => { return normal[axis] * 0.03; });
    const first = corner(foot, normal, [0.5, 0], look, 0.7);
    const left = corner([0, 1, 2].map((axis) => { return middle[axis] - aside[axis] + fold[axis]; }), unitOf([0, 1, 2].map((axis) => { return normal[axis] + aside[axis] * 3; })), [0, 0.5], look);
    const right = corner([0, 1, 2].map((axis) => { return middle[axis] + aside[axis] + fold[axis]; }), unitOf([0, 1, 2].map((axis) => { return normal[axis] - aside[axis] * 3; })), [1, 0.5], look, 0.85);
    const tip = corner([0, 1, 2].map((axis) => { return foot[axis] + way[axis]; }), normal, [0.5, 1], look, 1.15);
    heap.index.push(first, tip, left, first, right, tip);
  }

  return {
    quad, block, box, squareTower, sheet, limb, studs, blade, leaf,
    // From now on everything is built round x and z and turned by `turn`;
    // standFree() ends it.
    standAt(x, z, turn) {
      stand = { x, z, cosine: Math.cos(turn), sine: Math.sin(turn) };
    },
    standFree() {
      stand = null;
    },
    // A piece whose corners bring everything along: { spot, uv, crust }.
    face(corners, normal, wanted) {
      const numbers = corners.map(({ spot, uv, crust }) => { return corner(spot, normal, uv, { ...PLAIN, ...wanted, grime: crust }); });
      heap.index.push(numbers[0], numbers[1], numbers[2], numbers[0], numbers[2], numbers[3]);
    },
    // A face standing upright with an upright groove in it, round at its top,
    // cut `deep` into the stone. `frame` is { from, along, up, out }; groove is
    // { left, right, low, high } in metres on the face.
    groovedFace({ from, along, up, out }, long, high, groove, wanted, deep = 0.13) {
      const look = lookOf(wanted);
      const spot = (across, rise, off = 0) => {
        return [0, 1, 2].map((axis) => { return from[axis] + along[axis] * across + up[axis] * rise + out[axis] * off; });
      };
      const { left, right, low, high: top } = groove;
      const middle = (left + right) / 2;
      const radius = (right - left) / 2;
      quad([spot(0, 0), spot(left, 0), spot(left, high), spot(0, high)], look);
      quad([spot(right, 0), spot(long, 0), spot(long, high), spot(right, high)], look);
      quad([spot(left, 0), spot(right, 0), spot(right, low), spot(left, low)], look);
      const inner = { ...look, tint: look.tint.map((part) => { return part * 0.42; }), grime: 0.9 };
      quad([spot(left, low, -deep), spot(right, low, -deep), spot(right, top + radius, -deep), spot(left, top + radius, -deep)], inner);
      quad([spot(left, low, 0), spot(left, low, -deep), spot(left, top, -deep), spot(left, top, 0)], inner);
      quad([spot(right, low, -deep), spot(right, low, 0), spot(right, top, 0), spot(right, top, -deep)], inner);
      quad([spot(left, low, 0), spot(right, low, 0), spot(right, low, -deep), spot(left, low, -deep)], look);
      const parts = 6;
      for (let part = 0; part < parts; part += 1) {
        const first = Math.PI - (part / parts) * Math.PI;
        const second = Math.PI - ((part + 1) / parts) * Math.PI;
        const one = [middle + Math.cos(first) * radius, top + Math.sin(first) * radius];
        const two = [middle + Math.cos(second) * radius, top + Math.sin(second) * radius];
        quad([spot(one[0], one[1]), spot(two[0], two[1]), spot(two[0], high), spot(one[0], high)], look);
        quad([spot(one[0], one[1], -deep), spot(two[0], two[1], -deep), spot(two[0], two[1], 0), spot(one[0], one[1], 0)], inner);
      }
    },
    // Joins everything so far into one geometry and starts afresh.
    // `origin` moves it all, [x, y, z].
    finish(origin = [0, 0, 0]) {
      heap.position.forEach((part, index) => { heap.position[index] = part + origin[index % 3]; });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap.position), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(heap.normal), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(heap.uv), 2));
      geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(heap.tint), 4));
      geometry.setAttribute("aMark", new THREE.BufferAttribute(new Float32Array(heap.mark), 2));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(heap.index), 1));
      for (const list of Object.values(heap)) {
        list.length = 0;
      }
      return geometry;
    },
  };
}

// Collects flat pieces that bring their own place on a picture: hanging moss,
// twigs, and light. add(corners, spots, tint, mark) takes four of each.
export function createSheets(THREE) {
  const heap = { position: [], normal: [], uv: [], tint: [], mark: [], index: [] };
  let stand = null;
  return {
    // As in createShapes().
    standAt(x, z, turn) {
      stand = { x, z, cosine: Math.cos(turn), sine: Math.sin(turn) };
    },
    standFree() {
      stand = null;
    },
    add(wanted, spots, tint, mark = [4, 0]) {
      let corners = wanted;
      if (stand !== null) {
        const { x, z, cosine, sine } = stand;
        corners = wanted.map((place) => { return [x + place[0] * cosine + place[2] * sine, place[1], z - place[0] * sine + place[2] * cosine]; });
      }
      const first = heap.position.length / 3;
      const normal = unitOf(crossOf(minus(corners[1], corners[0]), minus(corners[3], corners[0])));
      corners.forEach((place, index) => {
        heap.position.push(...place);
        heap.normal.push(...normal);
        heap.uv.push(...spots[index]);
        heap.tint.push(...tint);
        // Only the lower corners of something that hangs move with the wind.
        let sway = mark[1];
        if (index > 1) {
          sway = 0;
        }
        heap.mark.push(mark[0], sway);
      });
      heap.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    isEmpty() {
      return heap.index.length === 0;
    },
    // `origin` moves it all, [x, y, z].
    finish(origin = [0, 0, 0]) {
      heap.position.forEach((part, index) => { heap.position[index] = part + origin[index % 3]; });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap.position), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(heap.normal), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(heap.uv), 2));
      geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(heap.tint), 4));
      geometry.setAttribute("aMark", new THREE.BufferAttribute(new Float32Array(heap.mark), 2));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(heap.index), 1));
      return geometry;
    },
  };
}
