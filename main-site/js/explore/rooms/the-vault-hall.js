// Explore: the inside of the Hall of Two Souls. The game only ever looks at the
// machine, so the walls and doorways of its scene are simple. Here they are taken
// away and built anew after a video of the real place: the round wall and the
// ceiling (the-vault-walls.js), the side of the sun disc (the-vault-north.js), the
// shields (the-vault-shields.js) and the three tall bays that open off the hall
// (the-vault-rooms.js, the-vault-wood.js, the-vault-rocks.js). The machine, the
// floor, the disc and the plates stay the game's, in another light (the-vault-light.js).
// The game's own files stay as they are: only this one scene is changed, after it
// has been built.
import { makeSparks, SHAPE_DETAILS } from "../../play/the-vault-scene-machine.js";
import { seededRandom } from "../../play/the-vault-scene-paint.js";
import { around, createShaper } from "../../play/the-vault-scene-shapes.js";
import { ROOM, WALL_RADIUS } from "./the-vault-ground.js";
import { createLight } from "./the-vault-light.js";
import { buildNorth, DISC } from "./the-vault-north.js";
import { buildEntrance, buildPassages } from "./the-vault-rooms.js";
import { buildRocks } from "./the-vault-rocks.js";
import { buildShields } from "./the-vault-shields.js";
import { finishShape, KINDS, steps } from "./the-vault-tools.js";
import { buildWalls } from "./the-vault-walls.js";
import { buildWood } from "./the-vault-wood.js";

// How finely things are modelled, and how many leaves there are.
const FINE = { high: 1, medium: 0.72, low: 0.42 };
const SHARES = { high: 1, medium: 0.6, low: 0.34 };
// Fewer leaves are larger ones.
const LEAF_SIZES = { high: 1, medium: 1.16, low: 1.42 };

// Finds the parts of the game's scene by what they are made of.
function findParts(group) {
  const parts = { solids: [], cards: [], disc: null, floor: null, sparks: [], materials: new Set() };
  group.traverse((thing) => {
    if (thing.material === undefined) {
      return;
    }
    parts.materials.add(thing.material);
    if (thing.isInstancedMesh && thing.material.uniforms.uTiles !== undefined) {
      parts.cards.push(thing);
    } else if (thing.isMesh && thing.geometry.getAttribute("aKind") !== undefined && thing.geometry.getAttribute("aLimb") === undefined) {
      parts.solids.push(thing);
    } else if (thing.isMesh && thing.geometry.type === "CircleGeometry" && Math.abs(thing.position.y - DISC.before) < 0.01) {
      parts.disc = thing;
    } else if (thing.isMesh && thing.geometry.type === "CircleGeometry" && thing.geometry.parameters.radius > 30) {
      parts.floor = thing;
    } else if (thing.isMesh && thing.geometry.getAttribute("aPlace") !== undefined && thing.geometry.instanceCount < 40) {
      parts.sparks.push(thing);
    }
  });
  return parts;
}

// Takes a thing out of the picture but leaves it in the scene, where the game
// looks for it when the graphics come back.
function empty(THREE, thing) {
  thing.geometry.dispose();
  const nothing = new THREE.BufferGeometry();
  nothing.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
  thing.geometry = nothing;
  thing.visible = false;
}

// The game's floor reaches far beyond the wall, where nobody of the raid ever sees
// it. Out here it ends at the wall.
function trimFloor(floor) {
  const share = (WALL_RADIUS + 0.2) / floor.geometry.parameters.radius;
  const { position, uv } = floor.geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, position.getX(index) * share, position.getY(index), position.getZ(index) * share);
    uv.setXY(index, 0.5 + (uv.getX(index) - 0.5) * share, 0.5 + (uv.getY(index) - 0.5) * share);
  }
  // The game has drawn it once already: this takes the old numbers off the graphics card.
  floor.geometry.dispose();
}

