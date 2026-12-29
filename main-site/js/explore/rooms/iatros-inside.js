// Explore: puts the new parts of The Chambers into the scene of the game: it
// takes out what stands in their way (on this copy only), builds the west,
// the east and the middle, and draws the shadows again with all of it.
import { TOWERS } from "../../play/iatros-scene-cave.js";
import { lineGeometry } from "../../play/iatros-scene-light.js";
import { buildChestLand } from "./iatros-chest.js";
import { buildEast, buildEastHall, isInEastHall } from "./iatros-east.js";
import { LANDS, mixed } from "./iatros-ground.js";
import { buildHigh } from "./iatros-high.js";
import { buildHourglass, calmLights, glassOf } from "./iatros-hourglass.js";
import { measureShell } from "./iatros-hollow.js";
import { DUST, FUNGUS, MOSS, PAVING, ROOT, SMOOTH, chiselRock } from "./iatros-kit.js";
import { BULBS, buildMiddle } from "./iatros-middle.js";
import { buildUndersides } from "./iatros-under.js";
import { SIGNS, buildWest, buildWestHall, isInWestHall } from "./iatros-west.js";
import { createDepthPicture } from "./iatros-pack.js";

// The middle of the old vault. Its wall is measured from here.
const VAULT_MIDDLE = [0, 6, -8];
const VAULT_LEAST = 50;
const TURNS = 72;
const HEIGHTS = 36;
// The new halls begin this much before the old wall, so that no gap shows.
const OVERLAP = 5.5;

// The middle island's drum, and the angles its two stairs start at.
const DRUM = { x: 12, z: -38, stairs: [0.95, 4.2] };

// The two broken bridges of the game: [from x, from z, to x, to z, half width].
const OLD_BRIDGES = [[27, 3, 22, -22, 3.6], [13.5, 6, 9.5, -19, 3], [38, 2, 31, -26, 2.8]];

// Whether a place belongs to the game's broken bridge, which is built anew.
function isOnOldBridge(x, y, z) {
  if (y < -2.5 || y > 8.2) {
    return false;
  }
  return OLD_BRIDGES.some(([fromX, fromZ, toX, toZ, half]) => {
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const along = ((x - fromX) * (toX - fromX) + (z - fromZ) * (toZ - fromZ)) / long;
    const across = ((x - fromX) * (toZ - fromZ) - (z - fromZ) * (toX - fromX)) / long;
    return along > 0.4 && along < long - 1.6 && Math.abs(across) < half;
  });
}
// Whether a place lies in a box.
function isIn([left, right, low, high, back, front], x, y, z) {
  return x > left && x < right && y > low && y < high && z > back && z < front;
}
// The game's dark works at the right and behind, and two of its stumps.
const OLD_WORKS = [[33, 40, 9.6, 27, -6, 15.7], [39, 64, -9, 26, -38, 16], [31, 39.4, -1, 8.6, -16, -8], [37.6, 43, 1, 11, -33, -27], [1.6, 6.2, -9, 14, 18, 22.8], [-24, -1, -4, 16, -76, -63.4]];
const OLD_ROOTS = [[-60, 0, -20, 21, -90, -43], [30, 50, -12, 30, -60, 32]];
// The game's stack of boxes by the open cave is built anew (iatros-west.js).
// The one by the high island hangs right beside the tip of the land with the
// standing stone, on the low island's side. [left, right, low, high, back, front] and the way it goes.
const OLD_STACK = [-14.6, -3.4, -14, 30, -60, -48];
const MOVED_STACK = { box: [-15.4, -2.8, -14, 34, 25.6, 38.4], way: [-4, 0, -13] };
// The old root that hung down before the high island, beams that hid the floating wedge, and
// more of them: the real roof shows only one or two, deep in the haze.
const OLD_HANGING_ROOT = [[-22, 58, 0], [-13, 38, 9], [-5, 23, 16], [-0.6, 14, 19], [1.2, 9.6, 19.6], [1.6, 4.6, 20], [-0.4, -3, 20.6]];
const OLD_BEAMS = [[-27, 25, -27, 20], [-20, 31, -20, 15], [-18, 21, -34, 17], [-54, 26, -34, 20], [-44, 20, -30, 22], [-34, 27, -42, 26], [-52, 32, -18, 30], [-40, 40, -4, 26], [-30, 44, 14, 30], [-22, 50, 42, 30], [-8, 27, -64, 16], [44, 34, -52, 26]];
const BEAM_LEAN = [0.5, 0.62, 0.46];
// How large the blocks are that the rock is broken into, and how far they stand out.
const VAULT_BLOCKS = { size: 11, out: -3.6 };
const ROCK_BLOCKS = { size: 4.4, out: 2 };
// Boulders of the game at the south rim of the high island: [x, z, size].
const RIM_BOULDERS = [[31, 31.5, 2], [22, 32, 1.6], [15.5, 30.5, 1.2]];
const OLD_BOULDERS = [[33, 43, 5, 12, 6.4, 16], [33, 43, 4, 13, 21, 32]];

