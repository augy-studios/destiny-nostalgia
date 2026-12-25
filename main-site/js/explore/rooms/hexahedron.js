// Explore: the Hexahedron: its room, bigger and richer than the one of the game,
// its doorway, and the desert of the Unknown Space that the great cube stands in. The fields of `room` are explained in
// ../room-world.js.
//
// Beside this file: hexahedron-ground.js (the plan, the dunes and where orbs
// rest), -room.js, -room-plan.js and -room-shade.js (the room in the cube),
// -tunnel.js (the way in), -outside.js (the cubes, the sand and the sky),
// -places.js (the six lit places), -shapes.js (what all of it is made with)
// and -shade.js (light, air and surfaces of the desert).
import { CUBE_FOOT, CUBE_TOP, DOOR, FLOOR, HALF_CUBE, HALF_ROOM, restAt } from "./hexahedron-ground.js";
import { buildOutside, WALL_THICKNESS } from "./hexahedron-outside.js";
import { buildRoom } from "./hexahedron-room.js";
import { buildTunnel } from "./hexahedron-tunnel.js";

// One wall of the room with nothing going on, and one lit place that isn't.
function calmWall(wall, index, side, pillar) {
  return { wall, index, side, pillar, isLit: false, hasOrb: false, isPrimed: false, canCleanse: false };
}
function calmSpot(spot) {
  return { spot, isLit: false, foe: null, motes: [], isAimedAt: false, blastAt: null };
}

// The scene of the game wants a view of a game. Nothing of its room is shown.
const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isParty: false,
  round: 0,
  rounds: 7,
  phase: "side",
  openAt: 0,
  endsAt: null,
  sides: { floor: 0, ceiling: 1, front: 2, back: 3, right: 4, left: 5 },
  walls: [calmWall("front", 0, 2, null), calmWall("right", 1, 4, null), calmWall("back", 2, 3, null), calmWall("left", 3, 5, null)],
  litFaces: [2],
  orb: "ceiling",
  spots: [0, 1, 2, 3, 4, 5].map(calmSpot),
  middleBlastAt: null,
  nextLightAt: null,
  seats: [{ name: "You", isHuman: true, isYou: true, spot: null, carried: null, dazedUntil: 0 }],
  motesNeeded: 5,
  primed: null,
  echoes: null,
  flips: 0,
  slips: 0,
  lastEvent: null,
  readyAt: 0,
  hint: "start",
  results: [null, null, null, null, null, null, null],
  isWon: false,
};
const DARK = [0.01, 0.018, 0.042];
// This much is added round what can be seen through the doorway, in metres.
const DOOR_MARGIN = 0.6;

// How deep the deepest hole in a wall of the room goes, in metres.
const DEEPEST = 4.7;

// The pictures the game painted for its room, out of the material of its walls.
function picturesOf(scene) {
  const wall = scene.children.find((thing) => { return thing.isMesh === true && thing.geometry.getAttribute("shade") !== undefined; });
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
  wall.material.onBeforeCompile(shader);
  return { plaster: wall.material.map, carving: shader.uniforms.uCarving.value };
}

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Whether something behind the doorway can be seen from `far` metres in front
// of it, `aside` and `up` from the middle of its opening.
function canSeeThrough(far, aside, up) {
  const spread = 1 + (2 * Math.max(0, far)) / WALL_THICKNESS;
  const tall = (DOOR.top - FLOOR) / 2;
  return Math.abs(aside) < DOOR.half * spread + DOOR_MARGIN && Math.abs(up) < tall * spread + DOOR_MARGIN;
}

// Builds the desert and opens the door. What hangs in the scene is freed with it.
async function buildAll(parts) {
  const { THREE, scene, renderer } = parts;
  // The game's own room is simpler: it leaves the scene, but its pictures are
  // used here. It was never drawn, so nothing of it is on the graphics card.
  const pictures = picturesOf(scene);
  for (const thing of [...scene.children]) {
    scene.remove(thing);
  }
  // The room goes into one group and the desert into another: the stone of the
  // cube hides each from the other, except through the doorway.
  const cave = new THREE.Group();
  const inside = await buildRoom(parts, cave, pictures, rest);
  const tunnel = buildTunnel(THREE, pictures.plaster);
  const around = new THREE.Group();
  scene.add(cave, tunnel.mesh, around);
  await rest();
  const outside = await buildOutside(parts, around, pictures.plaster, rest);
  let hasShadows = false;
  const doorHeight = (DOOR.top + FLOOR) / 2;
  return {
    update({ eye, view, seconds }) {
      const { x, y, z } = eye;
      const isInRoom = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < HALF_ROOM + DEEPEST;
      const isInCube = Math.abs(x) < HALF_CUBE && Math.abs(z) < HALF_CUBE && y > CUBE_FOOT && y < CUBE_TOP;
      // The holes in its walls belong to the room, the tunnel behind its door does not.
      const isInTunnel = isInCube && z >= HALF_ROOM && Math.abs(x) < DOOR.half && y > FLOOR && y < DOOR.top;
      around.visible = !isInRoom || isInTunnel || canSeeThrough(HALF_ROOM - z, x, y - doorHeight);
      cave.visible = isInRoom || isInTunnel || (z > HALF_CUBE && canSeeThrough(z - HALF_CUBE, x, y - doorHeight));
      if (cave.visible && !hasShadows) {
        // The shadows in the room are drawn once, the first time it is seen.
        hasShadows = true;
        renderer.shadowMap.needsUpdate = true;
      }
      if (cave.visible) {
        inside.update(seconds);
      }
      outside.update({ view, seconds });
    },
    dispose() {
      inside.dispose();
      tunnel.dispose();
      outside.dispose();
    },
  };
}

export const room = {
  view: VIEW,
  background: DARK,
  air: null,
  isGoneAfterLoss: true,
  // The cube stands whole: it is what the place looks like from outside.
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      return restAt(x, z, nearY, ground);
    };
  },
  doorAt: null,
  build: buildAll,
  follow: null,
};
