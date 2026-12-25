// Explore: the First Spire, an Awoken tower of three round floors on a rock in
// the Dreaming City, just outside the Keep of Voices.
//
// The game that is played here (js/play/shuro-chi.js) shows one pergola and one
// hall at a time. Here the whole tower stands, inside and out, so this place
// has a scene of its own: createRoom() below makes it, with the same doors as
// the scenes in js/play/, and `room` is what every room map has (see
// ../room-world.js). Where the tower's shape comes from is told in the plan. The
// rest of it:
//   shuro-chi-plan.js    measures, and where one can stand
//   shuro-chi-shapes.js  how arches, walls and panels are made
//   shuro-chi-tower.js   the tower
//   shuro-chi-things.js  what stands about in it
//   shuro-chi-rocks.js   the rock, the great door, and what is far away
//   shuro-chi-trees.js   trees, ivy and grass
//   shuro-chi-paint.js   the painted pictures
//   shuro-chi-look.js    light, haze, sky and mist
// Nobody fights here: there is no boss. Only the dark ball of the Taken still
// hangs over the broken canopy.
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { MIST_HEIGHT, createSpireGround, skyShareAt } from "./shuro-chi-plan.js";
import { createLook } from "./shuro-chi-look.js";
import { paintPictures } from "./shuro-chi-paint.js";
import { addBoulders, addFarThings, addForecourt, addGate, addRocks, makeHeightMap } from "./shuro-chi-rocks.js";
import { createRandom, makeHeap } from "./shuro-chi-shapes.js";
import { addThings } from "./shuro-chi-things.js";
import { addFloors, addInside, addTower } from "./shuro-chi-tower.js";
import { addPlants } from "./shuro-chi-trees.js";
import { makeLeaves } from "../ponds/gardens-of-esila-around-plants.js";

const EXPOSURE = 1;
// How finely things are cut: 1 is plain.
const DETAIL = { low: 0.2, medium: 0.65, high: 1.32 };

// The height of the rock at a place, from the last scene that was built. The
// ground is asked for before the scene stands, so it is looked up each time.
let rockAt = function noRock() {
  return null;
};

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// A flat ring of mist that goes out to the horizon.
function makeMist(THREE) {
  const heap = [];
  const indices = [];
  const reaches = [0, 60, 160, 400, 1000, 3000];
  const around = 40;
  for (const reach of reaches) {
    for (let side = 0; side <= around; side += 1) {
      const angle = (side / around) * Math.PI * 2;
      heap.push(Math.cos(angle) * reach, MIST_HEIGHT, -Math.sin(angle) * reach);
    }
  }
  for (let ring = 1; ring < reaches.length; ring += 1) {
    for (let side = 0; side < around; side += 1) {
      const low = (ring - 1) * (around + 1) + side;
      const high = ring * (around + 1) + side;
      indices.push(low, high, low + 1, high, high + 1, low + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Builds the scene inside `host`, as createRoom() of the games' scenes does for
// Explore. Throws without WebGL 2.
export async function createRoom(host, { quality, isMotionReduced, explorer }) {
  if (!canUseWebGl2()) {
    throw new Error("no WebGL 2");
  }
  const THREE = await loadThree();
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false;
  renderer.setClearColor(0x9fc0c2, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 5000);
  let isReduced = isMotionReduced === true;
  let isDestroyed = false;
  let seconds = 0;
  // Before anything is in the scene: nothing here has walls that need cutting.
  explorer.onReady({ THREE, scene, camera, renderer });
  await rest();

  const pictures = await paintPictures(THREE, quality, rest);
  const look = createLook(THREE, pictures, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  const detail = DETAIL[quality] || DETAIL.medium;

  const rocks = makeHeap();
  addRocks(rocks, detail);
  await rest();
  rockAt = makeHeightMap(rocks);
  await rest();
  const loose = makeHeap();
  addBoulders(loose, createRandom(77), rockAt, detail);
  addGate(loose);
  addForecourt(loose, detail);
  const tower = makeHeap(skyShareAt);
  addTower(tower, detail);
  await rest();
  // Inside the drum the marks already say how dark it is.
  const inside = makeHeap();
  addInside(inside, detail);
  addThings(tower, detail);
  const floors = makeHeap(skyShareAt);
  addFloors(floors, detail);
  await rest();
  const leaves = makeLeaves();
  addPlants(loose, leaves, createRandom(2024), rockAt, detail);
  const far = makeHeap();
  addFarThings(far, detail);
  await rest();

  // A mesh that stands still.
  function add(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return geometry;
  }
  // From the nearest to the farthest, so that little is painted twice.
  const solids = [
    add(tower.finish(THREE), look.solid, 0), add(inside.finish(THREE), look.solid, 1), add(floors.finish(THREE), look.floors, 2),
    add(loose.finish(THREE), look.solid, 3), add(rocks.finish(THREE), look.solid, 4),
  ];
  await rest();
  const cards = [add(leaves.finish(THREE), look.leaf, 5)];
  add(far.finish(THREE), look.solid, 6);
  add(makeMist(THREE), look.mist, 7);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), look.sky);
  sky.frustumCulled = false;
  sky.renderOrder = 8;
  scene.add(sky);
  look.drawShade(renderer, solids, cards);
  await rest();

  function applySize() {
    finish.setSize(canvas.width, canvas.height);
  }

  // Draws one picture, `delta` seconds after the last.
  function draw(delta) {
    if (isDestroyed) {
      return;
    }
    if (!isReduced) {
      seconds = (seconds + delta) % 7200;
    }
    explorer.beforeDraw({ seconds, delta });
    camera.updateMatrixWorld();
    look.shared.uSeconds.value = seconds;
    renderer.info.reset();
    finish.render(scene, camera);
  }

  return {
    update() {},
    setMotionReduced(flag) {
      isReduced = flag === true;
    },
    resize() {
      renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
      applySize();
    },
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      scene.traverse((item) => {
        if (item.geometry !== undefined) {
          item.geometry.dispose();
        }
      });
      look.dispose();
      pictures.dispose();
      finish.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    explorerTools: {
      drawNow: draw,
      setPixelRatio(ratio) {
        renderer.setPixelRatio(ratio);
        applySize();
      },
    },
  };
}

export const room = {
  view: {},
  background: null,
  air: null,
  // Its painted pictures and its shade are lost with the graphics.
  isGoneAfterLoss: true,
  // The tower is open to the air, and the drum looks right from outside.
  cutFor() {
    return null;
  },
  createGround() {
    return createSpireGround((x, z) => {
      return rockAt(x, z);
    });
  },
  doorAt: null,
  // Everything is made by createRoom().
  build() {
    return null;
  },
  follow: null,
};
