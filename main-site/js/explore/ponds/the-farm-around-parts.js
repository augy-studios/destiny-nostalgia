// Explore: small things that several parts of the Farm are furnished with, and the
// tools to make them: turned shapes, hoses, hanging cloth, cards cut out of the
// picture of plants (ivy, nets, signs), crates, plates, tables, lamps.
//
// `made` and `farm` are the two piles (around-kit.js). Each thing sets the pile's
// frame itself, so places are in metres of the map unless a comment says otherwise.

import { makePile } from "./around-kit.js";
import { CELL, CLOTH, GLOW, RUST, STEEL, lookOf } from "./the-farm-around-look.js";

export const DARK_IRON = lookOf(RUST, 3, [0.4, 0.34, 0.33]);
export const IRON = lookOf(RUST, 4, [0.94, 0.82, 0.76], 0.2);
export const RED_STEEL = lookOf(RUST, 3, [0.98, 0.76, 0.68]);
export const WHITE = lookOf(STEEL, 3.6, [1.3, 1.28, 1.22]);
export const GREY = lookOf(STEEL, 2.4, [0.62, 0.62, 0.62]);
export const BLACK = lookOf(STEEL, 2, [0.06, 0.06, 0.068]);
export const TEAL_EDGE = lookOf(STEEL, 3, [0.42, 0.6, 0.6]);
export const PLATE = lookOf(STEEL, 1.3, [0.3, 0.34, 0.42]);
export const TARP = lookOf(CLOTH, 2.4, [0.1, 0.19, 0.56]);

// A lamp's look: it shines in this colour.
export function glowOf(colour) {
  return lookOf(GLOW, 1, colour);
}

/* ------------------------------------------------------------------ */
/* Leaner piles                                                         */
/* ------------------------------------------------------------------ */

// A pile (around-kit.js) for the lower qualities: round things get fewer sides, and the
// smallest are left out.
export function leanPile(THREE, detail, isLean) {
  const pile = makePile(THREE, detail);
  if (!isLean) {
    return pile;
  }
  const { round, makeRound, add } = pile;
  pile.round = function leanRound(topRadius, bottomRadius, height, sides, x, bottom, z, look, isOpen = false) {
    const wide = Math.max(topRadius, bottomRadius);
    if (Math.max(wide * 2, height) < detail.smallest) {
      return;
    }
    let most = 5;
    if (wide > 0.35) {
      most = 8;
    }
    if (wide > 2) {
      most = 14;
    }
    round(topRadius, bottomRadius, height, Math.min(sides, most), x, bottom, z, look, isOpen);
  };
  pile.makeRound = function leanMakeRound(topRadius, bottomRadius, height, sides) {
    return makeRound(topRadius, bottomRadius, height, Math.min(sides, 7));
  };
  pile.add = function leanAdd(geometry, look, isMapped) {
    if (geometry.boundingSphere === null) {
      geometry.computeBoundingSphere();
    }
    if (geometry.boundingSphere.radius * 2 < detail.smallest) {
      geometry.dispose();
      return;
    }
    add(geometry, look, isMapped);
  };
  return pile;
}

/* ------------------------------------------------------------------ */
/* Shapes                                                               */
/* ------------------------------------------------------------------ */

// Turns a line of [radius, height] corners round the pile's upright axis at (x, z),
// from the foot up along the outside. `from` and `sweep` cut a piece out of the round.
export function addTurned(THREE, pile, line, sides, x, z, look, from = 0, sweep = Math.PI * 2) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const widest = Math.max(...line.map(function radiusOf(corner) {
    return corner[0];
  }));
  const rows = line.length;
  for (let side = 0; side <= sides; side += 1) {
    const angle = from + (side / sides) * sweep;
    let climbed = 0;
    for (let row = 0; row < rows; row += 1) {
      const [radius, height] = line[row];
      if (row > 0) {
        climbed += Math.hypot(radius - line[row - 1][0], height - line[row - 1][1]);
      }
      positions.push(x + Math.sin(angle) * radius, height, z + Math.cos(angle) * radius);
      uvs.push((side / sides) * sweep * widest, climbed);
      if (side > 0 && row > 0) {
        const corner = side * rows + row;
        indices.push(corner - rows - 1, corner - 1, corner, corner - rows - 1, corner, corner - rows);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  // Edges stay sharp: every face has corners of its own.
  const cut = geometry.toNonIndexed();
  geometry.dispose();
  cut.computeVertexNormals();
  pile.add(cut, look, true);
}

// A hose or a bent pipe through [x, y, z] places in the pile's frame.
export function addHose(THREE, pile, places, thickness, segments, sides, look) {
  const curve = new THREE.CatmullRomCurve3(places.map(function place(corner) {
    return new THREE.Vector3(corner[0], corner[1], corner[2]);
  }));
  const geometry = new THREE.TubeGeometry(curve, segments, thickness / 2, sides, false);
  const uv = geometry.getAttribute("uv");
  const long = curve.getLength();
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getY(index) * thickness * 3.14, uv.getX(index) * long);
  }
  pile.add(geometry, look, true);
}

