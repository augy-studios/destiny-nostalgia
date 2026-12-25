// Explore: Dominion, the last hall of the Sunken Pyramid. An arena of pale stone
// floats under a huge split block with a shaft of red light in it; far below hangs
// the Upended, over the worm Xita in her red clouds.
//
// No game is played here, so this place has no scene in js/play/. Its scene is
// made below by createRoom(), with the same doors as the scenes there, and `room`
// is what every room map has (see ../room-world.js). The rest of it:
//   upended-plan.js    measures, and where one can stand
//   upended-shape.js   how solid things are put together
//   upended-arena.js   the arena, the long stair and the platform with the altar
//   upended-block.js   the hanging block, the ceiling and the way in
//   upended-giant.js   the Upended and the worm
//   upended-far.js     the city in the mist
//   upended-light.js   beams, ribbons, lightning, clouds and embers
//   upended-paint.js   the painted pictures
//   upended-air.js     the sky and the haze, for every shader
//   upended-solid.js   how solid things are painted and lit
//   upended-glow.js    the same for clouds and light
//   upended-shades.js  makes the materials of them
// The soft glow over each picture is Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { KEY_LIGHT } from "./upended-air.js";
import { buildArena } from "./upended-arena.js";
import { buildBlock } from "./upended-block.js";
import { buildCity, buildSeams } from "./upended-far.js";
import { buildGiant, buildWorm } from "./upended-giant.js";
import { makeBeams, makeClouds, makeEmbers, makePuffs, makeStreaks } from "./upended-light.js";
import { paintPictures } from "./upended-paint.js";
import { stoneHeightAt } from "./upended-plan.js";
import { createShades } from "./upended-shades.js";
import { KINDS, createBuilder } from "./upended-shape.js";

const EXPOSURE = 1;
// What each quality gets: `detail` for the shapes, the size of the shadow picture,
// how often it is read for one pixel, the embers and the puffs of cloud.
const BUDGETS = {
  low: { detail: 1, shadow: 1024, taps: 3, embers: 700, puffs: 18, sides: 16 },
  medium: { detail: 2, shadow: 2048, taps: 5, embers: 1400, puffs: 34, sides: 20 },
  high: { detail: 4, shadow: 2048, taps: 9, embers: 2600, puffs: 60, sides: 28 },
};
// The box the high light throws shadows in: its middle, and half of its sides.
const SHADOW_MIDDLE = [0, 6, -22];
const SHADOW_HALF = 72;
const SHADOW_DEEP = 110;
// Three.js's "nearest" filter; the site's build of it doesn't pass on the name.
const NEAREST_FILTER = 1003;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// The matrix that looks at the arena along the high light.
function shadowMatrix(THREE) {
  const [x, y, z] = KEY_LIGHT;
  const flat = Math.hypot(x, z);
  const across = [z / flat, 0, -x / flat];
  const up = [y * across[2] - z * across[1], z * across[0] - x * across[2], x * across[1] - y * across[0]];
  function along(way) {
    return -(way[0] * SHADOW_MIDDLE[0] + way[1] * SHADOW_MIDDLE[1] + way[2] * SHADOW_MIDDLE[2]);
  }
  const deep = [-x / SHADOW_DEEP, -y / SHADOW_DEEP, -z / SHADOW_DEEP];
  const [scaledAcross, scaledUp] = [across, up].map((way) => {
    return way.map((part) => {
      return part / SHADOW_HALF;
    });
  });
  return new THREE.Matrix4().set(
    ...scaledAcross, along(scaledAcross),
    ...scaledUp, along(scaledUp),
    ...deep, along(deep),
    0, 0, 0, 1,
  );
}

// The dark seed that floats in the shaft, with golden lightning round it.
function buildSeed(builder) {
  const rings = [[45.4, 0.12], [43.6, 0.62], [40.4, 0.86], [38.6, 0.7], [37.2, 0.2]];
  const outline = [[1, 0], [0.55, 0.85], [-0.5, 0.9], [-1, 0.05], [-0.6, -0.85], [0.5, -0.8]];
  for (let row = 0; row < rings.length - 1; row += 1) {
    const [lower, upper] = [rings[row + 1], rings[row]].map(([, radius]) => {
      return outline.map(([x, z]) => {
        return [x * radius, -62 + z * radius];
      });
    });
    builder.solid(lower, upper, rings[row + 1][0], rings[row][0], KINDS.plate, { bevel: 0, hasTop: row === 0, hasUnderside: row === rings.length - 2 });
  }
}

