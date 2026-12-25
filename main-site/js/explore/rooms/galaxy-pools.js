// Explore: the Galaxy Pools, a star of pale stone that floats in the dark deep
// under the Shard, with a small blue pool between four blades and one huge galaxy
// in the sky, which turns round the middle of the star.
//
// No game is played here, so this place has no scene in js/play/. Its scene is
// made below by createRoom(), with the same doors as the scenes there, and `room`
// is what every room map has (see ../room-world.js). The rest of it:
//   galaxy-pools-plan.js    measures, and where one can stand
//   galaxy-pools-shape.js   how stone is cut
//   galaxy-pools-stone.js   the star, one quarter of it
//   galaxy-pools-shades.js  how everything is lit
//   galaxy-pools-paint.js   the pictures of the galaxy, the veils and the stone
//   galaxy-pools-sky.js     the stars
//   galaxy-pools-water.js   the ripples
// The soft glow over each picture is Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { ARM_LAMPS, BEAM, CHANNEL_HALF, LAMP_HEIGHT, STAIR_LAMPS, WATER_HEIGHT, isInPool, stoneHeightAt } from "./galaxy-pools-plan.js";
import { paintPictures } from "./galaxy-pools-paint.js";
import { WATER_REACH, createShades } from "./galaxy-pools-shades.js";
import { makeStars } from "./galaxy-pools-sky.js";
import { makeQuarter } from "./galaxy-pools-stone.js";
import { createRipples } from "./galaxy-pools-water.js";

// Once round in four minutes: slow enough to be calm, fast enough to be seen by
// somebody who stands still.
const TURN_SECONDS = 240;
// The galaxy comes in a little to the side of the stairs and drifts across them.
const FIRST_TURN = -0.16;
const EXPOSURE = 1;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// The upright cards of all lamps, and of the star where the beam begins.
function makeFlares(THREE) {
  const flares = [];
  for (let channel = 0; channel < 8; channel += 1) {
    const angle = (channel * Math.PI) / 4;
    const lamps = ARM_LAMPS.map((out) => {
      return [out, LAMP_HEIGHT, CHANNEL_HALF - 0.08];
    });
    if (channel % 2 === 0) {
      for (const [out, height] of STAIR_LAMPS) {
        lamps.push([out, height, CHANNEL_HALF + 0.3]);
      }
    }
    for (const [out, height, aside] of lamps) {
      for (const side of [-aside, aside]) {
        flares.push(out * Math.sin(angle) + side * Math.cos(angle), height, out * Math.cos(angle) - side * Math.sin(angle), 0);
      }
    }
  }
  flares.push(0, BEAM.bottom, 0, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("flare", new THREE.InstancedBufferAttribute(new Float32Array(flares), 4));
  geometry.instanceCount = flares.length / 4;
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
  renderer.setClearColor(0x010204, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  let isReduced = isMotionReduced === true;
  let isDestroyed = false;
  let turn = FIRST_TURN;
  let seconds = 0;
  // Before anything is in the scene: nothing here has walls that need cutting.
  explorer.onReady({ THREE, scene, camera, renderer });
  await rest();

  const pictures = await paintPictures(THREE, renderer, quality);
  const ripples = createRipples(THREE, renderer, quality);
  const shared = {
    uGalaxy: { value: pictures.galaxy.texture },
    uVeils: { value: pictures.veils.texture },
    uStone: { value: pictures.stone.texture },
    uTurn: { value: new THREE.Vector2(1, 0) },
    uSeconds: { value: 0 },
    uPixels: { value: 1 },
    uRipples: { value: ripples.texture() },
    uRippleCell: { value: ripples.cell },
  };
  const shades = createShades(THREE, shared);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  const quarter = makeQuarter(THREE, quality);
  for (let index = 0; index < 4; index += 1) {
    const mesh = new THREE.Mesh(quarter, shades.stone);
    mesh.rotation.y = (index * Math.PI) / 2;
    scene.add(mesh);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WATER_REACH * 2, WATER_REACH * 2), shades.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_HEIGHT;
  scene.add(water);

  // A mesh that is always in the picture, drawn at its place in the order.
  function addLight(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  }
  // Last of the solid things, so that only what is left of the sky is painted.
  addLight(new THREE.SphereGeometry(1, 24, 16), shades.sky, 10);
  const stars = new THREE.Points(makeStars(THREE, quality), shades.stars);
  stars.frustumCulled = false;
  stars.renderOrder = -2;
  scene.add(stars);
  addLight(new THREE.PlaneGeometry(2, 2), shades.beam, -1);
  addLight(makeFlares(THREE), shades.flares, 1);

  function applySize() {
    finish.setSize(canvas.width, canvas.height);
  }

  // Draws one picture, `delta` seconds after the last.
  function draw(delta) {
    if (isDestroyed) {
      return;
    }
    if (!isReduced) {
      seconds = (seconds + delta) % 3600;
      turn = (turn + (delta * Math.PI * 2) / TURN_SECONDS) % (Math.PI * 2);
    }
    explorer.beforeDraw({ seconds, delta });
    camera.updateMatrixWorld();
    ripples.update(delta, isReduced);
    shared.uRipples.value = ripples.texture();
    shared.uSeconds.value = seconds;
    shared.uTurn.value.set(Math.cos(turn), Math.sin(turn));
    shared.uPixels.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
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
      shades.dispose();
      pictures.dispose();
      ripples.dispose();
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
      moveOrbs: ripples.take,
      // For pictures and tests: how far the sky has turned, in radians.
      setTurn(value) {
        turn = value;
      },
      getTurn() {
        return turn;
      },
    },
  };
}

export const room = {
  view: {},
  background: null,
  air: null,
  // Its painted pictures are lost with the graphics.
  isGoneAfterLoss: true,
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, still: 0, kind: "none" };
    return function groundAt(x, z) {
      if (isInPool(x, z)) {
        ground.kind = "water";
        ground.height = WATER_HEIGHT;
        ground.still = WATER_HEIGHT;
        return ground;
      }
      const height = stoneHeightAt(x, z);
      ground.kind = "none";
      if (height !== null) {
        ground.kind = "land";
        ground.height = height;
      }
      return ground;
    };
  },
  doorAt: null,
  // The star is made by createRoom(); this only passes on who is in the water.
  build({ tools }) {
    return {
      moveOrbs: tools.moveOrbs,
      update() {},
      dispose() {},
    };
  },
  follow: null,
};