// How far a place is from the line between two others.
function gapToLine([x, y, z], from, to) {
  const way = to.map((value, axis) => { return value - from[axis]; });
  const own = [x - from[0], y - from[1], z - from[2]];
  const share = Math.min(1, Math.max(0, (own[0] * way[0] + own[1] * way[1] + own[2] * way[2]) / (way[0] ** 2 + way[1] ** 2 + way[2] ** 2)));
  return Math.hypot(...own.map((value, axis) => { return value - way[axis] * share; }));
}
// Whether a place belongs to the root that hung before the high island.
function isOnHangingRoot(x, y, z) {
  return OLD_HANGING_ROOT.some((to, index) => {
    return index > 0 && gapToLine([x, y, z], OLD_HANGING_ROOT[index - 1], to) < 2.4;
  });
}

// Takes the beams away that hung before the floating wedge.
function removeBeams(THREE, kit) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...BEAM_LEAN)));
  const lines = OLD_BEAMS.map(([x, y, z, long]) => {
    return [-1, 1].map((side) => { return [x + (up.x * side * long) / 2, y + (up.y * side * long) / 2, z + (up.z * side * long) / 2]; });
  });
  kit.filter(kit.meshOf("beam"), (x, y, z) => {
    return !lines.some(([from, to]) => { return gapToLine([x, y, z], from, to) < 3; });
  });
}

// Moves the stack of boxes at the high island back, with its roots and lamps.
function moveStack(mesh) {
  const { array } = mesh.geometry.getAttribute("position");
  for (let first = 0; first < array.length; first += 9) {
    const middle = [0, 1, 2].map((axis) => { return (array[first + axis] + array[first + 3 + axis] + array[first + 6 + axis]) / 3; });
    if (isIn(MOVED_STACK.box, ...middle)) {
      for (let index = 0; index < 9; index += 1) {
        array[first + index] += MOVED_STACK.way[index % 3];
      }
    }
  }
}

// The sign between two boxes: a small square on its corner, woven of fine white lines.
function signGeometry(THREE, random) {
  const lines = [];
  const half = 0.62;
  for (let index = 0; index <= 6; index += 1) {
    const far = mixed(-half, half, index / 6);
    for (const isRising of [true, false]) {
      let wide = 0.03;
      if (index === 0 || index === 6) {
        wide = 0.06;
      }
      // Lines inside it are broken somewhere.
      const from = -half + random() * half * 0.7 * Number(wide < 0.05);
      const to = half - random() * half * 0.7 * Number(wide < 0.05);
      for (const isTurned of [false, true]) {
        const ends = [from, to].map((along) => {
          let [x, y] = [far, along];
          if (isRising) {
            [x, y] = [along, far];
          }
          const across = (x - y) * 0.7071;
          const up = (x + y) * 0.7071;
          if (isTurned) {
            return [0, up, across];
          }
          return [across, up, 0];
        });
        lines.push([...ends, wide]);
      }
    }
  }
  return lineGeometry(THREE, lines);
}

