// Explore: the Morning Star, the station over Europa, seen on the way outside
// between the arena of Atraks and the hangar: grids, girders and masts along a
// white hull, the great double ring ahead, Europa beside it and a Ketch in wait.
//
// No game is played here, so this place has no scene in js/play/. Its scene is
// made below by createRoom(), with the same doors as the scenes there, and `room`
// is what every room map has (see ../room-world.js). The rest of it:
//   spacewalk-plan.js     measures, lamps, and where one can stand
//   spacewalk-welder.js   how metal is put together
//   spacewalk-hull.js     the hull, the arms with their panels, the heart
//   spacewalk-route.js    the way outside, from the airlock to the hangar
//   spacewalk-hangar.js   the hall behind the round hatch
//   spacewalk-ring.js     the ring, its wings and the Ketch
//   spacewalk-shades.js   how everything is lit
//   spacewalk-paint.js    the pictures of Europa, Jupiter, the dust and the wear
//   spacewalk-sky.js      the stars
// The finishing touches on each picture are Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { KEY_WAY, LAMPS, floorAt, unit } from "./spacewalk-plan.js";
import { acrossOf, createWelder } from "./spacewalk-welder.js";
import { buildBooms, buildFarHull, buildHub, buildHull } from "./spacewalk-hull.js";
import { buildHangar } from "./spacewalk-hangar.js";
import { buildEnd, buildMiddle, buildReach, buildRoute, buildStart } from "./spacewalk-route.js";
import { buildKetch, buildRing, buildWings } from "./spacewalk-ring.js";
import { paintPictures } from "./spacewalk-paint.js";
import { createShades } from "./spacewalk-shades.js";
import { makeStars } from "./spacewalk-sky.js";