// Leaf cards of our own with the material of the game's cards. Each spot is
// { at, size, turn, colour, tile }. A tuft of grass (tile 1) that is made larger
// keeps its foot where it was: its middle goes up.
function makeCards(THREE, spots, material, larger) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((spot) => { return [...spot.colour, spot.tile]; })), 4));
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler();
  spots.forEach((spot, index) => {
    const size = spot.size * larger;
    turned.setFromEuler(euler.set(...spot.turn, "YXZ"));
    const middle = new THREE.Vector3(...spot.at);
    if (spot.tile === 1) {
      middle.y += (size - spot.size) * 0.42;
    }
    matrix.compose(middle, turned, new THREE.Vector3(size, size, size));
    mesh.setMatrixAt(index, matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

// What fills the openings of the three bays while the camera is outside: a dark
// wall as round as the hall's own, so that it meets the floor all along. The one
// towards the camera opens with the other walls.
function makeBacking(THREE, surface) {
  const shaper = createShaper(THREE, 0.27);
  for (const degrees of [0, 120, -120]) {
    const turns = steps(degrees - 19, degrees + 19, 14);
    shaper.grid([-0.1, 5, ROOM.open + 0.4].map((height) => {
      return turns.map((turn) => { return around(turn, WALL_RADIUS + 0.12, height); });
    }), { colour: [0.02, 0.022, 0.018], kind: KINDS.earth });
  }
  const mesh = new THREE.Mesh(shaper.build(), surface);
  mesh.visible = false;
  return mesh;
}

// Rebuilds the hall. Returns { group (all of it), rooms (the bays that open off
// it), backing (what stands in for them), trimmings (small things), noise,
// leavesPicture, update(), dispose() }.
export async function createHall(THREE, { scene, renderer, quality, rest, dress }) {
  const group = new THREE.Group();
  group.name = "hall";
  for (const child of [...scene.children]) {
    group.add(child);
  }
  scene.add(group);
  const parts = findParts(group);
  const oldLeaves = parts.cards.find((mesh) => { return mesh.material.uniforms.uTiles.value === 2; });
  const oldGrowth = parts.cards.find((mesh) => { return mesh.material.uniforms.uTiles.value === 1; });
  const [leavesMaterial, growthMaterial] = [oldLeaves.material, oldGrowth.material];
  const light = createLight(THREE, parts.materials, quality);
  // The globe burns a little stronger than in the game, and the growth is blacker.
  leavesMaterial.uniforms.uKey.value *= 1.22;
  growthMaterial.uniforms.uShine.value = 0.05;
  const surface = parts.solids[0].material;
  // The shape with the walls starts with the frame of the sun disc, far to the
  // north; the one with everything that stands on the floor is the one with rocks.
  const walls = parts.solids.find((mesh) => { return mesh.geometry.getAttribute("position").getZ(0) < -27; });
  const things = parts.solids.find((mesh) => { return mesh.geometry.getAttribute("aKind").array.includes(2); });
  const kept = parts.solids.filter((mesh) => { return mesh !== walls && mesh !== things; });
  for (const thing of [walls, things]) {
    empty(THREE, thing);
  }
  for (const cards of [oldLeaves, oldGrowth]) {
    cards.removeFromParent();
    cards.geometry.dispose();
    cards.dispose();
  }
  // The lamps that hung before the old walls go with them.
  for (const sparks of parts.sparks) {
    const places = sparks.geometry.getAttribute("aPlace");
    for (let index = 0; index < places.count; index += 1) {
      if (Math.hypot(places.getX(index), places.getZ(index)) > 16) {
        places.setW(index, 0);
      }
    }
    places.needsUpdate = true;
  }
  trimFloor(parts.floor);
  parts.disc.scale.setScalar(DISC.scale);
  parts.disc.position.y = DISC.height;
  await rest();

  const spots = { leaves: [], growth: [], sparks: [] };
  const tools = { quality, fine: FINE[quality], share: SHARES[quality], random: seededRandom(4177), spots };
  const casting = [];
  const trimmings = new THREE.Group();
  const rooms = new THREE.Group();
  const backing = makeBacking(THREE, surface);
  group.add(rooms, backing);
  // Builds one part of the hall as two shapes with the game's own stone: what
  // throws a shadow and what doesn't. Each is left out when it is behind the eye.
  // `home` is the group it belongs to.
  async function add(build, home, isOneShape = false) {
    const solid = createShaper(THREE, SHAPE_DETAILS[quality]);
    let plain = solid;
    if (!isOneShape) {
      plain = createShaper(THREE, SHAPE_DETAILS[quality]);
    }
    build({ solid, plain }, tools);
    for (const shaper of new Set([solid, plain])) {
      const mesh = new THREE.Mesh(finishShape(shaper), surface);
      mesh.geometry.computeBoundingSphere();
      home.add(mesh);
      if (shaper === solid) {
        casting.push(mesh);
      }
    }
    await rest();
  }
  await add(buildWalls, group);
  await add(({ solid }) => { buildNorth(solid, tools); }, group, true);
  await add(({ solid }) => { buildShields(solid, tools); }, group, true);
  await add(buildEntrance, rooms);
  await add(buildRocks, rooms);
  await add(buildWood, rooms);
  await add(({ plain }) => { buildPassages(plain, tools); }, rooms, true);
  const leaves = makeCards(THREE, spots.leaves, leavesMaterial, LEAF_SIZES[quality]);
  const growth = makeCards(THREE, spots.growth, growthMaterial, LEAF_SIZES[quality]);
  const sparks = makeSparks(THREE, spots.sparks);
  dress(sparks);
  trimmings.add(leaves, sparks);
  group.add(growth, trimmings);
  await rest();

  // The shadows of all of it, again after the graphics were lost: the game draws
  // its own first.
  group.updateMatrixWorld(true);
  const castShadows = () => {
    light.castShadows(renderer, [...kept, ...casting], [
      { mesh: leaves, picture: leavesMaterial.uniforms.uPicture.value, tiles: 2 }, { mesh: growth, picture: growthMaterial.uniforms.uPicture.value, tiles: 1 },
    ]);
  };
  castShadows();
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextrestored", castShadows);
  return {
    group,
    rooms,
    backing,
    trimmings,
    noise: surface.uniforms.uNoise.value,
    leavesPicture: leavesMaterial.uniforms.uPicture.value,
    update() {},
    // The scene frees everything else in it when it goes, but not where the cards stand.
    dispose() {
      canvas.removeEventListener("webglcontextrestored", castShadows);
      light.dispose();
      for (const cards of [leaves, growth]) {
        cards.dispose();
      }
    },
  };
}
