// Explore: the builder behind the Mothyards (see mothyards-around.js). Every
// solid thing of the place is put down through a "yard": boxes, beams, lofted
// hulls, stacked stones. It sorts them by the quarter of the land they stand in
// and joins each quarter into one mesh of the one material.
//
// A `look` says what a piece is made of: { kind (KIND in mothyards-around-look.js),
// a, b, c (0 to 1, their meaning depends on the kind), tint ([red, green, blue],
// 1 is the picture as it is, up to 1.5) }.

// Colours are kept as bytes, so a tint of this much is the brightest there is.
export const TINT_MOST = 1.5;
// From this far out (metres) things belong to the far quarters.
const NEAR_REACH = 250;

// Makes a yard. Its pieces are placed in a frame that within() sets. `nameOf(x, z)`,
// if given, names the piece of land a place belongs to instead of its quarter; names
// that begin with "near" throw shadows.
export function makeYard(THREE, nameOf = null) {
  const bins = new Map();
  let frame = new THREE.Matrix4();
  let bin = null;
  let isPinned = false;
  const point = new THREE.Vector3();
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();
  const third = new THREE.Vector3();
  const facing = new THREE.Vector3();
  let shade = 1;

  // The bin for things at a place: a quarter of the near land or of the far.
  function pick(name) {
    if (!bins.has(name)) {
      bins.set(name, { positions: [], normals: [], colours: [], places: [], marks: [], indices: [] });
    }
    return bins.get(name);
  }

  // The quarter a place is in, by name.
  function quarterOf(pointX, pointZ) {
    if (nameOf !== null) {
      return nameOf(pointX, pointZ);
    }
    let range = "near";
    if (Math.hypot(pointX, pointZ - 30) > NEAR_REACH) {
      range = "far";
    }
    let way = "front";
    if (Math.abs(pointX) > Math.abs(pointZ - 20)) {
      way = "left";
      if (pointX > 0) {
        way = "right";
      }
    } else if (pointZ > 20) {
      way = "back";
    }
    return range + "-" + way;
  }

  // Puts one corner into the open bin. The place is in the frame's own metres.
  function corner(place, normal, across, along, look) {
    point.set(place[0], place[1], place[2]).applyMatrix4(frame);
    if (bin === null) {
      bin = pick(quarterOf(point.x, point.z));
    }
    const index = bin.positions.length / 3;
    bin.positions.push(point.x, point.y, point.z);
    facing.set(normal[0], normal[1], normal[2]).transformDirection(frame);
    bin.normals.push(Math.round(facing.x * 127), Math.round(facing.y * 127), Math.round(facing.z * 127), 0);
    let tint = look.tint;
    if (tint === undefined) {
      tint = [1, 1, 1];
    }
    for (let channel = 0; channel < 3; channel += 1) {
      bin.colours.push(Math.round(Math.min(1, Math.max(0, tint[channel] * shade / TINT_MOST)) * 255));
    }
    bin.colours.push(255);
    bin.places.push(across, along);
    bin.marks.push(look.kind, byteOf(look.a), byteOf(look.b), byteOf(look.c));
    return index;
  }

  // Lets the next piece choose its own quarter, unless one was asked for.
  function open() {
    if (!isPinned) {
      bin = null;
    }
  }

  // The way three corners face.
  function normalOf(one, two, three) {
    first.set(one[0], one[1], one[2]);
    second.set(two[0], two[1], two[2]).sub(first);
    third.set(three[0], three[1], three[2]).sub(first);
    second.cross(third);
    if (second.lengthSq() < 1e-12) {
      return [0, 1, 0];
    }
    second.normalize();
    return [second.x, second.y, second.z];
  }

  const yard = {
    quarterOf,
    // Runs `draw` with everything placed at (x, y, z), turned about y, then
    // tilted, inside the frame that is already set. `size` makes it all bigger;
    // [1, 1, -1] turns it into its mirror image.
    within(place, turns, draw, size = 1) {
      const kept = frame;
      const euler = new THREE.Euler(turns[1], turns[0], turns[2], "YXZ");
      const own = new THREE.Matrix4().makeRotationFromEuler(euler);
      let sizes = size;
      if (!Array.isArray(size)) {
        sizes = [size, size, size];
      }
      own.scale(new THREE.Vector3(sizes[0], sizes[1], sizes[2]));
      own.setPosition(place[0], place[1], place[2]);
      frame = kept.clone().multiply(own);
      const wasPinned = isPinned;
      if (!isPinned) {
        // A whole thing goes into one quarter: the one its foot stands in.
        point.set(0, 0, 0).applyMatrix4(frame);
        bin = pick(quarterOf(point.x, point.z));
        isPinned = true;
      }
      draw();
      isPinned = wasPinned;
      frame = kept;
      open();
    },
    // Where a place of the frame is in the world.
    worldOf(place) {
      point.set(place[0], place[1], place[2]).applyMatrix4(frame);
      return [point.x, point.y, point.z];
    },
    // Darkens (or lights) everything until it is set again.
    setShade(share) {
      shade = share;
    },
    // One flat face of three or four corners; `places` are metres on it, or it
    // is measured from the first corner.
    face(corners, look, places = null) {
      open();
      const normal = normalOf(corners[0], corners[1], corners[2]);
      const along = new THREE.Vector3(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]).normalize();
      const up = new THREE.Vector3(normal[0], normal[1], normal[2]).cross(along);
      const numbers = [];
      corners.forEach(function put(place, index) {
        if (places !== null) {
          numbers.push(corner(place, normal, places[index][0], places[index][1], look));
          return;
        }
        const from = new THREE.Vector3(place[0] - corners[0][0], place[1] - corners[0][1], place[2] - corners[0][2]);
        numbers.push(corner(place, normal, from.dot(along) + corners[0][0], from.dot(up) + corners[0][1] + corners[0][2], look));
      });
      for (let index = 1; index < numbers.length - 1; index += 1) {
        bin.indices.push(numbers[0], numbers[index], numbers[index + 1]);
      }
    },
    // A box with its foot's middle at (x, y, z). Its picture runs upright on the
    // sides.
    box(size, place, look, turn = 0, tiltX = 0, tiltZ = 0) {
      yard.within(place, [turn, tiltX, tiltZ], function build() {
        const wide = size[0] / 2;
        const high = size[1];
        const deep = size[2] / 2;
        const shift = place[0] * 0.7 + place[2] * 0.3;
        for (const side of [-1, 1]) {
          yard.face([[-wide, 0, side * deep], [wide, 0, side * deep], [wide, high, side * deep], [-wide, high, side * deep]], look, [[shift, 0], [shift + size[0], 0], [shift + size[0], high], [shift, high]]);
          yard.face([[side * wide, 0, -deep], [side * wide, 0, deep], [side * wide, high, deep], [side * wide, high, -deep]], look, [[shift, 0], [shift + size[2], 0], [shift + size[2], high], [shift, high]]);
          const level = (side + 1) / 2 * high;
          yard.face([[-wide, level, -deep], [wide, level, -deep], [wide, level, deep], [-wide, level, deep]], look, [[0, 0], [size[0], 0], [size[0], size[2]], [0, size[2]]]);
        }
      });
    },
    // A square beam from one place to another, open at its hidden ends.
    beam(from, to, thick, look, deep = thick) {
      const start = new THREE.Vector3(from[0], from[1], from[2]);
      const way = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const long = way.length();
      way.normalize();
      let side = new THREE.Vector3(0, 1, 0).cross(way);
      if (side.lengthSq() < 0.001) {
        side = new THREE.Vector3(1, 0, 0);
      }
      side.normalize();
      const up = way.clone().cross(side);
      const corners = [];
      for (const share of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const off = side.clone().multiplyScalar(share[0] * thick / 2).add(up.clone().multiplyScalar(share[1] * deep / 2));
        const near = start.clone().add(off);
        const far = near.clone().addScaledVector(way, long);
        corners.push([[near.x, near.y, near.z], [far.x, far.y, far.z]]);
      }
      for (let index = 0; index < 4; index += 1) {
        const next = (index + 1) % 4;
        const across = index * thick;
        yard.face([corners[index][0], corners[next][0], corners[next][1], corners[index][1]], look, [[across, 0], [across + thick, 0], [across + thick, long], [across, long]]);
      }
      if (thick < 0.17) {
        // The ends of rails and struts are too small to see.
        return;
      }
      yard.face([corners[0][0], corners[1][0], corners[2][0], corners[3][0]], look);
      yard.face([corners[0][1], corners[1][1], corners[2][1], corners[3][1]], look);
    },
    // A skin over rings of places, all with the same count. `options`: { isOpen
    // (the rings don't close), skips(ring, step) (true leaves a hole), looks(ring,
    // step) (another look for one cell), lookAt(ring) (the look of a ring's corners, so
    // that one ring runs softly into the next; the kind must stay), startCap, endCap, middle (metres round
    // where the picture's 0 lies, as a share of the way round), placeAt(place)
    // (gives the two numbers of the picture itself) }.
    loft(rings, look, options = {}) {
      open();
      const steps = rings[0].length;
      let cells = steps;
      if (options.isOpen === true) {
        cells = steps - 1;
      }
      let along = 0;
      const rows = [];
      for (let ring = 0; ring < rings.length; ring += 1) {
        if (ring > 0) {
          along += distance(rings[ring][0], rings[ring - 1][0]);
        }
        const lengths = [0];
        for (let step = 1; step <= cells; step += 1) {
          lengths.push(lengths[step - 1] + distance(rings[ring][step % steps], rings[ring][step - 1]));
        }
        let ringLook = look;
        if (options.lookAt !== undefined) {
          ringLook = options.lookAt(ring);
        }
        const row = [];
        for (let step = 0; step <= cells; step += 1) {
          const here = rings[ring][step % steps];
          let next = rings[ring][(step + 1) % steps];
          let last = rings[ring][(step + steps - 1) % steps];
          if (options.isOpen === true) {
            next = rings[ring][Math.min(steps - 1, step + 1)];
            last = rings[ring][Math.max(0, step - 1)];
          }
          const ahead = rings[Math.min(rings.length - 1, ring + 1)][step % steps];
          const back = rings[Math.max(0, ring - 1)][step % steps];
          first.set(next[0] - last[0], next[1] - last[1], next[2] - last[2]);
          second.set(ahead[0] - back[0], ahead[1] - back[1], ahead[2] - back[2]);
          first.cross(second);
          if (first.lengthSq() < 1e-10) {
            first.set(0, 1, 0);
          }
          first.normalize();
          const entry = { here, normal: [first.x, first.y, first.z], across: lengths[step] - lengths[cells] / 2, along, number: -1, look: ringLook };
          if (options.placeAt !== undefined) {
            [entry.across, entry.along] = options.placeAt(here);
          }
          row.push(entry);
        }
        rows.push(row);
      }
      function numberOf(entry) {
        if (entry.number < 0) {
          entry.number = corner(entry.here, entry.normal, entry.across, entry.along, entry.look);
        }
        return entry.number;
      }
      for (let ring = 0; ring < rows.length - 1; ring += 1) {
        for (let step = 0; step < cells; step += 1) {
          if (options.skips !== undefined && options.skips(ring, step)) {
            continue;
          }
          const one = rows[ring][step];
          const two = rows[ring][step + 1];
          const three = rows[ring + 1][step + 1];
          const four = rows[ring + 1][step];
          let numbers = null;
          if (options.looks !== undefined && options.looks(ring, step) !== null) {
            const own = options.looks(ring, step);
            numbers = [one, two, three, four].map(function again(entry) {
              return corner(entry.here, entry.normal, entry.across, entry.along, own);
            });
          } else {
            numbers = [one, two, three, four].map(numberOf);
          }
          bin.indices.push(numbers[0], numbers[1], numbers[2], numbers[0], numbers[2], numbers[3]);
        }
      }
      if (options.startCap === true) {
        yard.fan(rings[0], look);
      }
      if (options.endCap === true) {
        yard.fan(rings[rings.length - 1], look);
      }
    },
    // A flat lid over a ring of places.
    fan(ring, look) {
      open();
      const middle = [0, 0, 0];
      for (const place of ring) {
        for (let axis = 0; axis < 3; axis += 1) {
          middle[axis] += place[axis] / ring.length;
        }
      }
      const normal = normalOf(middle, ring[0], ring[Math.max(1, Math.floor(ring.length / 4))]);
      const flat = Math.abs(normal[1]) > 0.7;
      function put(place) {
        if (flat) {
          return corner(place, normal, place[0], place[2], look);
        }
        return corner(place, normal, place[0] + place[2], place[1], look);
      }
      const centre = put(middle);
      const numbers = ring.map(put);
      numbers.forEach(function wedge(number, index) {
        bin.indices.push(centre, number, numbers[(index + 1) % numbers.length]);
      });
    },
    // A round post, pipe or cone from one place to another.
    pipe(from, to, startRadius, endRadius, sides, look, options = {}) {
      const way = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
      let side = new THREE.Vector3(0, 1, 0).cross(way);
      if (side.lengthSq() < 0.001) {
        side = new THREE.Vector3(1, 0, 0);
      }
      side.normalize();
      const up = way.clone().cross(side);
      function ringAt(place, radius) {
        const ring = [];
        for (let step = 0; step < sides; step += 1) {
          const angle = (step / sides) * Math.PI * 2;
          const across = Math.cos(angle) * radius;
          const high = Math.sin(angle) * radius;
          ring.push([place[0] + side.x * across + up.x * high, place[1] + side.y * across + up.y * high, place[2] + side.z * across + up.z * high]);
        }
        return ring;
      }
      yard.loft([ringAt(from, startRadius), ringAt(to, endRadius)], look, options);
    },
    // An upright prism over an outline of [x, z] corners, from `bottom` to `top`.
    prism(outline, bottom, top, look, topLook = look) {
      let across = 0;
      outline.forEach(function side(place, index) {
        const next = outline[(index + 1) % outline.length];
        const long = Math.hypot(next[0] - place[0], next[1] - place[1]);
        yard.face([[place[0], bottom, place[1]], [next[0], bottom, next[1]], [next[0], top, next[1]], [place[0], top, place[1]]], look, [[across, bottom], [across + long, bottom], [across + long, top], [across, top]]);
        across += long;
      });
      yard.fan(outline.map(function lift(place) {
        return [place[0], top, place[1]];
      }), topLook);
    },
    // Puts a ready grid of the land into the quarters: `cornerAt(index)` gives
    // { place, normal, look } and `cells` is a list of [quarter, a, b, c, d].
    grid(cornerAt, cells) {
      const numbers = new Map();
      for (const cell of cells) {
        bin = pick(cell[0]);
        const found = [];
        for (let index = 1; index < 5; index += 1) {
          const key = cell[0] + cell[index];
          if (!numbers.has(key)) {
            const entry = cornerAt(cell[index]);
            numbers.set(key, corner(entry.place, entry.normal, entry.place[0], entry.place[2], entry.look));
          }
          found.push(numbers.get(key));
        }
        bin.indices.push(found[0], found[2], found[1], found[1], found[2], found[3]);
      }
      bin = null;
    },
    // How many triangles there are so far.
    count() {
      let corners = 0;
      for (const own of bins.values()) {
        corners += own.indices.length;
      }
      return corners / 3;
    },
    // Joins every quarter into a mesh of `material`. Returns the meshes.
    build(material) {
      const meshes = [];
      for (const [name, own] of bins) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(own.positions), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(own.normals), 4, true));
        geometry.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(own.colours), 4, true));
        geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(own.places), 2));
        geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(own.marks), 4));
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(own.indices), 1));
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = "around-" + name;
        mesh.receiveShadow = true;
        mesh.castShadow = name.startsWith("near");
        meshes.push(mesh);
      }
      bins.clear();
      return meshes;
    },
  };
  return yard;
}

// A share from 0 to 1 as a byte; nothing counts as 0.
function byteOf(share) {
  if (share === undefined) {
    return 0;
  }
  return Math.round(Math.min(1, Math.max(0, share)) * 255);
}

// How far apart two places are.
function distance(one, two) {
  return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
}