// A bent sheet of cloth or tin: placeAt(across, down), both 0 to 1, gives each corner.
// `wide` and `tall` (metres) are how large its picture lies on it.
export function addSheet(THREE, pile, columns, rows, wide, tall, look, placeAt) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(...placeAt(column / columns, row / rows));
      uvs.push((column / columns) * wide, (1 - row / rows) * tall);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, corner - 1, corner, above - 1, corner, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  pile.add(geometry, look, true);
}

// A flat piece of ground cover (stone, plate) with corners round [x, z], lying at
// `top`, `thick` deep.
export function addFlat(pile, corners, top, thick, look) {
  const places = corners.map(function lift([x, z]) {
    return [x, top, z];
  });
  let area = 0;
  for (let index = 0; index < corners.length; index += 1) {
    const next = corners[(index + 1) % corners.length];
    area += corners[index][0] * next[1] - next[0] * corners[index][1];
  }
  if (area > 0) {
    places.reverse();
  }
  pile.slab(places, thick, look);
}

/* ------------------------------------------------------------------ */
/* Cards                                                                */
/* ------------------------------------------------------------------ */

// Collects flat pieces cut out of the picture of plants: ivy on walls, nets, signs.
// They all become one mesh in the plants' material, which wants instances, so it is
// one instance of itself.
export function makeCards(THREE) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colours = [];
  const gives = [];
  const indices = [];

  // Adds one piece: four [x, y, z] corners from its lower left, anticlockwise.
  // `cut` is a cell of the picture, `colour` its light, `facing` the way it looks.
  function addCard(corners, cut, colour, facing, give = 0) {
    const first = positions.length / 3;
    const places = [[cut[0], cut[1]], [cut[2], cut[1]], [cut[2], cut[3]], [cut[0], cut[3]]];
    for (let corner = 0; corner < 4; corner += 1) {
      positions.push(...corners[corner]);
      normals.push(...facing);
      uvs.push(...places[corner]);
      colours.push(...colour);
      gives.push(give);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  return {
    addCard,
    // Grows ivy over an upright wall from [x, z] to [x, z] (it looks to the right of
    // that way). isLeafy(along, height) says where. `size` is how large a piece is.
    addIvy(random, { from, to, bottom, top, size, isLeafy, tone }) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const wayX = (to[0] - from[0]) / long;
      const wayZ = (to[1] - from[1]) / long;
      const outX = -wayZ;
      const outZ = wayX;
      const columns = Math.max(1, Math.round(long / (size * 0.72)));
      const rows = Math.max(1, Math.round((top - bottom) / (size * 0.72)));
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const along = ((column + 0.5 + (random() - 0.5) * 0.5) / columns) * long;
          const height = bottom + ((row + 0.5 + (random() - 0.5) * 0.5) / rows) * (top - bottom);
          if (isLeafy(along, height)) {
            const half = size * (0.56 + random() * 0.18);
            const roll = random() * 6.283;
            const out = 0.05 + random() * 0.13;
            const bend = (random() - 0.5) * 0.2;
            const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function turn([across, up], index) {
              const side = (across * Math.cos(roll) - up * Math.sin(roll)) * half;
              const rise = (across * Math.sin(roll) + up * Math.cos(roll)) * half;
              let off = out + bend * up * 0.4;
              if (index % 2 === 0) {
                off += 0.05;
              }
              off = Math.max(0.03, off);
              return [from[0] + wayX * (along + side) + outX * off, Math.max(bottom - 0.2, height + rise), from[1] + wayZ * (along + side) + outZ * off];
            });
            const light = 0.4 + random() * 0.4;
            addCard(corners, CELL.ivy, [tone[0] * light, tone[1] * light, tone[2] * light], [outX * 0.86, 0.5, outZ * 0.86]);
          }
        }
      }
    },
    // Lets vines hang from an edge: strings of leaves, thinner toward their ends, from
    // [x, y, z] to [x, y, z]. `out` is the way they look, `long` the longest of them.
    addFringe(random, { from, to, out, step, long, tone }) {
      const reach = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const count = Math.max(1, Math.round(reach / step));
      const way = [(to[0] - from[0]) / reach, (to[2] - from[2]) / reach];
      for (let string = 0; string < count; string += 1) {
        const share = (string + 0.2 + random() * 0.6) / count;
        const x = from[0] + (to[0] - from[0]) * share;
        const z = from[2] + (to[2] - from[2]) * share;
        const tall = long * (0.16 + 0.84 * random() * random());
        const light = 0.45 + random() * 0.5;
        const colour = [tone[0] * light, tone[1] * light, tone[2] * light];
        let height = from[1] + (to[1] - from[1]) * share + 0.1;
        const foot = height - tall;
        while (height > foot) {
          const size = step * 0.55 * (0.5 + 0.6 * (height - foot) / tall);
          const aside = (random() - 0.5) * 0.12;
          const off = 0.03 + random() * 0.1;
          const corners = [[-1, 1.7], [1, 1.7], [1, 0], [-1, 0]].map(function hang([across, down]) {
            return [x + way[0] * (across * size + aside) + out[0] * off, height - down * size, z + way[1] * (across * size + aside) + out[1] * off];
          });
          addCard(corners, CELL.ivy, colour, [out[0] * 0.8, 0.6, out[1] * 0.8]);
          height -= size * 1.45;
        }
      }
    },
    // A net between places: placeAt(across, down) as for addSheet, its picture laid
    // `repeats` times each way.
    addNet(columns, rows, cut, colour, placeAt) {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const corners = [[column, row + 1], [column + 1, row + 1], [column + 1, row], [column, row]].map(function place([across, down]) {
            return placeAt(across / columns, down / rows);
          });
          addCard(corners, cut, colour, [0, 1, 0]);
        }
      }
    },
    // The finished mesh.
    build(material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.setAttribute("give", new THREE.BufferAttribute(new Float32Array(gives), 1));
      geometry.setIndex(indices);
      geometry.computeBoundingSphere();
      const mesh = new THREE.InstancedMesh(geometry, material, 1);
      mesh.setMatrixAt(0, new THREE.Matrix4());
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = "around-cards";
      return mesh;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Furniture                                                            */
/* ------------------------------------------------------------------ */

const CRATE_COLOURS = [[0.2, 0.26, 0.27], [0.15, 0.19, 0.24], [0.3, 0.33, 0.27], [0.12, 0.17, 0.32]];

// A field crate with a lid, corner irons, latches and handles.
export function addCrate(made, level, x, y, z, turn, long, tall, deep, kind) {
  const colour = CRATE_COLOURS[kind % CRATE_COLOURS.length];
  const body = lookOf(STEEL, 1.6, colour);
  const lighter = lookOf(STEEL, 1.6, [colour[0] * 1.7, colour[1] * 1.7, colour[2] * 1.7]);
  made.moveTo(x, y, z, turn);
  made.setFootShade(0.2);
  made.box(long, tall * 0.7, deep, 0, 0, 0, body);
  made.box(long * 1.03, tall * 0.26, deep * 1.05, 0, tall * 0.74, 0, body);
  if (level === 0) {
    return;
  }
  made.box(long * 0.96, tall * 0.05, deep * 0.96, 0, tall * 0.695, 0, BLACK);
  for (const side of [-1, 1]) {
    made.box(long * 0.09, tall * 0.98, deep * 1.09, side * long * 0.4, 0.012, 0, lighter);
    made.box(0.04, tall * 0.12, deep * 0.4, side * long * 0.54, tall * 0.42, 0, BLACK);
    if (level > 1) {
      for (const out of [-1, 1]) {
        made.box(0.09, 0.13, 0.03, side * long * 0.2, tall * 0.64, out * deep * 0.545, lookOf(STEEL, 1, [0.8, 0.78, 0.7]));
      }
    }
  }
}

// A drum or a gas bottle standing at a place.
export function addDrum(made, level, x, y, z, radius, tall, look) {
  made.moveTo(x, y, z);
  made.setFootShade(0.25);
  made.round(radius, radius, tall, 8 + level * 3, 0, 0, 0, look);
  if (level > 0) {
    for (const share of [0.02, 0.35, 0.67, 0.94]) {
      made.round(radius * 1.06, radius * 1.06, tall * 0.045, 8 + level * 3, 0, tall * share, 0, look);
    }
  }
}

// A steel table on thin legs with something on it.
export function addTable(made, level, x, y, z, turn, long, deep, top) {
  made.moveTo(x, y, z, turn);
  made.setFootShade(0.1);
  made.box(long, 0.07, deep, 0, top, 0, lookOf(STEEL, 1.6, [0.44, 0.46, 0.46]));
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      made.box(0.08, top, 0.08, sideX * (long / 2 - 0.1), 0, sideZ * (deep / 2 - 0.08), DARK_IRON);
    }
    if (level > 0) {
      made.beam([sideX * (long / 2 - 0.1), top * 0.3, -deep / 2 + 0.1], [sideX * (long / 2 - 0.1), top * 0.3, deep / 2 - 0.1], 0.05, DARK_IRON);
    }
  }
}