// What a map holds under a name, or an empty list.
function knownOf(map, name) {
  if (map.has(name)) {
    return map.get(name);
  }
  return [];
}

// The game's white wire boxes between the stacks become small quiet signs, and
// the tiny lamps go or move with the works they sat on.
function changeLights(THREE, kit, group) {
  const lights = group.children.filter((thing) => {
    return thing.isMesh === true && thing.material.uniforms !== undefined && thing.material.uniforms.uColour !== undefined && thing.material.uniforms.uMetres === undefined;
  });
  const shapes = new Map();
  for (const mesh of lights) {
    shapes.set(mesh.geometry, [mesh, ...(knownOf(shapes, mesh.geometry))]);
  }
  for (const [geometry, meshes] of shapes) {
    if (meshes.length === 9) {
      const next = signGeometry(THREE, kit.random);
      for (const mesh of meshes) {
        mesh.geometry = next;
        const { x, y, z } = mesh.position;
        if (isIn(MOVED_STACK.box, x, y, z)) {
          mesh.position.add(new THREE.Vector3(...MOVED_STACK.way));
        }
        if (isIn(OLD_STACK, x, y, z)) {
          mesh.position.set(...SIGNS[Math.round((y - 4) / 5.2)]);
        }
      }
      geometry.dispose();
    } else if (geometry.index === null && geometry.getAttribute("uv") === undefined && meshes[0].position.length() === 0) {
      kit.filter(meshes[0], (x, y, z) => {
        return !isIn(OLD_STACK, x, y, z) && !OLD_WORKS.some((box) => { return isIn(box, x, y, z); });
      });
      moveStack(meshes[0]);
    }
  }
}

// The words of the plain lights' shader that give them their one colour.
const PLAIN_WORDS = "gl_FragColor = vec4(uColour * through(vPlace), 1.0);";
// The crystal under the pot gets facets, and the liquid in the pot moves.
const FACETS = `vec3 facet = normalize(cross(dFdx(vPlace), dFdy(vPlace)) + vec3(0.000001));
    gl_FragColor = vec4(uColour * through(vPlace) * mix(vec3(0.2, 0.32, 0.5), vec3(1.0), pow(abs(dot(facet, vec3(0.42, 0.74, 0.53))), 1.5)), 1.0);`;
const LIQUID = `float swirl = texture2D(uSmoke, vPlace.xz * 0.11 + vec2(uSeconds * 0.006, 0.0)).g;
    float shimmer = texture2D(uSmoke, vPlace.zx * 0.21 - vec2(uSeconds * 0.009)).g;
    gl_FragColor = vec4(uColour * through(vPlace) * (0.16 + 2.6 * swirl * shimmer * (0.4 + swirl)), 1.0);`;

// Gives the game's few lights of one flat colour a surface, on this copy only.
// Returns the bright round sky above the hole in the roof.
function dressFlatLights(group) {
  let sky = null;
  for (const thing of group.children) {
    const isPlain = thing.isMesh === true && thing.material.fragmentShader !== undefined && thing.material.fragmentShader.includes(PLAIN_WORDS);
    if (isPlain) {
      let words = null;
      if (thing.geometry.type === "IcosahedronGeometry") {
        words = FACETS;
      } else if (thing.geometry.type === "CircleGeometry" && thing.position.y > 0) {
        sky = thing;
      } else if (thing.geometry.type === "CircleGeometry") {
        words = LIQUID;
      }
      if (words !== null) {
        thing.material.fragmentShader = thing.material.fragmentShader.replace(PLAIN_WORDS, words);
        thing.material.needsUpdate = true;
      }
    }
  }
  return sky;
}