const EXPOSURE = 1;
const DETAILS = { high: 2, medium: 1, low: 0 };
const SHADOW_SIZES = { high: [4096, 2048], medium: [2048, 1024], low: [1536, 768] };
// What the picture of the shadows holds: its middle, and half its width, height
// and depth in metres, seen from the light.
const SHADOW_BOX = { middle: [2, 8, -14], wide: 172, high: 82, deep: 230 };
// The nearest things are close, the farthest is the ring's other side from far out.
const NEAR = 0.1;
const FAR = 6000;

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// The upright cards round the lamps, from rows [x, y, z, size, red, green, blue,
// strength]. A strength below 0 blinks.
function makeFlares(THREE, rows) {
  const flares = [];
  const glows = [];
  for (const [x, y, z, size, red, green, blue, strength] of rows) {
    flares.push(x, y, z, size);
    glows.push(red, green, blue, strength);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("flare", new THREE.InstancedBufferAttribute(new Float32Array(flares), 4));
  geometry.setAttribute("glow", new THREE.InstancedBufferAttribute(new Float32Array(glows), 4));
  geometry.instanceCount = rows.length;
  return geometry;
}

// From the station's metres into the picture that the key light sees.
function shadowMatrix(THREE) {
  const along = unit(KEY_WAY).map((value) => {
    return -value;
  });
  const [side, above] = acrossOf(along, [0, 1, 0]);
  const { middle, wide, high, deep } = SHADOW_BOX;
  const row = (way, size) => {
    const shift = way[0] * middle[0] + way[1] * middle[1] + way[2] * middle[2];
    return [way[0] / size, way[1] / size, way[2] / size, -shift / size];
  };
  return new THREE.Matrix4().set(...row(side, wide), ...row(above, high), ...row(along, deep), 0, 0, 0, 1);
}

// The lamps that shine on a mesh, the strongest first.
function lampsNear(sphere) {
  return LAMPS.map((lamp) => {
    const far = Math.hypot(lamp.at[0] - sphere.center.x, lamp.at[1] - sphere.center.y, lamp.at[2] - sphere.center.z);
    return { lamp, gap: far - sphere.radius - lamp.reach, far };
  }).filter(({ gap }) => {
    return gap < 0;
  }).sort((one, two) => {
    return one.far - two.far;
  }).map(({ lamp }) => {
    return lamp;
  });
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
  renderer.setClearColor(0x000001, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, NEAR, FAR);
  let isReduced = isMotionReduced === true;
  let isDestroyed = false;
  let seconds = 0;
  // Before anything is in the scene: nothing here has walls that need cutting.
  explorer.onReady({ THREE, scene, camera, renderer });
  await rest();

  const pictures = await paintPictures(THREE, renderer, quality);
  const [shadowWide, shadowHigh] = SHADOW_SIZES[quality];
  const shadowTarget = new THREE.WebGLRenderTarget(shadowWide, shadowHigh, { minFilter: 1003, magFilter: 1003 });
  const shared = {
    uEuropa: { value: pictures.europa.texture },
    uJupiter: { value: pictures.jupiter.texture },
    uDust: { value: pictures.dust.texture },
    uWear: { value: pictures.wear.texture },
    uShadow: { value: shadowTarget.texture },
    uShadowInto: { value: shadowMatrix(THREE) },
    uShadowCell: { value: new THREE.Vector2(1 / shadowWide, 1 / shadowHigh) },
    uSeconds: { value: 0 },
    uPixels: { value: 1 },
  };
  const shades = createShades(THREE, shared, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  // The station in groups, so that what is behind you isn't drawn.
  const flares = [];
  const shadowScene = new THREE.Scene();
  async function addGroup(build, { hasShadow = true, isLit = true, isLong = false } = {}) {
    const welder = createWelder(DETAILS[quality]);
    const lamps = build(welder);
    if (Array.isArray(lamps)) {
      flares.push(...lamps);
    }
    const geometry = welder.finish(THREE);
    let near = [];
    if (isLit) {
      near = lampsNear(geometry.boundingSphere);
    }
    const mesh = new THREE.Mesh(geometry, shades.metalFor(near, isLong));
    scene.add(mesh);
    if (hasShadow) {
      shadowScene.add(new THREE.Mesh(geometry, shades.shadow));
    }
    await rest();
  }
  // Low lights each group with its nearest few lamps only, so the start is a group
  // of its own and the long roof after it gets more.
  await addGroup(buildStart);
  await addGroup(buildRoute, { isLong: quality === "low" });
  await addGroup(buildMiddle);
  await addGroup(buildReach);
  await addGroup(buildEnd);
  await addGroup(buildHangar);
  await addGroup(buildHull, { isLong: true });
  await addGroup((welder) => {
    return buildBooms(welder).map((at) => {
      return [...at, 1.5, 1, 0.12, 0.1, 0.9];
    });
  }, { isLit: false });
  await addGroup(buildFarHull);
  await addGroup(buildHub, { isLit: false });
  await addGroup(buildRing, { hasShadow: false, isLit: false });
  await addGroup(buildWings, { hasShadow: false, isLit: false });
  await addGroup(buildKetch, { hasShadow: false, isLit: false });

  renderer.setRenderTarget(shadowTarget);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(shadowScene, camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000001, 1);
  await rest();

  // The soft shine of the lamps along the way.
  for (const { at, colour, strength, reach } of LAMPS) {
    // The reddish ones have no lamp of their own to be seen.
    if (at[2] < 44 && at[2] > -130 && reach > 12 && colour[0] < 1) {
      flares.push([...at, 3.4, ...colour, Math.min(strength, 6) * 0.05]);
    }
  }
  for (const [x, y, z] of [[-11.6, -3.4, -75], [-16.6, -1.2, -81.5], [-12.6, -2.8, -88], [-15.6, -0.4, -94.5], [-3.6, -1.6, 32.8], [-15.2, -2.6, 2], [-15.2, -2.6, -34], [-9.6, -3.6, -63], [-8.2, -2.6, -101]]) {
    flares.push([x, y, z, 1.5, 1, 0.12, 0.08, -1]);
  }

  // A mesh that is always in the picture, drawn at its place in the order.
  function addLight(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
  }
  // Last of the solid things, so that only what is left of the sky is painted.
  addLight(new THREE.SphereGeometry(1, 24, 16), shades.sky, 10);
  const stars = new THREE.Points(makeStars(THREE, quality), shades.stars);
  stars.frustumCulled = false;
  stars.renderOrder = -2;
  scene.add(stars);
  addLight(makeFlares(THREE, flares), shades.flares, 1);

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
      shadowTarget.dispose();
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
  // Its painted pictures are lost with the graphics.
  isGoneAfterLoss: true,
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, still: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      const height = floorAt(x, z, nearY);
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