// An orange folding chair, looking along its own +z.
export function addChair(made, x, y, z, turn) {
  const cloth = lookOf(CLOTH, 1.6, [1.35, 0.66, 0.2]);
  made.moveTo(x, y, z, turn);
  made.setFootShade(0);
  made.slab([[-0.27, 0.46, 0.27], [0.27, 0.46, 0.27], [0.27, 0.4, -0.24], [-0.27, 0.4, -0.24]], 0.045, cloth);
  made.slab([[-0.27, 0.44, -0.23], [0.27, 0.44, -0.23], [0.27, 1, -0.44], [-0.27, 1, -0.44]], 0.045, cloth);
  for (const side of [-0.3, 0.3]) {
    made.beam([side, 0, 0.26], [side, 1.02, -0.46], 0.082, lookOf(STEEL, 1, [0.6, 0.6, 0.6]), 0.03);
    made.beam([side, 0, -0.3], [side, 0.5, 0.3], 0.082, lookOf(STEEL, 1, [0.6, 0.6, 0.6]), 0.03);
  }
}

// A lamp on a pole.
export function addPoleLamp(made, x, y, z, tall, colour) {
  made.moveTo(x, y, z);
  made.setFootShade(0.1);
  made.box(0.5, 0.08, 0.5, 0, 0, 0, DARK_IRON);
  made.box(0.09, tall, 0.09, 0, 0.05, 0, GREY);
  made.box(0.42, 0.2, 0.16, 0, tall, 0, BLACK);
  made.box(0.36, 0.14, 0.1, 0, tall + 0.03, 0.05, glowOf(colour));
}

