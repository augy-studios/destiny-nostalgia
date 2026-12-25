// Explore: builds the solid things of the Simulant Past out of worn shapes, and joins
// them into as few meshes as it can: one for each piece of the land, so that what is
// behind you isn't drawn.
//
// Nothing here has a ruled edge: blocks are bevelled, chipped and a little out of
// true, by a noise that depends on the place alone, so that no gaps open at corners.

import { noiseAt } from "./simulant-past-around-plan.js";

// The land is cut into squares this wide (metres) up to this far out; the rest goes by
// the way it lies.
const SQUARE = 150;
const SQUARES_REACH = 260;
const SLICES = 6;

export const STONE = 0;
export const ROCK = 1;
export const TURF = 2;
export const BARK = 3;
export const EARTH = 4;

// Which piece of the land a place belongs to.
function pieceAt(pointX, pointZ) {
  if (Math.abs(pointX) < SQUARES_REACH && Math.abs(pointZ) < SQUARES_REACH) {
    return Math.floor(pointX / SQUARE + 0.5) + ":" + Math.floor(pointZ / SQUARE + 0.5);
  }
  return "far" + Math.floor((Math.atan2(pointZ, pointX) / Math.PI + 1) * 0.4999 * SLICES);
}

// Makes a yard. Its things are of a `sort`: "solid", "cards", "great", "small" or "fluid".
// Those named in `whole` are few, and make one mesh over all the land.
export function makeYard(THREE, whole) {
  const bins = new Map();
  let piece = "0:0";

  // The bin for things of one sort in the present piece of the land.
  function binFor(sort) {
    let key = sort + "/" + piece;
    if (whole.includes(sort)) {
      key = sort;
    }
    if (!bins.has(key)) {
      bins.set(key, { sort, positions: [], normals: [], colours: [], extras: [], indices: [] });
    }
    return bins.get(key);
  }

  // Adds one corner. `extra` is [across, down, kind] for solids and [across, down, sway]
  // for the others.
  function addCorner(bin, place, normal, colour, extra) {
    bin.positions.push(place[0], place[1], place[2]);
    bin.normals.push(normal[0], normal[1], normal[2]);
    bin.colours.push(colour[0], colour[1], colour[2]);
    bin.extras.push(extra[0], extra[1], extra[2]);
  }

  // Adds a sheet of corners, `rows` by `columns`, with soft light over it.
  // `options`: { placeAt(row, column), colourAt(row, column, place), extraAt(row, column),
  // isRound (its last column is its first), isTurned (it faces the other way) }.
  function addSheet(sort, rows, columns, options) {
    const bin = binFor(sort);
    const first = bin.positions.length / 3;
    const places = [];
    const normals = new Float32Array(rows * columns * 3);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        places.push(options.placeAt(row, column));
      }
    }
    function addFace(one, two, three) {
      const from = places[one];
      const acrossX = places[two][0] - from[0];
      const acrossY = places[two][1] - from[1];
      const acrossZ = places[two][2] - from[2];
      const downX = places[three][0] - from[0];
      const downY = places[three][1] - from[1];
      const downZ = places[three][2] - from[2];
      const normalX = acrossY * downZ - acrossZ * downY;
      const normalY = acrossZ * downX - acrossX * downZ;
      const normalZ = acrossX * downY - acrossY * downX;
      if (normalX * normalX + normalY * normalY + normalZ * normalZ < 0.0000000001) {
        return;
      }
      for (const corner of [one, two, three]) {
        normals[corner * 3] += normalX;
        normals[corner * 3 + 1] += normalY;
        normals[corner * 3 + 2] += normalZ;
      }
      bin.indices.push(first + one, first + two, first + three);
    }
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const here = row * columns + column;
        if (options.isTurned === true) {
          addFace(here, here + columns, here + 1);
          addFace(here + 1, here + columns, here + columns + 1);
        } else {
          addFace(here, here + 1, here + columns);
          addFace(here + 1, here + columns + 1, here + columns);
        }
      }
    }
    if (options.isRound === true) {
      for (let row = 0; row < rows; row += 1) {
        const start = row * columns * 3;
        const end = (row * columns + columns - 1) * 3;
        for (let part = 0; part < 3; part += 1) {
          const both = normals[start + part] + normals[end + part];
          normals[start + part] = both;
          normals[end + part] = both;
        }
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column;
        const long = Math.hypot(normals[index * 3], normals[index * 3 + 1], normals[index * 3 + 2]) + 0.0000001;
        addCorner(bin, places[index], [normals[index * 3] / long, normals[index * 3 + 1] / long, normals[index * 3 + 2] / long], options.colourAt(row, column, places[index]), options.extraAt(row, column));
      }
    }
  }

  // Where the corners of a block stand along one side: close at both ends for the bevel,
  // and every `cell` metres between.
  function linesAlong(half, bevel, cell) {
    if (cell === 0) {
      return [-half, half];
    }
    const lines = [-half, -half + bevel];
    const inner = half * 2 - bevel * 2;
    const parts = Math.max(1, Math.round(inner / cell));
    for (let part = 1; part < parts; part += 1) {
      lines.push(-half + bevel + (inner * part) / parts);
    }
    lines.push(half - bevel, half);
    return lines;
  }

  // Adds a worn block. `options`: {
  //   at [x, y, z] its middle, size [wide, tall, deep], turn, tilt,
  //   kind, colour, light (how much of the stone's light it shows, 0 to 1),
  //   bevel, cell (0 for a plain far one), rough (metres its sides wander),
  //   hasBottom (true if it can be seen from below),
  //   hidden (sides nobody can see, as [axis, side])
  // }
  function addBlock(options) {
    const half = [options.size[0] / 2, options.size[1] / 2, options.size[2] / 2];
    let bevel = 0.14;
    if (options.bevel !== undefined) {
      bevel = options.bevel;
    }
    bevel = Math.min(bevel, half[0] * 0.4, half[1] * 0.4, half[2] * 0.4);
    let cell = 3;
    if (options.cell !== undefined) {
      cell = options.cell;
    }
    let rough = 0.12;
    if (options.rough !== undefined) {
      rough = options.rough;
    }
    let turn = 0;
    if (options.turn !== undefined) {
      turn = options.turn;
    }
    let tilt = 0;
    if (options.tilt !== undefined) {
      tilt = options.tilt;
    }
    let light = 0;
    if (options.light !== undefined) {
      light = options.light;
    }
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    const seed = options.at[0] * 0.37 + options.at[2] * 0.71 + options.at[1] * 0.13;
    const shift = Math.floor(noiseAt(seed * 3.1, 7.7) * 40) * 0.9;

    // Moves a corner of the true block to where it is on the worn one.
    function wear(place) {
      const worn = [place[0], place[1], place[2]];
      let edges = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        if (Math.abs(Math.abs(place[axis]) - half[axis]) < 0.0001) {
          edges += 1;
        }
      }
      for (let axis = 0; axis < 3; axis += 1) {
        const one = place[(axis + 1) % 3];
        const two = place[(axis + 2) % 3];
        if (Math.abs(Math.abs(place[axis]) - half[axis]) >= 0.0001) {
          // Corners between the ends slide a little, so that no two cells are alike.
          worn[axis] += rough * 0.8 * (noiseAt(one * 0.7 + seed, two * 0.7 + axis * 5) - 0.5);
          continue;
        }
        const side = Math.sign(place[axis]);
        let inward = rough * noiseAt(one * 0.33 + seed + axis * 9 + side * 3, two * 0.33 + 50) * 1.2;
        if (edges > 1 && cell > 0) {
          const chip = noiseAt(one * 0.9 + seed * 1.7 + axis, two * 0.9 + place[axis] + 80);
          inward += bevel * (0.35 + 0.9 * chip) + rough * 3 * Math.max(0, chip - 0.72);
        }
        worn[axis] -= side * inward;
      }
      return worn;
    }

    // Puts a corner of the block into the world.
    function settle(place) {
      const worn = wear(place);
      const leanX = worn[0] * Math.cos(tilt) - worn[1] * Math.sin(tilt);
      const leanY = worn[0] * Math.sin(tilt) + worn[1] * Math.cos(tilt);
      return [options.at[0] + leanX * cosine + worn[2] * sine, options.at[1] + leanY, options.at[2] - leanX * sine + worn[2] * cosine];
    }

    const lines = [linesAlong(half[0], bevel, cell), linesAlong(half[1], bevel, cell), linesAlong(half[2], bevel, cell)];
    for (let axis = 0; axis < 3; axis += 1) {
      for (const side of [-1, 1]) {
        if (axis === 1 && side === -1 && options.hasBottom !== true) {
          continue;
        }
        const isHidden = options.hidden !== undefined && options.hidden.some((one) => {
          return one[0] === axis && one[1] === side;
        });
        if (isHidden) {
          continue;
        }
        const across = lines[(axis + 1) % 3];
        const down = lines[(axis + 2) % 3];
        addSheet("solid", down.length, across.length, {
          isTurned: side < 0,
          placeAt(row, column) {
            const place = [0, 0, 0];
            place[axis] = side * half[axis];
            place[(axis + 1) % 3] = across[column];
            place[(axis + 2) % 3] = down[row];
            return settle(place);
          },
          colourAt(row, column, place) {
            // Darker underneath and toward the foot.
            const up = (place[1] - options.at[1]) / options.size[1] + 0.5;
            let shade = 0.74 + 0.26 * Math.min(1, Math.max(0, up * 1.8));
            if (axis === 1 && side < 0) {
              shade = 0.62;
            }
            return [options.colour[0] * shade, options.colour[1] * shade, options.colour[2] * shade];
          },
          extraAt() {
            return [shift, light, options.kind];
          },
        });
      }
    }
  }

  // Adds a limb along `points` ([x, y, z]) that is `radii` thick at each, with `sides` sides.
  // `ribs` is how many metres of bark one picture covers.
  function addLimb(points, radii, sides, options) {
    const directions = points.map((point, index) => {
      const from = points[Math.max(0, index - 1)];
      const to = points[Math.min(points.length - 1, index + 1)];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) + 0.0001;
      return [(to[0] - from[0]) / long, (to[1] - from[1]) / long, (to[2] - from[2]) / long];
    });
    let walked = 0;
    const lengths = points.map((point, index) => {
      if (index > 0) {
        const from = points[index - 1];
        walked += Math.hypot(point[0] - from[0], point[1] - from[1], point[2] - from[2]);
      }
      return walked;
    });
    const round = Math.max(1, Math.round((radii[0] * 6.28) / 3));
    // One way straight out from the limb at each point. It is carried on from point to
    // point, so that the bark never twists where the limb bends.
    const outward = [];
    let carried = [1, 0, 0];
    for (const way of directions) {
      let along = carried[0] * way[0] + carried[1] * way[1] + carried[2] * way[2];
      if (outward.length === 0 && Math.abs(along) > 0.9) {
        carried = [0, 0, 1];
        along = way[2];
      }
      const rest = [carried[0] - way[0] * along, carried[1] - way[1] * along, carried[2] - way[2] * along];
      const long = Math.hypot(rest[0], rest[1], rest[2]) + 0.0001;
      carried = [rest[0] / long, rest[1] / long, rest[2] / long];
      outward.push(carried);
    }
    addSheet("solid", points.length, sides + 1, {
      isRound: true,
      isTurned: true,
      placeAt(row, column) {
        const way = directions[row];
        // The second way out stands across the first.
        const side = outward[row];
        const upX = side[1] * way[2] - side[2] * way[1];
        const upY = side[2] * way[0] - side[0] * way[2];
        const upZ = side[0] * way[1] - side[1] * way[0];
        const angle = ((column % sides) / sides) * Math.PI * 2;
        let radius = radii[row];
        if (options.flutes > 0) {
          radius *= 1 + options.flutes * Math.pow(1 - row / points.length, 2) * (noiseAt(Math.cos(angle) * 2.2 + 30 + points[0][0], Math.sin(angle) * 2.2 + 30) - 0.4) * 2.4;
        }
        const across = Math.cos(angle) * radius;
        const up = Math.sin(angle) * radius;
        return [points[row][0] + side[0] * across + upX * up, points[row][1] + side[1] * across + upY * up, points[row][2] + side[2] * across + upZ * up];
      },
      colourAt(row) {
        const share = row / (points.length - 1);
        return [0, 1, 2].map((part) => {
          return options.from[part] + (options.to[part] - options.from[part]) * share;
        });
      },
      extraAt(row, column) {
        return [(column / sides) * round, lengths[row] / 3, BARK];
      },
    });
  }

  // Adds a round thing about an upright line. `profile` is [[radius, height], ...] from its
  // top to its foot; `skin` says where its picture starts and ends along that, or null for
  // its plain parts.
  function addTurned(sort, at, profile, sides, options) {
    addSheet(sort, profile.length, sides + 1, {
      isRound: true,
      isTurned: true,
      placeAt(row, column) {
        const angle = ((column % sides) / sides) * Math.PI * 2;
        return [at[0] + Math.cos(angle) * profile[row][0], at[1] + profile[row][1], at[2] - Math.sin(angle) * profile[row][0]];
      },
      colourAt(row) {
        return options.colourAt(row);
      },
      extraAt(row, column) {
        return options.extraAt(row, column / sides);
      },
    });
  }

  // Adds a boulder: a lump with flat faces broken into it. `options`: { at, size [half wide,
  // half tall, half deep], turn, colour, kind, detail (rings), moss (0 or 1) }.
  function addBoulder(options) {
    const rings = options.detail;
    const spokes = rings * 2;
    const cosine = Math.cos(options.turn);
    const sine = Math.sin(options.turn);
    const seed = options.at[0] * 1.3 + options.at[2] * 0.7;
    const cuts = [];
    for (let cut = 0; cut < 7; cut += 1) {
      const around = noiseAt(seed + cut * 3.1, 1.5) * 12.6;
      const up = noiseAt(seed + cut * 5.3, 9.5) * 1.5 - 0.35;
      const flat = Math.sqrt(Math.max(0, 1 - up * up * 0.6));
      cuts.push([Math.cos(around) * flat, up, Math.sin(around) * flat, 0.62 + 0.3 * noiseAt(seed + cut * 7.7, 4.5)]);
    }
    addSheet("solid", rings + 1, spokes + 1, {
      isRound: true,
      isTurned: true,
      placeAt(row, column) {
        const down = (row / rings) * Math.PI;
        const angle = ((column % spokes) / spokes) * Math.PI * 2;
        let wayX = Math.sin(down) * Math.cos(angle);
        let wayY = Math.cos(down);
        let wayZ = -Math.sin(down) * Math.sin(angle);
        let radius = 0.82 + 0.4 * (noiseAt(wayX * 1.7 + seed, wayZ * 1.7 + wayY * 1.3 + 20) + 0.4 * noiseAt(wayX * 4.6 + seed, wayZ * 4.6 + wayY * 4 + 60) - 0.6);
        for (const cut of cuts) {
          const toward = wayX * cut[0] + wayY * cut[1] + wayZ * cut[2];
          if (toward * radius > cut[3]) {
            radius = cut[3] / toward;
          }
        }
        wayX *= radius * options.size[0];
        wayY *= radius * options.size[1];
        wayZ *= radius * options.size[2];
        return [options.at[0] + wayX * cosine + wayZ * sine, options.at[1] + wayY, options.at[2] - wayX * sine + wayZ * cosine];
      },
      colourAt(row, column, place) {
        const shade = 0.62 + 0.38 * Math.min(1, Math.max(0, (place[1] - options.at[1]) / options.size[1] + 0.6));
        return [options.colour[0] * shade, options.colour[1] * shade, options.colour[2] * shade];
      },
      extraAt() {
        return [0, options.moss, options.kind];
      },
    });
  }

  // Adds a flat cut-out: a piece of the picture of leaves and flowers (`box`, one of CARDS)
  // that stands on `foot`, `across` wide ([x, y, z] from its left to its right) and `up`
  // high ([x, y, z]). Only its upper end sways, or its lower where `hangs` is true.
  function addCard(box, foot, across, up, colour, sway, hangs = false) {
    const bin = binFor("cards");
    const first = bin.positions.length / 3;
    const corners = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]];
    for (const corner of corners) {
      const place = [0, 1, 2].map((part) => {
        return foot[part] + across[part] * corner[0] + up[part] * corner[1];
      });
      let moves = corner[1] * sway;
      if (hangs) {
        moves = (1 - corner[1]) * sway;
      }
      const shade = 0.72 + 0.28 * corner[1];
      const right = box[0] + (box[2] - box[0]) * (corner[0] + 0.5);
      // The very edge of a square would let its neighbour in.
      const inset = 0.004;
      addCorner(bin, place, [0, 0.94, -0.34], [colour[0] * shade, colour[1] * shade, colour[2] * shade], [Math.min(box[2] - inset, Math.max(box[0] + inset, right)), box[3] - inset - (box[3] - box[1] - inset * 2) * corner[1], moves]);
    }
    bin.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  // Makes the meshes. `materials` are those of simulant-past-around-look.js.
  function build(materials) {
    const meshes = [];
    for (const bin of bins.values()) {
      if (bin.indices.length === 0) {
        continue;
      }
      const geometry = new THREE.BufferGeometry();
      const count = bin.positions.length / 3;
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bin.positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bin.normals), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bin.colours), 3));
      if (bin.sort === "solid") {
        geometry.setAttribute("surface", new THREE.BufferAttribute(new Float32Array(bin.extras), 3));
      } else {
        const uv = new Float32Array(count * 2);
        const sway = new Float32Array(count);
        for (let index = 0; index < count; index += 1) {
          uv[index * 2] = bin.extras[index * 3];
          uv[index * 2 + 1] = bin.extras[index * 3 + 1];
          sway[index] = bin.extras[index * 3 + 2];
        }
        geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        if (bin.sort === "cards") {
          geometry.setAttribute("sway", new THREE.BufferAttribute(sway, 1));
        }
      }
      let indices = new Uint32Array(bin.indices);
      if (count < 65536) {
        indices = new Uint16Array(bin.indices);
      }
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, materials[bin.sort]);
      mesh.name = "around-" + bin.sort;
      mesh.receiveShadow = bin.sort === "solid";
      mesh.castShadow = bin.sort === "solid";
      meshes.push(mesh);
    }
    bins.clear();
    return meshes;
  }

  return {
    // Everything added from now on belongs to the piece of the land round here.
    moveTo(pointX, pointZ) {
      piece = pieceAt(pointX, pointZ);
    },
    addSheet, addBlock, addLimb, addTurned, addBoulder, addCard, build,
  };
}
