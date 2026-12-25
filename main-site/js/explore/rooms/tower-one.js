// Explore: the Tower of the first Destiny, all of it in one piece: the plaza over the
// Last City, the Hall of Guardians and the room before it, Traveler's Walk, Tower
// North with the Speaker's observatory, and the Hangar.
//
// No game is played here, so this place has no scene in js/play/. Its scene is made
// below by createRoom(), with the same doors as the scenes there, and `room` is what
// every room map has (see ../room-world.js). The rest of it:
//   tower-one-plan.js     measures, lamps, floors, and what can be seen from where
//   tower-one-parts.js    paints and small things that stand in many places
//   tower-one-plaza.js    the plaza with its kiosk, vaults and stalls
//   tower-one-gate.js     the right side of the plaza: the gate and the Cryptarch
//   tower-one-clutter.js  barrels, cables, desks and lamps that stand about
//   tower-one-spires.js   the pale tower, the spires and Traveler's Walk
//   tower-one-trees.js    the old trees with red leaves
//   tower-one-hall.js     the rooms under the Walk
//   tower-one-north.js    Tower North and the observatory
//   tower-one-hangar.js   the way down to the Hangar, the hall and the ships
//   tower-one-shell.js    what holds all of it up
//   tower-one-far.js      the City, the mountains and the Traveler
//   tower-one-shades.js   how everything is lit
//   tower-one-paint.js    the pictures of the sky, the City, the wear and the signs
// Its walls are put together by the welder of the Morning Star (spacewalk-welder.js).
// The finishing touches on each picture are Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { LAMPS, LEVELS, OBSERVATORY, RIGHT_LINE, SUN_WAY, alongLine, floorAt, isSeen, partAt, unit } from "./tower-one-plan.js";
import { acrossOf, createWelder } from "./spacewalk-welder.js";
import { buildGround, buildKiosk, buildPlanters, buildRail, buildStairwell, buildStalls, buildTransport, buildVaults } from "./tower-one-plaza.js";
import { buildBox, buildCentral, buildSpires, buildWalk } from "./tower-one-spires.js";
import { buildTrees, buildWalkTrees } from "./tower-one-trees.js";
import { buildCrucible, buildHall, buildHallThings } from "./tower-one-hall.js";
import { buildBearings, buildGallery, buildLattice, buildLeftFront, buildNorthRooms, buildObservatory, buildRing, buildStudy } from "./tower-one-north.js";
import { buildCult, buildHangar, buildHangarThings, buildNook, buildPassage, buildShips } from "./tower-one-hangar.js";
import { buildRightFront } from "./tower-one-gate.js";
import { buildLounge } from "./tower-one-lounge.js";
import { buildBacks, buildPad, buildPillar, buildUnderside } from "./tower-one-shell.js";
import { makeFar } from "./tower-one-far.js";
import { paintPictures } from "./tower-one-paint.js";
import { createShades } from "./tower-one-shades.js";

const EXPOSURE = 1;
const DETAILS = { high: 2, medium: 1, low: 0 };
const SHADOW_SIZES = { high: 4096, medium: 3072, low: 2048 };
// How many lamps may shine on one group of meshes.
const LAMP_LIMITS = { high: 12, medium: 10, low: 5 };
// What the picture of the shadows holds: its middle, and half its width, height and
// depth in metres, seen from the sun.
const SHADOW_BOX = { middle: [2, 6, -34], wide: 136, high: 84, deep: 180 };
const NEAR = 0.14;
const FAR = 16000;
// How the rings of the observatory turn: round the line between their two bearings
// (speed), within their own plane (spin), and how they stand at first.
const TURNS = [{ speed: 0.024, spin: 0, from: -0.16 }, { speed: -0.03, spin: 0.05, from: 0.3 }, { speed: 0, spin: 0.16, from: 0 }];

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