// The dark six-sided plates that are laid out as a floor: long ones whose edges fit
// into each other, pale teal along the rim, with a stud in the middle. `spots` are
// [column, row] places; heightAt(x, z) is the ground.
export function addHexPlates(made, level, { x, z, turn, size, spots, heightAt, lift = 0.1 }) {
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  spots.forEach(function addPlate([column, row], number) {
    const middleX = column * size * 1.62;
    let middleZ = row * size * 1.22;
    if (Math.abs(column % 2) === 1) {
      middleZ += size * 0.61;
    }
    // The outline: a six-sided plate, stretched, with one corner cut.
    const outline = [[-0.98, 0], [-0.62, 0.6], [0.62, 0.6], [0.98, 0], [0.62, -0.6], [-0.62, -0.6]];
    function placed(share) {
      return outline.map(function place([across, back]) {
        const alongX = middleX + across * size * share;
        const alongZ = middleZ + back * size * share;
        return [x + alongX * cosine + alongZ * sine, z - alongX * sine + alongZ * cosine];
      });
    }
    const spotX = x + middleX * cosine + middleZ * sine;
    const spotZ = z - middleX * sine + middleZ * cosine;
    const top = heightAt(spotX, spotZ) + lift + (number % 3) * 0.008;
    addFlat(made, placed(0.985), top - 0.02, 0.24, TEAL_EDGE);
    addFlat(made, placed(0.93), top + 0.012, 0.1, PLATE);
    if (level > 0) {
      made.round(0.07, 0.08, 0.03, 6, spotX, top + 0.012, spotZ, WHITE);
    }
  });
}

