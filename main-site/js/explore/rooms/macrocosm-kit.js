// Explore: what the new parts of Macrocosm are built with. The stone is the
// scene's own: pieces are collected by surface and joined into one mesh each.
// Added to that are lamps that shine, light that falls down a wall, and more of
// the Traveler's growths.
import { addPetal, createStore } from "../../play/macrocosm-scene-growths.js";
import { createJoiner, place } from "../../play/macrocosm-scene-shapes.js";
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

// The scene's materials by the names its own parts use.
export function findMaterials(scene, textures) {
  const found = {};
  scene.traverse((thing) => {
    const { material } = thing;
    if (material === undefined) {
      return;
    }
    if (material.isMeshLambertMaterial === true && material.map === textures.slab) {
      found.far = material;
    } else if (material.isMeshStandardMaterial === true && thing.isInstancedMesh !== true) {
      if (material.map === textures.gate) {
        found.gate = material;
      } else if (material.map === textures.inlay) {
        found.inlay = material;
      } else if (material.map === textures.slab && material.bumpMap === textures.slab) {
        found.slab = material;
      } else if (material.map === textures.slab && material.bumpMap === textures.noise) {
        found.moss = material;
      } else if (material.map === textures.grime && material.emissiveMap === textures.grime) {
        found.pale = material;
      }
    } else if (typeof material.fragmentShader === "string" && material.fragmentShader.includes("rainbow(")) {
      found.growth = material;
    }
  });
  return found;
}

export function createKit({ THREE, scene, tools, quality }) {
  const joiner = createJoiner(THREE, DETAILS[quality]);
  const materials = findMaterials(scene, tools.textures);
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

  const kit = {
    THREE,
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
    // Joins what was added since the last time into `group`.
    finish(group, { isShaded = true } = {}) {
      for (const surface of used) {
        const mesh = new THREE.Mesh(joiner.build(surface), materials[surface]);
        mesh.receiveShadow = isShaded && surface !== "far" && surface !== "gate";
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