// Builds the scene inside `host`, as createRoom() of the games' scenes does for
// Explore. Throws without WebGL 2.
export async function createRoom(host, { quality, isMotionReduced, explorer }) {
  if (!canUseWebGl2()) {
    throw new Error("no WebGL 2");
  }
  const THREE = await loadThree();
  const budget = BUDGETS[quality];
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false;
  renderer.setClearColor(0x050304, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  let isReduced = isMotionReduced === true;
  let isDestroyed = false;
  let seconds = 0;
  // Before anything is in the scene: nothing here has walls that need cutting.
  explorer.onReady({ THREE, scene, camera, renderer });
  await rest();

  const pictures = await paintPictures(THREE, renderer, quality);
  const shadow = new THREE.WebGLRenderTarget(budget.shadow, budget.shadow, { minFilter: NEAREST_FILTER, magFilter: NEAREST_FILTER, depthBuffer: true, generateMipmaps: false });
  const shared = {
    uSkin: { value: pictures.skin },
    uLines: { value: pictures.lines },
    uFloor: { value: pictures.floor },
    uShadow: { value: shadow.texture },
    uShadowCell: { value: 1 / budget.shadow },
    uShadowWay: { value: shadowMatrix(THREE) },
    uSeconds: { value: 0 },
    uPixels: { value: 1 },
  };
  const shades = createShades(THREE, shared, budget.taps);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  // One mesh for each part, so that what is out of sight is left out.
  async function addSolid(build) {
    const builder = createBuilder();
    build(builder);
    const mesh = new THREE.Mesh(builder.finish(THREE), shades.solid);
    scene.add(mesh);
    await rest();
    return mesh;
  }
  const arena = await addSolid(buildArena);
  const block = await addSolid((builder) => {
    buildBlock(builder, budget.detail);
    buildSeed(builder);
  });
  await addSolid((builder) => {
    buildGiant(builder, budget.detail);
  });
  await addSolid((builder) => {
    buildWorm(builder, budget.detail);
  });
  await addSolid((builder) => {
    buildCity(builder, budget.detail);
    buildSeams(builder);
  });

  // A mesh that is always in the picture, drawn at its place in the order.
  function addLight(thing, order) {
    thing.frustumCulled = false;
    thing.renderOrder = order;
    scene.add(thing);
  }
  // Last of the solid things, so that only what is left of the sky is painted.
  addLight(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), shades.sky), 10);
  addLight(new THREE.Mesh(makeClouds(THREE), shades.clouds), 1);
  addLight(new THREE.Mesh(makePuffs(THREE, budget.puffs), shades.puffs), 2);
  addLight(new THREE.Mesh(makeBeams(THREE, budget.sides), shades.beams), 3);
  addLight(new THREE.Mesh(makeStreaks(THREE, budget.detail), shades.streaks), 4);
  addLight(new THREE.Points(makeEmbers(THREE, budget.embers), shades.embers), 5);

  // Nothing that throws a shadow moves, so it is drawn once.
  function drawShadow() {
    const casters = new THREE.Scene();
    for (const mesh of [arena, block]) {
      const caster = new THREE.Mesh(mesh.geometry, shades.shadow);
      caster.frustumCulled = false;
      casters.add(caster);
    }
    renderer.setRenderTarget(shadow);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(casters, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x050304, 1);
  }
  drawShadow();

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
    }
    explorer.beforeDraw({ seconds, delta });
    camera.updateMatrixWorld();
    shared.uSeconds.value = seconds;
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
      shadow.dispose();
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
  // Its painted pictures and its shadows are lost with the graphics.
  isGoneAfterLoss: true,
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, still: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      const height = stoneHeightAt(x, z, nearY);
      ground.kind = "none";
      if (height !== null) {
        ground.kind = "land";
        ground.height = height;
      }
      return ground;
    };
  },
  doorAt: null,
  build: null,
  follow: null,
};