// How far the old wall is from its middle in every direction, from the corners
// of its triangles. The arches of rock are nearer and don't count.
function measureVault(mesh) {
  const table = new Float32Array(TURNS * HEIGHTS).fill(Infinity);
  const { array } = mesh.geometry.getAttribute("position");
  // The name of the bit of the vault's wall a place belongs to.
  function cellOf(x, y, z) {
    const wayX = x - VAULT_MIDDLE[0];
    const wayY = y - VAULT_MIDDLE[1];
    const wayZ = z - VAULT_MIDDLE[2];
    const far = Math.hypot(wayX, wayY, wayZ);
    const turn = Math.floor(((Math.atan2(wayX, wayZ) / (Math.PI * 2) + 1) % 1) * TURNS) % TURNS;
    const height = Math.min(HEIGHTS - 1, Math.floor((Math.acos(wayY / far) / Math.PI) * HEIGHTS));
    return { far, cell: height * TURNS + turn };
  }
  for (let index = 0; index < array.length; index += 3) {
    const { far, cell } = cellOf(array[index], array[index + 1], array[index + 2]);
    if (far > VAULT_LEAST && far < table[cell]) {
      table[cell] = far;
    }
  }
  // Whether a place is behind the old wall, or just before it.
  return function isBehind(x, y, z) {
    const { far, cell } = cellOf(x, y, z);
    let wall = table[cell];
    if (wall === Infinity) {
      wall = 64;
    }
    return far > wall - OVERLAP;
  };
}