// From the Tower's metres into the picture that the sun sees.
function shadowMatrix(THREE) {
  const along = unit(SUN_WAY).map((value) => {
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

// The lamps of these parts that shine on a mesh, the nearest first.
function lampsNear(sphere, parts) {
  return LAMPS.filter(({ part }) => {
    return parts.includes(part);
  }).map((lamp) => {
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

// Every piece of the Tower: which group it is seen with (isSeen in the plan), what
// builds it, and the parts whose lamps shine on it.
const PIECES = [
  { group: "plaza", build: buildGround, lamps: ["plaza", "stairs"] },
  { group: "plaza", build: buildRail, lamps: [] },
  { group: "plaza", build: buildTransport, lamps: [] },
  { group: "plaza", build: buildPlanters, lamps: [] },
  { group: "plaza", build: buildKiosk, lamps: ["plaza"] },
  { group: "plaza", build: buildVaults, lamps: [] },
  { group: "plaza", build: buildStalls, lamps: ["plaza"] },
  { group: "stairs", build: buildStairwell, lamps: ["stairs", "hall"] },
  { group: "open", build: buildCentral, lamps: ["stairs"] },
  { group: "open", build: buildSpires, lamps: [] },
  { group: "open", build: buildBox, lamps: ["walk"] },
  { group: "open", build: buildWalk, lamps: ["walk"] },
  { group: "trees", build: buildTrees, lamps: [] },
  { group: "trees", build: buildWalkTrees, lamps: [] },
  { group: "hall", build: buildCrucible, lamps: ["hall"] },
  { group: "hall", build: buildHall, lamps: ["hall"] },
  { group: "hall", build: buildHallThings, lamps: ["hall"] },
  { group: "open", build: buildLeftFront, lamps: [] },
  { group: "north", build: buildNorthRooms, lamps: ["north"] },
  { group: "north", build: buildGallery, lamps: ["north"] },
  { group: "observatory", build: buildObservatory, lamps: ["observatory"] },
  { group: "observatory", build: buildStudy, lamps: ["observatory"] },
  { group: "observatory", build: buildBearings, lamps: ["observatory"] },
  { group: "observatory", build: buildLattice, lamps: [], hasShadow: false },
  {
    group: "open", lamps: [], build(welder) {
      return buildRightFront(welder, (share) => {
        return alongLine(RIGHT_LINE, share);
      });
    },
  },
  { group: "passage", build: buildPassage, lamps: ["passage"] },
  { group: "hangar", build: buildHangar, lamps: ["hangar"] },
  { group: "hangar", build: buildNook, lamps: ["hangar"] },
  { group: "hangar", build: buildCult, lamps: ["hangar"] },
  { group: "hangar", build: buildLounge, lamps: ["hangar"] },
  { group: "hangar", build: buildHangarThings, lamps: ["hangar"] },
  { group: "ships", build: buildShips, lamps: ["hangar"] },
  { group: "shell", build: buildUnderside, lamps: [] },
  { group: "shell", build: buildPillar, lamps: [], hasShadow: false },
  { group: "shell", build: buildBacks, lamps: [] },
  { group: "shell", build: buildPad, lamps: [], hasShadow: false },
];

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
  const shadowSize = SHADOW_SIZES[quality];
  const shadowTarget = new THREE.WebGLRenderTarget(shadowSize, shadowSize, { minFilter: 1003, magFilter: 1003 });
  const shared = {
    uSky: { value: pictures.sky },
    uCity: { value: pictures.city },
    uWear: { value: pictures.wear },
    uMarks: { value: pictures.marks },
    uShadow: { value: shadowTarget.texture },
    uShadowInto: { value: shadowMatrix(THREE) },
    uShadowCell: { value: new THREE.Vector2(1 / shadowSize, 1 / shadowSize) },
    uSeconds: { value: 0 },
  };
  const shades = createShades(THREE, shared, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  // The Tower in pieces, so that what can't be seen isn't drawn.
  const detail = DETAILS[quality];
  const flares = {};
  const groups = [];
  const shadowScene = new THREE.Scene();
  function addMesh(group, geometry, lamps) {
    const mesh = new THREE.Mesh(geometry, shades.solidFor(lampsNear(geometry.boundingSphere, lamps).slice(0, LAMP_LIMITS[quality])));
    scene.add(mesh);
    groups.push({ group, mesh });
    return mesh;
  }
  for (const { group, build, lamps, hasShadow = true } of PIECES) {
    const welder = createWelder(detail);
    const rows = build(welder);
    if (Array.isArray(rows)) {
      if (flares[group] === undefined) {
        flares[group] = [];
      }
      flares[group].push(...rows);
    }
    const geometry = welder.finish(THREE);
    addMesh(group, geometry, lamps);
    if (hasShadow) {
      shadowScene.add(new THREE.Mesh(geometry, shades.shadow));
    }
    await rest();
  }

  renderer.setRenderTarget(shadowTarget);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(shadowScene, camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000001, 1);
  await rest();

  // The rings over the pit, which turn.
  const rings = TURNS.map((turn, which) => {
    const welder = createWelder(detail);
    buildRing(welder, which);
    const geometry = welder.finish(THREE);
    const mesh = addMesh("observatory", geometry, []);
    mesh.material.dispose();
    mesh.material = shades.solidFor(LAMPS.filter(({ part }) => {
      return part === "observatory";
    }).slice(0, LAMP_LIMITS[quality]));
    mesh.position.set(OBSERVATORY.x, LEVELS.north + 7.6, OBSERVATORY.z);
    mesh.rotation.order = "YXZ";
    return mesh;
  });

  // A mesh that is always in the picture, drawn at its place in the order.
  function addLight(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  }
  // The sky comes after the Tower, so that only what is left of it is painted, but before
  // the mountains: those are so far away that both can have the same depth.
  groups.push({ group: "sky", mesh: addLight(new THREE.SphereGeometry(1, 24, 16), shades.sky, 4) });
  groups.push({ group: "sky", mesh: addLight(makeFar(THREE, detail), shades.far, 5) });
  for (const [group, rows] of Object.entries(flares)) {
    groups.push({ group, mesh: addLight(makeFlares(THREE, rows), shades.flares, 11) });
  }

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
    const { x, y, z } = camera.position;
    const part = partAt(x, y, z);
    for (let index = 0; index < groups.length; index += 1) {
      const { group, mesh } = groups[index];
      mesh.visible = isSeen(group, part, x, y, z);
    }
    for (let index = 0; index < rings.length; index += 1) {
      const { speed, spin, from } = TURNS[index];
      rings[index].rotation.y = Math.PI / 2;
      rings[index].rotation.z = seconds * speed + from;
      rings[index].rotation.x = seconds * spin;
    }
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
