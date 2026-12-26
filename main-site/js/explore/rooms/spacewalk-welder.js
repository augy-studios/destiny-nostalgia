// Explore: how the metal of the Morning Star is put together. A welder collects
// plates, bars, pipes and bent skins, and makes one mesh of each group of them.
//
// Each corner knows how its face is painted (KINDS), its colour, how open it is
// to the light (1) or how deep in a corner (0), and its place on the sheet in
// metres, from which spacewalk-shades.js draws seams, holes and cells.

// How a face is painted.
export const KINDS = {
  hull: 0, steel: 1, comb: 2, slots: 3, mesh: 4, lamp: 5, ribs: 6, tiles: 7, cells: 8, mark: 9, boards: 10, vents: 11, slats: 12, screen: 13, gloss: 14, smeared: 15,
};

// A number from 0 to 1 that is always the same for the same place.
export function chanceAt(x, y, z) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

export function add(one, two, times = 1) {
  return [one[0] + two[0] * times, one[1] + two[1] * times, one[2] + two[2] * times];
}

export function cross(one, two) {
  return [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
}

export function lengthOf(way) {
  return Math.hypot(way[0], way[1], way[2]);
}

export function unitOf(way) {
  const size = Math.max(lengthOf(way), 0.0000001);
  return [way[0] / size, way[1] / size, way[2] / size];
}

// Two ways across a line, so that a bar can be square to it. `up` is about where
// the second should point.
export function acrossOf(along, up = [0, 1, 0]) {
  let side = cross(along, up);
  if (lengthOf(side) < 0.05) {
    side = cross(along, [1, 0, 0.2]);
  }
  side = unitOf(side);
  return [side, unitOf(cross(side, along))];
}

const PLAIN = { colour: [0.5, 0.5, 0.5], kind: KINDS.steel, open: 1 };

// Makes a welder. `detail` is 2 for high, 1 for medium and 0 for low.
export function createWelder(detail) {
  let room = 4096;
  let count = 0;
  let positions = new Float32Array(room * 3);
  let sheets = new Float32Array(room * 2);
  let facings = new Int8Array(room * 4);
  let colours = new Uint8Array(room * 4);
  const corners = [];
  let frame = null;

  function grow() {
    room *= 2;
    const old = [positions, sheets, facings, colours];
    positions = new Float32Array(room * 3);
    sheets = new Float32Array(room * 2);
    facings = new Int8Array(room * 4);
    colours = new Uint8Array(room * 4);
    [positions, sheets, facings, colours].forEach((list, index) => {
      list.set(old[index]);
    });
  }

  // From the frame that is set to the station's own metres.
  function toPlace(point) {
    if (frame === null) {
      return point;
    }
    const { at, x, y, z, size } = frame;
    return [0, 1, 2].map((axis) => {
      return at[axis] + (x[axis] * point[0] + y[axis] * point[1] + z[axis] * point[2]) * size;
    });
  }

  function toWay(way) {
    if (frame === null) {
      return way;
    }
    const { x, y, z } = frame;
    return unitOf([0, 1, 2].map((axis) => {
      return x[axis] * way[0] + y[axis] * way[1] + z[axis] * way[2];
    }));
  }

  function corner(point, facing, sheet, look) {
    if (count === room) {
      grow();
    }
    const [x, y, z] = toPlace(point);
    positions.set([x, y, z], count * 3);
    sheets.set(sheet, count * 2);
    facings.set([Math.round(facing[0] * 127), Math.round(facing[1] * 127), Math.round(facing[2] * 127), look.kind], count * 4);
    const { colour, open = 1 } = look;
    colours.set([colour[0] * 255, colour[1] * 255, colour[2] * 255, open * 255].map((value) => {
      return Math.max(0, Math.min(255, Math.round(value)));
    }), count * 4);
    count += 1;
    return count - 1;
  }

  // A flat plate with four corners, once round. `sheet` gives their places in
  // metres; without it they are measured from the first corner.
  function quad(first, second, third, fourth, look, sheet = null) {
    const along = add(second, first, -1);
    const up = add(fourth, first, -1);
    let facing = cross(along, up);
    if (lengthOf(facing) < 0.0000001) {
      facing = cross(add(second, third, -1), add(fourth, third, -1));
    }
    if (lengthOf(facing) < 0.0000001) {
      return;
    }
    facing = toWay(unitOf(facing));
    let places = sheet;
    if (places === null) {
      const wide = lengthOf(along);
      const high = lengthOf(up);
      places = [[0, 0], [wide, 0], [wide, high], [0, high]];
    }
    const start = corner(first, facing, places[0], look);
    corner(second, facing, places[1], look);
    corner(third, facing, places[2], look);
    corner(fourth, facing, places[3], look);
    corners.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  // A block from its middle and its three sizes. `without` names sides that
  // nobody sees: any of "left right bottom top front back" (back is -z).
  function box(middle, size, look, without = "") {
    const [x, y, z] = size.map((value) => {
      return value / 2;
    });
    const at = (signX, signY, signZ) => {
      return [middle[0] + signX * x, middle[1] + signY * y, middle[2] + signZ * z];
    };
    const sides = {
      right: [at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)],
      left: [at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)],
      top: [at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)],
      bottom: [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)],
      front: [at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)],
      back: [at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)],
    };
    for (const [name, side] of Object.entries(sides)) {
      if (!without.includes(name)) {
        quad(side[0], side[1], side[2], side[3], look);
      }
    }
  }

  // A square bar between two places.
  function bar(from, to, wide, high, look, { up = [0, 1, 0], hasEnds = false } = {}) {
    const along = unitOf(add(to, from, -1));
    const [side, above] = acrossOf(along, up);
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([one, two]) => {
      return add([0, 0, 0].map((zero, axis) => {
        return side[axis] * one * wide * 0.5;
      }), above, two * high * 0.5);
    });
    for (let index = 0; index < 4; index += 1) {
      const next = (index + 1) % 4;
      quad(add(from, ring[index]), add(to, ring[index]), add(to, ring[next]), add(from, ring[next]), look);
    }
    if (hasEnds) {
      quad(add(from, ring[0]), add(from, ring[1]), add(from, ring[2]), add(from, ring[3]), look);
      quad(add(to, ring[3]), add(to, ring[2]), add(to, ring[1]), add(to, ring[0]), look);
    }
  }

  // A skin over rows of places: every row has as many as the first. Corners are
  // rounded where the skin bends softly, and stay sharp where it is folded.
  function skin(rows, look, { isRound = false, sharp = 0.72, lookAt = null, sheetAt = null } = {}) {
    const high = rows.length;
    const wide = rows[0].length;
    let faces = wide - 1;
    if (isRound) {
      faces = wide;
    }
    const facings3 = [];
    for (let row = 0; row < high - 1; row += 1) {
      const line = [];
      for (let column = 0; column < faces; column += 1) {
        const next = (column + 1) % wide;
        const one = add(rows[row + 1][next], rows[row][column], -1);
        const two = add(rows[row + 1][column], rows[row][next], -1);
        line.push(unitOf(cross(one, two)));
      }
      facings3.push(line);
    }
    const alongs = rows.map((line) => {
      let sum = 0;
      const list = [0];
      for (let column = 0; column < faces; column += 1) {
        sum += lengthOf(add(line[(column + 1) % wide], line[column], -1));
        list.push(sum);
      }
      return list;
    });
    // Where a corner is on the sheet: measured along the skin, or as `sheetAt`
    // says for flat ends, whose plates would run in circles otherwise.
    function placeOn(row, column, sum) {
      if (sheetAt !== null) {
        return sheetAt(rows[row][column % wide]);
      }
      return [sum, downs[row]];
    }
    const downs = [0];
    for (let row = 1; row < high; row += 1) {
      downs.push(downs[row - 1] + lengthOf(add(rows[row][0], rows[row - 1][0], -1)));
    }
    function facingAt(row, column, cornerRow, cornerColumn) {
      const own = facings3[row][column];
      let sum = [0, 0, 0];
      for (let down = cornerRow - 1; down <= cornerRow; down += 1) {
        for (let aside = cornerColumn - 1; aside <= cornerColumn; aside += 1) {
          let place = aside;
          if (isRound) {
            place = (aside + faces) % faces;
          }
          if (down >= 0 && down < high - 1 && place >= 0 && place < faces) {
            const other = facings3[down][place];
            if (own[0] * other[0] + own[1] * other[1] + own[2] * other[2] > sharp) {
              sum = add(sum, other);
            }
          }
        }
      }
      return toWay(unitOf(sum));
    }
    for (let row = 0; row < high - 1; row += 1) {
      for (let column = 0; column < faces; column += 1) {
        let paint = look;
        if (lookAt !== null) {
          paint = lookAt(row, column);
          if (paint === null) {
            continue;
          }
        }
        const next = (column + 1) % wide;
        const start = corner(rows[row][column], facingAt(row, column, row, column), placeOn(row, column, alongs[row][column]), paint);
        corner(rows[row][next], facingAt(row, column, row, column + 1), placeOn(row, column + 1, alongs[row][column + 1]), paint);
        corner(rows[row + 1][next], facingAt(row, column, row + 1, column + 1), placeOn(row + 1, column + 1, alongs[row + 1][column + 1]), paint);
        corner(rows[row + 1][column], facingAt(row, column, row + 1, column), placeOn(row + 1, column, alongs[row + 1][column]), paint);
        corners.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
  }

  // A round body along a line: rings of [how far along, radius].
  function turned(from, along, rings, sides, look, options = {}) {
    const way = unitOf(along);
    const [side, above] = acrossOf(way);
    skin(rings.map(([far, radius]) => {
      const middle = add(from, way, far);
      const line = [];
      for (let index = 0; index < sides; index += 1) {
        const angle = (index / sides) * Math.PI * 2;
        line.push(add(add(middle, side, Math.cos(angle) * radius), above, Math.sin(angle) * radius));
      }
      return line;
    }), look, { isRound: true, sharp: 0.45, ...options });
  }

  // A pipe through places, bent at each of them.
  function pipe(places, radius, look, sides = 6) {
    for (let index = 0; index < places.length - 1; index += 1) {
      const from = places[index];
      const way = add(places[index + 1], from, -1);
      turned(from, way, [[0, radius], [lengthOf(way), radius]], sides, look);
    }
  }

  // A girder of four long bars with struts between them.
  function truss(from, to, { wide = 1, high = 1, bay = 1.5, thick = 0.12, strut = 0.07, look = PLAIN, up = [0, 1, 0], sides = "left right top bottom", isCrossed = false } = {}) {
    const whole = add(to, from, -1);
    const along = unitOf(whole);
    const length = lengthOf(whole);
    const [side, above] = acrossOf(along, up);
    const edge = (far, one, two) => {
      return add(add(add(from, along, far), side, one * wide * 0.5), above, two * high * 0.5);
    };
    for (const [one, two] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      bar(edge(0, one, two), edge(length, one, two), thick, thick, look, { up: above });
    }
    const bays = Math.max(1, Math.round(length / bay));
    const step = length / bays;
    const walls = [];
    if (sides.includes("left")) {
      walls.push([[-1, -1], [-1, 1]]);
    }
    if (sides.includes("right")) {
      walls.push([[1, -1], [1, 1]]);
    }
    if (sides.includes("top")) {
      walls.push([[-1, 1], [1, 1]]);
    }
    if (sides.includes("bottom")) {
      walls.push([[-1, -1], [1, -1]]);
    }
    for (const [low, top] of walls) {
      for (let index = 0; index <= bays; index += 1) {
        const far = index * step;
        bar(edge(far, low[0], low[1]), edge(far, top[0], top[1]), strut, strut, look, { up: along });
        if (index < bays) {
          let start = low;
          let end = top;
          if (index % 2 === 1) {
            start = top;
            end = low;
          }
          bar(edge(far, start[0], start[1]), edge(far + step, end[0], end[1]), strut, strut, look, { up: along });
          if (isCrossed) {
            bar(edge(far, end[0], end[1]), edge(far + step, start[0], start[1]), strut, strut, look, { up: along });
          }
        }
      }
    }
  }

  // A handrail along places on the floor.
  function railing(places, look, { high = 1.05, step = 1.8, bars = 2 } = {}) {
    for (let index = 0; index < places.length - 1; index += 1) {
      const from = places[index];
      const way = add(places[index + 1], from, -1);
      const posts = Math.max(1, Math.round(lengthOf(way) / step));
      for (let post = 0; post <= posts; post += 1) {
        const foot = add(from, way, post / posts);
        bar(foot, add(foot, [0, high, 0]), 0.05, 0.05, look);
      }
      for (let line = 1; line <= bars; line += 1) {
        const height = [0, (high * line) / bars, 0];
        bar(add(from, height), add(places[index + 1], height), 0.045, 0.045, look);
      }
    }
  }

  return {
    detail, quad, box, bar, skin, turned, pipe, truss, railing,
    // Everything that `work` makes is measured from `at`, along three ways, and
    // `size` times as big.
    within(at, x, y, z, work, size = 1) {
      const before = frame;
      let sizeBefore = 1;
      if (before !== null) {
        sizeBefore = before.size;
      }
      const origin = toPlace(at);
      const ways = [x, y, z].map((way) => {
        return toWay(unitOf(way));
      });
      frame = { at: origin, x: ways[0], y: ways[1], z: ways[2], size: size * sizeBefore };
      work();
      frame = before;
    },
    // Everything that `work` makes, moved along by `way`.
    moved(way, work) {
      this.within(way, [1, 0, 0], [0, 1, 0], [0, 0, 1], work);
    },
    // How many triangles there are so far.
    count() {
      return corners.length / 3;
    },
    // The mesh of all of it.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(0, count * 3), 3));
      geometry.setAttribute("sheet", new THREE.BufferAttribute(sheets.slice(0, count * 2), 2));
      geometry.setAttribute("facing", new THREE.BufferAttribute(facings.slice(0, count * 4), 4));
      geometry.setAttribute("paint", new THREE.BufferAttribute(colours.slice(0, count * 4), 4, true));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(corners), 1));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}