// A closed body through cross sections: `sections` is a list of rings of the same
// number of [x, y, z] corners. A ring runs counter-clockwise when one looks back at
// it from where the body goes. Its faces are flat; both ends are closed.
export function addBody(THREE, pile, sections, lookAt) {
  const around = sections[0].length;
  for (let side = 0; side < around; side += 1) {
    const next = (side + 1) % around;
    const positions = [];
    const uvs = [];
    let passed = 0;
    for (let section = 1; section < sections.length; section += 1) {
      const from = sections[section - 1];
      const to = sections[section];
      const long = Math.hypot(to[side][0] - from[side][0], to[side][1] - from[side][1], to[side][2] - from[side][2]);
      const wideFrom = Math.hypot(from[next][0] - from[side][0], from[next][1] - from[side][1], from[next][2] - from[side][2]);
      const wideTo = Math.hypot(to[next][0] - to[side][0], to[next][1] - to[side][1], to[next][2] - to[side][2]);
      positions.push(...from[side], ...from[next], ...to[next], ...from[side], ...to[next], ...to[side]);
      uvs.push(0, passed, wideFrom, passed, wideTo, passed + long, 0, passed, wideTo, passed + long, 0, passed + long);
      passed += long;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.computeVertexNormals();
    pile.add(geometry, lookAt(side), true);
  }
  for (const [ring, isFirst] of [[sections[0], true], [sections[sections.length - 1], false]]) {
    const corners = ring.slice();
    if (isFirst) {
      corners.reverse();
    }
    pile.slab(corners, 0.02, lookAt(-1));
  }
}

// An orange riding machine: a long nose between two swept arms, a seat, a dark
// engine. It rests on a stand and looks along its own +z. `light` dims its paint.
export function addWalker(THREE, made, level, x, y, z, turn, light) {
  const orange = lookOf(RUST, 2, [1.7 * light, 0.66 * light, 0.26 * light]);
  const dark = lookOf(STEEL, 1.6, [0.16, 0.17, 0.19]);
  const pale = lookOf(STEEL, 1.6, [0.86 * light, 0.86 * light, 0.82 * light]);
  made.moveTo(x, y, z, turn);
  made.setFootShade(0.1);
  const body = [[-1.3, 0.26, 0.6, 1.02], [-0.5, 0.36, 0.5, 1.1], [0.5, 0.34, 0.5, 1.05], [1.4, 0.2, 0.56, 0.9], [2, 0.06, 0.62, 0.72]];
  addBody(THREE, made, body.map(function ringOf([along, half, foot, top]) {
    return [[half, foot, along], [half * 1.1, (foot + top) / 2, along], [half * 0.5, top, along], [-half * 0.5, top, along], [-half * 1.1, (foot + top) / 2, along], [-half, foot, along]];
  }), function paint(side) {
    if (side === 5) {
      return dark;
    }
    return orange;
  });
  made.box(0.5, 0.14, 0.9, 0, 1.06, -0.55, dark);
  made.box(0.44, 0.5, 0.9, 0, 0.3, 0.1, dark);
  for (const side of [-1, 1]) {
    made.beam([side * 0.3, 0.74, 0.7], [side * 1.05, 0.62, 0.9], 0.16, dark);
    const arm = [[side * 0.86, 0.72, -0.5], [side * 1.22, 0.62, -0.3], [side * 1.16, 0.6, 1.9], [side * 0.98, 0.66, 2.1]];
    if (side > 0) {
      arm.reverse();
    }
    made.slab(arm, 0.2, orange);
    made.beam([side * 0.95, 0.5, -0.6], [side * 1, 0.5, 1.4], 0.12, pale);
    made.beam([side * 0.2, 1.05, 0.5], [side * 0.62, 1.2, 0.3], 0.085, dark);
  }
  if (level > 0) {
    made.round(0.22, 0.26, 0.3, 10, 0, 0.74, -1.35, pale);
  }
  made.box(0.6, 0.3, 1.1, 0, 0, 0, dark);
}
