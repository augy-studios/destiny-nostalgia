// Explore: what the new parts of Macrocosm are built with. The stone is the
// scene's own: pieces are collected by surface and joined into one mesh each.
// Added to that are lamps that shine, light that falls down a wall, and more of
// the Traveler's growths.
import { addPetal, addStalk, createStore } from "../../play/macrocosm-scene-growths.js";
import { createJoiner, place } from "../../play/macrocosm-scene-shapes.js";
import { addHazeTo } from "../../play/macrocosm-scene-room.js";
import { GROUND } from "./macrocosm-ground.js";
import { MACROCOSM_HAZE } from "./macrocosm-haze.js";

const DETAILS = { high: 1.2, medium: 0.9, low: 0.42 };
const GROWTH_PARTS = { high: [56, 18], medium: [38, 13], low: [13, 6] };

// How finely the light on a wall fades.
const FALL_ROWS = 5;
const FALL_COLUMNS = 6;

const LIGHT_VERTEX = `
  attribute vec4 color;
  varying vec4 tint;
  varying vec3 seenAt;
  void main() {
    tint = color;
    vec4 seen = viewMatrix * vec4(position, 1.0);
    seenAt = seen.xyz;
    gl_Position = projectionMatrix * seen;
  }`;
const LIGHT_FRAGMENT = `
  varying vec4 tint;
  varying vec3 seenAt;
  ${MACROCOSM_HAZE}
  void main() {
    gl_FragColor = vec4(addHaze(tint.rgb, seenAt, 0.62), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// Light on a wall is only added to what is there, and the haze takes it away.
const FALL_FRAGMENT = `
  varying vec4 tint;
  varying vec3 seenAt;
  ${MACROCOSM_HAZE}
  void main() {
    vec3 way = seenAt * mat3(viewMatrix);
    if (isOpenedAt(cameraPosition + way)) {
      discard;
    }
    float left = exp(-pow(length(seenAt) * hazeAmount * uAir * 0.0135, 2.0));
    gl_FragColor = vec4(tint.rgb * tint.a * left, 1.0);
    #include <colorspace_fragment>
  }`;

// The scene's materials, and the surface of the floors, which only this hall has: its looks
// are in macrocosm-ground.js.
export function collectMaterials({ THREE, tools }) {
  const { materials, textures, uniforms } = tools;
  const ground = new THREE.MeshStandardMaterial({ map: textures.slab, vertexColors: true, roughness: 0.5, metalness: 0.1 });
  return { ...materials, ground: addHazeTo(ground, uniforms, null, "ground") };
}

// The corners [x, 0, z, ...] of the triangles that fill an outline, seen from above. It takes
// the front face of a thin plate, because the copy of Three.js here has no flat shapes.
function levelCorners(THREE, outline, holes) {
  const draw = (points) => {
    const shape = new THREE.Shape();
    points.forEach(([x, z], index) => {
      if (index === 0) {
        shape.moveTo(x, -z);
      } else {
        shape.lineTo(x, -z);
      }
    });
    shape.closePath();
    return shape;
  };
  const shape = draw(outline);
  shape.holes = holes.map(draw);
  const plate = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  const spots = plate.getAttribute("position");
  const normals = plate.getAttribute("normal");
  const corners = [];
  for (let index = 0; index < spots.count; index += 1) {
    if (normals.getZ(index) > 0.5) {
      corners.push(spots.getX(index), 0, -spots.getY(index));
    }
  }
  plate.dispose();
  return corners;
}

// Makes the kit that a group of parts is built with. `materials` come from collectMaterials().
export function createKit({ THREE, tools, quality }, materials) {
  const joiner = createJoiner(THREE, DETAILS[quality]);
  const used = new Set();
  const lights = { positions: [], colours: [] };
  const falls = { positions: [], colours: [] };
  const store = createStore();
  const [parts, across] = GROWTH_PARTS[quality];

  // Adds any model to one of the scene's surfaces.
  function add(surface, geometry, options) {
    used.add(surface);
    joiner.add(surface, geometry, options);
  }

  // Four corners of a flat piece of light, each with a colour of four numbers.
  function addCorners(list, corners, colours) {
    for (const index of [0, 1, 2, 0, 2, 3]) {
      list.positions.push(...corners[index]);
      list.colours.push(...colours[index]);
    }
  }

  // One mesh with all pieces of light, or with isAdded all light that lies on other things.
  function makeLightMesh(list, isAdded) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(list.positions), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(list.colours), 4));
    let fragmentShader = LIGHT_FRAGMENT;
    if (isAdded) {
      fragmentShader = FALL_FRAGMENT;
    }
    const material = new THREE.ShaderMaterial({ uniforms: tools.uniforms, vertexShader: LIGHT_VERTEX, fragmentShader, side: THREE.DoubleSide });
    if (isAdded) {
      material.transparent = true;
      material.depthWrite = false;
      material.blending = THREE.AdditiveBlending;
    }
    const mesh = new THREE.Mesh(geometry, material);
    if (isAdded) {
      mesh.renderOrder = 2;
    }
    return mesh;
  }

  // Adds a flat piece from its corners [x, y, z] in order, turned so that it looks along
  // `facing`. Options: colour, scale; or for the floors `kind`; `spots` are its own places on
  // the picture, one for each corner.
  function quad(surface, corners, facing, { colour = "#ffffff", scale = 4, kind = GROUND.plain, spots = null } = {}) {
    const [first, second, , fourth] = corners.map((corner) => { return new THREE.Vector3(...corner); });
    let normal = second.clone().sub(first).cross(fourth.clone().sub(first));
    if (normal.lengthSq() < 0.000001) {
      const third = new THREE.Vector3(...corners[2]);
      normal = third.clone().sub(second).cross(fourth.clone().sub(second));
    }
    normal.normalize();
    let order = [0, 1, 2, 0, 2, 3];
    if (normal.dot(new THREE.Vector3(...facing)) < 0) {
      normal.negate();
      order = [0, 2, 1, 0, 3, 2];
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(order.flatMap((index) => { return corners[index]; })), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(order.flatMap(() => { return [normal.x, normal.y, normal.z]; })), 3));
    let uv = "box";
    if (spots !== null) {
      uv = "own";
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(order.flatMap((index) => { return spots[index]; })), 2));
    }
    add(surface, geometry, { colour, scale, uv, metal: kind });
  }

  const kit = {
    THREE,
    quad,
    quality,
    detail: DETAILS[quality],
    isLow: quality === "low",
    add,
    steps: joiner.steps,
    // A block from corner to corner: x, y and z each as [from, to].
    block(surface, [fromX, toX], [fromY, toY], [fromZ, toZ], colour, scale = 5) {
      const geometry = new THREE.BoxGeometry(Math.abs(toX - fromX), Math.abs(toY - fromY), Math.abs(toZ - fromZ));
      add(surface, geometry, { matrix: place(THREE, [(fromX + toX) / 2, (fromY + toY) / 2, (fromZ + toZ) / 2]), colour, scale });
    },
    // A block of a size round a middle, turned (radians round x, y and z).
    turned(surface, at, size, turn, colour, scale = 4) {
      add(surface, new THREE.BoxGeometry(...size), { matrix: place(THREE, at, turn), colour, scale });
    },
    // A block whose top and bottom differ: each is [x from, x to, z from, z to], and its height.
    wedge(surface, [top, topY], [bottom, bottomY], colour, scale = 5) {
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const positions = geometry.getAttribute("position");
      for (let index = 0; index < positions.count; index += 1) {
        let [side, y] = [bottom, bottomY];
        if (positions.getY(index) > 0) {
          [side, y] = [top, topY];
        }
        positions.setXYZ(index, side[Number(positions.getX(index) > 0)], y, side[2 + Number(positions.getZ(index) > 0)]);
      }
      geometry.computeVertexNormals();
      add(surface, geometry, { colour, scale });
    },
    // A level floor of one of the looks in macrocosm-ground.js inside an outline [[x, z], ...].
    // `holes` are outlines that stay open; with isUnder it looks down instead of up. With
    // another `surface` than "ground" it is plain stone of that kind.
    floor(kind, outline, y, { holes = [], isUnder = false, surface = "ground", colour = "#ffffff", scale = 5 } = {}) {
      const positions = levelCorners(THREE, outline, holes);
      const normals = [];
      let name = surface;
      let up = 1;
      if (isUnder) {
        name = "slab";
        up = -1;
        // Each triangle the other way round.
        for (let index = 0; index < positions.length; index += 9) {
          const last = positions.slice(index + 6, index + 9);
          positions.splice(index + 6, 3, ...positions.slice(index + 3, index + 6));
          positions.splice(index + 3, 3, ...last);
        }
      }
      for (let index = 0; index < positions.length; index += 3) {
        normals.push(0, up, 0);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      add(name, geometry, { matrix: new THREE.Matrix4().makeTranslation(0, y, 0), colour, scale, metal: kind });
    },
    // An upright face along a line of points [x, z], from one height down to another. It
    // looks away from the middle of the hall.
    skirt(line, top, bottom, colour, scale = 5) {
      for (let index = 0; index < line.length - 1; index += 1) {
        const [[x, z], [nextX, nextZ]] = [line[index], line[index + 1]];
        // Straight across the line, on the side that is further out.
        let facing = [nextZ - z, 0, x - nextX];
        if (facing[0] * Math.sign(x + nextX) + facing[2] * 0.001 < 0) {
          facing = [z - nextZ, 0, nextX - x];
        }
        quad("slab", [[x, top, z], [nextX, top, nextZ], [nextX, bottom, nextZ], [x, bottom, z]], facing, { colour, scale });
      }
    },
    // A flat strip along a line of points: between `from` and `to` metres to its outer side.
    ribbon(surface, line, from, to, y, colour, scale = 3) {
      const across = line.map((point, index) => {
        const before = line[Math.max(0, index - 1)];
        const after = line[Math.min(line.length - 1, index + 1)];
        const long = Math.hypot(after[0] - before[0], after[1] - before[1]);
        return [(after[1] - before[1]) / long, (before[0] - after[0]) / long];
      });
      // One side of the line is the outer one all the way along.
      const lean = across.reduce((sum, [acrossX], index) => { return sum + acrossX * Math.sign(line[index][0]); }, 0);
      let way = 1;
      if (lean < 0) {
        way = -1;
      }
      const outward = line.map(([x, z], index) => { return [x, z, across[index][0] * way, across[index][1] * way]; });
      const at = ([x, z, acrossX, acrossZ], far) => { return [x + acrossX * far, y, z + acrossZ * far]; };
      for (let index = 0; index < line.length - 1; index += 1) {
        const [here, next] = [outward[index], outward[index + 1]];
        quad(surface, [at(here, from), at(next, from), at(next, to), at(here, to)], [0, 1, 0], { colour, scale });
      }
    },
    // A flat outline [[x, y], ...] made `deep` thick, then set down with a matrix.
    slice(surface, outline, deep, at, turn, colour, scale = 5) {
      const shape = new THREE.Shape();
      shape.moveTo(...outline[0]);
      for (const point of outline.slice(1)) {
        shape.lineTo(...point);
      }
      shape.closePath();
      add(surface, new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }), { matrix: place(THREE, at, turn), colour, scale });
    },
    // A lit surface between four corners, all of one colour.
    light(corners, colour) {
      const whole = [...colour, 1];
      addCorners(lights, corners, [whole, whole, whole, whole]);
    },
    // Light that lies on a wall: brightest at the first two corners, gone at the last
    // two and at both sides.
    fall([first, second, third, fourth], colour, strength) {
      const mixed = (from, to, share) => {
        return from.map((value, axis) => { return value + (to[axis] - value) * share; });
      };
      const at = (across, down) => {
        const side = Math.sin(Math.PI * across);
        return { spot: mixed(mixed(first, second, across), mixed(fourth, third, across), down), colour: [...colour, strength * Math.sqrt(side) * Math.pow(1 - down, 2.2)] };
      };
      for (let row = 0; row < FALL_ROWS; row += 1) {
        for (let column = 0; column < FALL_COLUMNS; column += 1) {
          const [left, right, top, bottom] = [column / FALL_COLUMNS, (column + 1) / FALL_COLUMNS, Math.pow(row / FALL_ROWS, 1.4), Math.pow((row + 1) / FALL_ROWS, 1.4)];
          const corners = [at(left, top), at(right, top), at(right, bottom), at(left, bottom)];
          addCorners(falls, corners.map(({ spot }) => { return spot; }), corners.map((corner) => { return corner.colour; }));
        }
      }
    },
    // A lit surface that changes from one colour at the first two corners to another.
    glow(corners, [first, last]) {
      addCorners(lights, corners, [[...first, 1], [...first, 1], [...last, 1], [...last, 1]]);
    },
    // One of the Traveler's growths; the options are those of addPetal().
    petal(options, share = 1) {
      addPetal(THREE, store, { ...options, parts: Math.max(6, Math.round(parts * share)), across: Math.max(4, Math.round(across * Math.min(1, share + 0.2))) });
    },
    // A stalk of grass; see addStalk().
    stalk(at, options) {
      addStalk(store, at, options);
    },
    // Joins what was added since the last time into `group`.
    finish(group, { isShaded = true } = {}) {
      for (const surface of used) {
        const mesh = new THREE.Mesh(joiner.build(surface), materials[surface]);
        mesh.receiveShadow = isShaded && surface !== "far" && surface !== "gate";
        mesh.castShadow = mesh.receiveShadow;
        group.add(mesh);
      }
      if (lights.positions.length > 0) {
        group.add(makeLightMesh(lights, false));
      }
      if (falls.positions.length > 0) {
        group.add(makeLightMesh(falls, true));
      }
      if (store.positions.length > 0) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(store.positions), 3));
        geometry.setAttribute("look", new THREE.BufferAttribute(new Float32Array(store.looks), 3));
        geometry.setIndex(store.faces);
        geometry.computeVertexNormals();
        group.add(new THREE.Mesh(geometry, materials.growth));
      }
    },
  };
  return kit;
}