// Shadows are drawn once by the game, before the new parts are there. This
// draws them again, the same way, for everything that stands still.
function drawShadows({ THREE, scene, renderer }, kit) {
  const { uSunMatrix, uShadow } = kit.materialOf("rock").uniforms;
  const { width } = uShadow.value.image;
  const target = createDepthPicture(THREE, width);
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      uniform mat4 uSunMatrix;
      varying float vDepth;
      void main() {
        vec4 spot = uSunMatrix * modelMatrix * vec4(position, 1.0);
        vDepth = spot.z;
        gl_Position = spot;
      }
    `,
    fragmentShader: `
      varying float vDepth;
      void main() {
        gl_FragColor = vec4(vDepth, 0.0, 0.0, 1.0);
      }
    `,
    uniforms: { uSunMatrix },
    side: THREE.DoubleSide,
  });
  const hidden = [];
  scene.traverse((thing) => {
    const isSolid = thing.isMesh === true && thing.material.uniforms !== undefined && thing.material.uniforms.uMetres !== undefined;
    const isLight = (thing.isMesh === true && !isSolid) || thing.isPoints === true;
    if (isLight && thing.visible) {
      hidden.push(thing);
    }
  });
  for (const thing of hidden) {
    thing.visible = false;
  }
  const colour = new THREE.Color();
  renderer.getClearColor(colour);
  const alpha = renderer.getClearAlpha();
  const { background } = scene;
  scene.background = null;
  renderer.setClearColor(0xffffff, 1);
  scene.overrideMaterial = material;
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, new THREE.PerspectiveCamera());
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  scene.background = background;
  renderer.setClearColor(colour, alpha);
  for (const thing of hidden) {
    thing.visible = true;
  }
  material.dispose();
  // The game's first picture isn't used any more.
  const { renderTarget } = uShadow.value;
  if (renderTarget) {
    renderTarget.dispose();
  }
  uShadow.value = target.texture;
  return target;
}

// The surfaces only the new parts have.
function addSurfaces(kit) {
  kit.addSurface(MOSS, "ground", { shade: [0.014, 0.022, 0.011], pale: [0.33, 0.38, 0.17], cells: { metres: 1.4, vein: [0.15, 0.27, 0.29], isFlat: true }, shine: 0.3 });
  kit.addSurface(FUNGUS, "plant", { shade: [0.05, 0.05, 0.035], pale: [0.62, 0.66, 0.6], cells: { metres: 0.85, vein: [0.6, 0.62, 0.13], isFlat: false }, shine: 0.7, ownLight: 0.03 });
  // The middle floor glows evenly, and takes only a part of the falling light.
  kit.addSurface(PAVING, "slab", { shade: [0.06, 0.08, 0.1], pale: [0.4, 0.53, 0.58], ownLight: 0.11, sunShare: 0.2, shine: 0.3, isPaved: true });
  kit.addSurface(SMOOTH, "plant", { shade: [0.07, 0.08, 0.045], pale: [0.3, 0.33, 0.2], shine: 0.85, ownLight: 0.02 });
  kit.addSurface(ROOT, "plant", { shade: [0.06, 0.05, 0.055], pale: [0.6, 0.55, 0.56], shine: 0.2 });
  kit.addSurface(DUST, "sand", { shade: [0.2, 0.25, 0.32], pale: [0.72, 0.8, 0.9], sunShare: 0.3 });
}

// Whether a place belongs to the stairs on two sides of the drum.
function isOnStairs(x, z, fromDrum) {
  const angle = (Math.atan2(x - DRUM.x, z - DRUM.z) + Math.PI * 2) % (Math.PI * 2);
  return fromDrum < 9.6 && DRUM.stairs.some((from) => { return angle > from - 0.02 && angle < from + 1.12; });
}

// Takes the game's loose pavement away where the floor is laid anew: on the
// high island with its orange moss, and round the drum of the middle island.
function clearFloors(kit) {
  const [highX, highZ] = LANDS.high.at;
  // Whether a place belongs to the high island's old floor, or to what grew on it.
  function isOnHigh(x, y, z, low, high) {
    return y > low && y < high && Math.hypot(x - highX, z - highZ) < 19;
  }
  // Whether a tower's white foot stands there.
  function isNearFoot(x, z) {
    return TOWERS.some(({ at, foot }) => { return foot !== undefined && Math.hypot(x - at[0], z - at[2]) < 2.3; });
  }
  kit.filter(kit.meshOf("slab"), (x, y, z) => {
    // Old slabs and rings lie under the moss of the terrace, round the foot of its tower.
    if (z > 26 && isOnHigh(x, y, z, 5, 8.24)) {
      return false;
    }
    if (isOnHigh(x, y, z, 5, 8.4)) {
      return y > 7.05 && isNearFoot(x, z);
    }
    // The long slabs that slanted away below it lay where the land with the standing stone is now.
    if (x > -22 && x < 12 && z > 9 && z < 32 && y < 5 && y > -9) {
      return false;
    }
    const fromDrum = Math.hypot(x - DRUM.x, z - DRUM.z);
    const isLow = fromDrum > 6.3 && fromDrum < 17.6 && y > 0.2 && y < 3;
    return !isLow || isOnStairs(x, z, fromDrum) || (y > 2.1 && isNearFoot(x, z));
  });
  kit.filter(kit.meshOf("moss"), (x, y, z) => { return !isOnHigh(x, y, z, 6, 9); });
  kit.filter(kit.meshOf("ground"), (x, y, z) => { return !isOnHigh(x, y, z, 5, 8.4); });
  kit.filter(kit.meshOf("rock"), (x, y, z) => {
    if (isOnHigh(x, y, z, 6.6, 12.6)) {
      return x > 40;
    }
    // The lower halves of the boulders that lay at its south rim.
    const isBeyondRim = Math.hypot(x - highX, z - highZ) > 14;
    return !(isBeyondRim && y > 4 && RIM_BOULDERS.some(([atX, atZ, size]) => { return Math.hypot(x - atX, z - atZ) < size * 1.5; }));
  });
  // The disc of works round the foot of the tower on the terrace is under the moss there.
  kit.filter(kit.meshOf("panel"), (x, y, z) => { return !(Math.hypot(x - 30.2, z - 29) < 3.4 && y < 7.9 && y > 6); });
  // Thin orange stalks and grass that stood on the old pavement.
  kit.filter(kit.meshOf("plant"), (x, y, z) => { return !isOnHigh(x, y, z, 6.4, 9.6) || Math.hypot(x - highX, z - highZ) > 14.8; });
}

// Builds everything inside the cave into `group`. Returns { isOutside(place), sky, dispose() }.
// isOutside says whether a place lies behind the cave's walls,
// and `sky` is the bright round behind the hole in the roof, or null.
export async function buildInside(parts, kit, group, rest) {
  const isBehindVault = measureVault(kit.meshOf("rock"));
  kit.filter(kit.meshOf("rock"), (x, y, z) => {
    const isBoulder = OLD_BOULDERS.some((box) => { return isIn(box, x, y, z); });
    return !isBoulder && !((isInWestHall(x, y, z) || isInEastHall(x, y, z)) && isBehindVault(x, y, z));
  });
  // What is left hanging in the air where the old wall and the boulders were cut.
  kit.dropCrumbs(kit.meshOf("rock"), 60);
  kit.filter(kit.meshOf("panel"), (x, y, z) => {
    return !isOnOldBridge(x, y, z) && !isIn(OLD_STACK, x, y, z) && !OLD_WORKS.some((box) => { return isIn(box, x, y, z); });
  });
  kit.filter(kit.meshOf("plant"), (x, y, z) => {
    const isBulb = BULBS.some(([ballX, ballY, ballZ, size]) => {
      return isIn([ballX - size * 1.2, ballX + size * 1.9, ballY - size * 2.1, ballY + size * 1.1, ballZ - size * 1.1, ballZ + size * 1.3], x, y, z);
    });
    return !isBulb && !isOnHangingRoot(x, y, z) && !isIn(OLD_STACK, x, y, z) && !OLD_ROOTS.some((box) => { return isIn(box, x, y, z); });
  });
  clearFloors(kit);
  moveStack(kit.meshOf("panel"));
  moveStack(kit.meshOf("plant"));
  removeBeams(parts.THREE, kit);
  changeLights(parts.THREE, kit, group);
  const sky = dressFlatLights(group);
  calmLights(group);
  await rest();
  addSurfaces(kit);
  // Of the new halls' walls only what lies behind the old wall is wanted.
  buildWestHall(kit);
  buildEastHall(kit);
  const halls = kit.addPieces(group, isBehindVault);
  const west = await buildWest(kit, rest);
  buildHigh(kit);
  await rest();
  const chest = buildChestLand(kit);
  await rest();
  const middle = await buildMiddle(kit, rest);
  const east = await buildEast(kit, rest);
  buildHourglass(kit);
  buildUndersides(kit);
  const pieces = kit.addPieces(group);
  await rest();
  // All the rock breaks into blocks with flat faces, the walls into larger ones.
  // On phones the triangles are too large to show their edges.
  let flat = 0.55;
  if (kit.quality === "low") {
    flat = 0.3;
  }
  chiselRock(kit.meshOf("rock"), (x, y, z) => {
    if (isBehindVault(x, y, z)) {
      return VAULT_BLOCKS;
    }
    return ROCK_BLOCKS;
  }, flat);
  await rest();
  for (const mesh of [...halls, ...pieces]) {
    if (mesh.material === kit.materialOf("rock")) {
      let blocks = ROCK_BLOCKS;
      if (halls.includes(mesh)) {
        blocks = VAULT_BLOCKS;
      }
      chiselRock(mesh, () => { return blocks; }, flat);
    }
  }
  await rest();
  group.add(kit.streams([...west.streams, ...middle.streams, ...east.streams]));
  group.add(kit.flares([...west.flares, ...chest.flares, ...middle.flares, ...east.flares]));
  group.add(glassOf(kit));
  const shadows = drawShadows(parts, kit);
  const isOutside = measureShell([kit.meshOf("rock"), ...halls]);
  return {
    isOutside,
    sky,
    dispose() {
      shadows.dispose();
    },
  };
}
