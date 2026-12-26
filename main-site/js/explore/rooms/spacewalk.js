// Explore: the Morning Star, the station over Europa, on the way from the arena of
// Atraks to the hall where the station is held in the sky: corridors and the hall
// with the orange cylinder, an airlock, and then the long way outside, under the
// hull, past hanging drums, over two broad decks and along the white flank, until a
// wide mouth leads back in. The great double ring lies ahead, Europa beside it.
//
// No game is played here, so this place has no scene in js/play/. Its scene is
// made below by createRoom(), with the same doors as the scenes there, and `room`
// is what every room map has (see ../room-world.js). The rest of it:
//   spacewalk-plan.js       measures, lamps, and where one can stand
//   spacewalk-welder.js     how metal is put together
//   spacewalk-parts.js      decks, doors, ladders, crates: what stands in many places
//   spacewalk-hull.js       the hull, the arms with their panels, the heart
//   spacewalk-first.js      the lilac corridor and the orange hall
//   spacewalk-inside.js     the dark hall with the cylinder
//   spacewalk-corridors.js  the airlock
//   spacewalk-cream.js      the cream corridor between them
//   spacewalk-start.js      right outside: the deck with the dome, the bright catwalk
//   spacewalk-gallery.js    the gallery of pipes
//   spacewalk-drums.js      the drums, the red cage and the platforms on posts
//   spacewalk-decks.js      the two broad decks and the gap between them
//   spacewalk-flank.js      the corner, the white flank and the mouth
//   spacewalk-hangar.js     the white hall behind the mouth
//   spacewalk-rounds.js     the lock, the round hall and the violet way behind it
//   spacewalk-halls.js      the bright hall and the lilac one
//   spacewalk-rapture.js    the last hall, Rapture, with the great window
//   spacewalk-doors.js      the wide wheel doors, and mouldings many rooms share
//   spacewalk-ring.js       the ring, its wings and the Ketch
//   spacewalk-shades.js     how everything is lit
//   spacewalk-paint.js      the pictures of Europa, Jupiter, the dust and the wear
//   spacewalk-sky.js        the stars
// The finishing touches on each picture are Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { AIRLOCK, BEND_FROM, DECKS, KEY_WAY, LAMPS, ROOM_LAMPS, SHADOW_BOXES, floorAt, unit } from "./spacewalk-plan.js";
import { acrossOf, createWelder } from "./spacewalk-welder.js";
import { buildBooms, buildDress, buildFarHull, buildHub, buildHull } from "./spacewalk-hull.js";
import { buildFirst, buildOrange } from "./spacewalk-first.js";
import { buildHold } from "./spacewalk-inside.js";
import { buildAirlock, buildShell } from "./spacewalk-corridors.js";
import { buildCream } from "./spacewalk-cream.js";
import { buildCatwalk, buildStart } from "./spacewalk-start.js";
import { buildGallery } from "./spacewalk-gallery.js";
import { buildCageSide, buildDrums, buildPosts } from "./spacewalk-drums.js";
import { buildBroad, buildGap, buildSecondDeck, buildSideHull } from "./spacewalk-decks.js";
import { buildBeams, buildCorner, buildFlankStart, buildRosy } from "./spacewalk-flank.js";
import { buildWhiteHall } from "./spacewalk-hangar.js";
import { buildRoundRooms, buildVioletWay } from "./spacewalk-rounds.js";
import { buildCyanHall, buildLilacHall } from "./spacewalk-halls.js";
import { buildReactor } from "./spacewalk-rapture.js";
import { buildKetch, buildRing, buildWings } from "./spacewalk-ring.js";
import { paintPictures } from "./spacewalk-paint.js";
import { createShades } from "./spacewalk-shades.js";
import { makeStars } from "./spacewalk-sky.js";

const EXPOSURE = 1;
const DETAILS = { high: 2, medium: 1, low: 0 };
const SHADOW_SIZES = { high: [4096, 2048], medium: [2048, 1024], low: [1536, 768] };
// Nearer than this, in metres, a part of the way is drawn with all its details.
const FINE_REACH = { high: 75, medium: 60, low: 0 };
// Along the way the hull and the decks hide what lies far ahead, so from in here
// parts of the way beyond this reach are left out. What is on the hull's back can't
// be seen from here at all, only at the end, where the way runs along the flank.
const ALONG_WAY = [-22, 14, -14, 13, 262, -300];
const WAY_REACH = { high: 260, medium: 230, low: 120 };
const FLANK_START = -176;
// How near one has to be to see the last hall through its great window.
const WINDOW_REACH = 200;
// How near the small things on the hull are drawn finely.
const DRESS_FINE_REACH = { high: 100, medium: 80, low: 0 };
// How far off a phone still draws the small things on the hull.
const DRESS_REACH = 160;
// Rooms are drawn from this far outside their box, so that one sees in at the door.
const ROOM_MARGIN = 5;
// Boxes [left, right, bottom, top, front, back] with no way to look out: in them,
// nothing of the outside is drawn.
const SEALED = [
  [6.4, 80, -3, 10, 304.6, 246],
  [-5, 28, -3, 4, 304.6, 296],
  [56, 84, 7, 18, -274, -329],
  [50, 67, 7, 18, -329, -385],
  [35.6, 80.4, 6, 25.6, -385, -436],
];
// The rooms before the airlock are seen from one another through their doors.
const FIRST_ROOMS = [-5, 80, -3, 10, 304.6, 246];
// From here one sees the ring through the great window.
const WINDOW_VIEW = [35, 86, 5, 26.6, -380, -436];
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

// From the station's metres into one of the pictures that the key light sees.
function shadowMatrix(THREE, { middle, wide, high, deep }) {
  const along = unit(KEY_WAY).map((value) => {
    return -value;
  });
  const [side, above] = acrossOf(along, [0, 1, 0]);
  const row = (way, size) => {
    const shift = way[0] * middle[0] + way[1] * middle[1] + way[2] * middle[2];
    return [way[0] / size, way[1] / size, way[2] / size, -shift / size];
  };
  return new THREE.Matrix4().set(...row(side, wide), ...row(above, high), ...row(along, deep), 0, 0, 0, 1);
}

// Those of `lamps` that shine on a mesh round `center`, the nearest first.
function lampsNear(lamps, center, radius) {
  return lamps.map((lamp) => {
    const far = Math.hypot(lamp.at[0] - center.x, lamp.at[1] - center.y, lamp.at[2] - center.z);
    return { lamp, gap: far - radius - lamp.reach, far };
  }).filter(({ gap }) => {
    return gap < 0;
  }).sort((one, two) => {
    return one.far - two.far;
  }).map(({ lamp }) => {
    return lamp;
  });
}

// Whether a place lies in a box [left, right, bottom, top, front, back].
function isInBox({ x, y, z }, [left, right, bottom, top, front, back], margin = 0) {
  return x > left - margin && x < right + margin && y > bottom - margin && y < top + margin && z < front + margin && z > back - margin;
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
  const halves = ["front", "back"].map((name) => {
    const target = new THREE.WebGLRenderTarget(shadowWide, shadowHigh, { minFilter: 1003, magFilter: 1003 });
    return { target, texture: target.texture, matrix: shadowMatrix(THREE, SHADOW_BOXES[name]), scene: new THREE.Scene() };
  });
  const shared = {
    uEuropa: { value: pictures.europa.texture },
    uJupiter: { value: pictures.jupiter.texture },
    uDust: { value: pictures.dust.texture },
    uWear: { value: pictures.wear.texture },
    uShadowCell: { value: new THREE.Vector2(1 / shadowWide, 1 / shadowHigh) },
    uSeconds: { value: 0 },
    uPixels: { value: 1 },
  };
  const shades = createShades(THREE, shared, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  // The station in groups, so that what is behind you, far off or behind walls
  // isn't drawn, or only with few details.
  const flares = [];
  const parts = [];
  const casters = halves.map(({ matrix }) => {
    return shades.shadowThrough(matrix);
  });
  function weld(build, detail) {
    const welder = createWelder(detail);
    const lamps = build(welder);
    return { geometry: welder.finish(THREE), lamps };
  }
  // One group. `isWay` is a part of the way, with a plainer twin for far off;
  // `room` is the name of its own lamps, for what lies inside; `isFar` can be seen
  // from everywhere, `alsoFrom` is a box from which it shows through a door, and
  // beyond x = `outFrom` it shows through a window.
  async function addGroup(build, { isWay = false, room = null, air = null, fog = undefined, isFar = false, hasShadow = true, isLit = true, isLong = false, isDress = false, hasPlain = false, own = null, alsoFrom = null, outFrom = null } = {}) {
    const { geometry, lamps } = weld(build, DETAILS[quality]);
    if (Array.isArray(lamps)) {
      flares.push(...lamps);
    }
    const { center, radius } = geometry.boundingSphere;
    let near = [];
    if (room !== null) {
      near = ROOM_LAMPS[room];
    } else if (own !== null) {
      near = ROOM_LAMPS[own];
    } else if (isLit) {
      near = lampsNear(LAMPS, center, radius);
    }
    let half = halves[0];
    if (center.z < SHADOW_BOXES.border) {
      half = halves[1];
    }
    let shadow = half;
    if (room !== null) {
      shadow = null;
    }
    const material = shades.metalFor(near, { isLong, shadow, air, fog });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    geometry.computeBoundingBox();
    const part = { mesh, plain: null, isRoom: room !== null && !isWay, isWay, isFar, isDress, alsoFrom, outFrom, box: geometry.boundingBox };
    if ((isWay || hasPlain) && DETAILS[quality] > 0) {
      await rest();
      part.plain = new THREE.Mesh(weld(build, 0).geometry, material);
      scene.add(part.plain);
    }
    parts.push(part);
    if (hasShadow && room === null) {
      halves.forEach(({ scene: caught }, index) => {
        const isHere = (index === 0 && part.box.max.z > SHADOW_BOXES.border - 30) || (index === 1 && part.box.min.z < SHADOW_BOXES.border + 30);
        if (isHere) {
          caught.add(new THREE.Mesh(geometry, casters[index]));
        }
      });
    }
    await rest();
    return mesh;
  }
  const isLong = quality === "low";
  await addGroup(buildFirst, { room: "first", air: [0.075, 0.06, 0.12], fog: [0.24, 0.18, 0.4, 0.016], alsoFrom: FIRST_ROOMS });
  await addGroup(buildOrange, { room: "orange", air: [0.05, 0.036, 0.03], isLong: true, alsoFrom: FIRST_ROOMS });
  await addGroup(buildCream, { room: "cream", air: [0.07, 0.063, 0.06], isLong: true, alsoFrom: SEALED[0] });
  await addGroup(buildHold, { room: "cylinder", air: [0.022, 0.028, 0.03], isLong: true, alsoFrom: FIRST_ROOMS });
  await addGroup(buildAirlock, { isWay: true, room: "airlock", air: [0.034, 0.027, 0.028], alsoFrom: [5, 22, -3, 10, 262, 246] });
  await addGroup(buildShell, { isWay: true });
  await addGroup(buildStart, { isWay: true, isLong });
  await addGroup(buildCatwalk, { isWay: true, isLong });
  await addGroup(buildGallery, { isWay: true, isLong });
  await addGroup(buildDrums, { isWay: true, isLong });
  await addGroup(buildCageSide, { isWay: true });
  await addGroup(buildPosts, { isWay: true, isLong });
  await addGroup(buildBroad, { isWay: true, isLong });
  await addGroup(buildGap, { isWay: true });
  await addGroup(buildSecondDeck, { isWay: true, isLong });
  await addGroup(buildSideHull, { isLong });
  await addGroup(buildCorner, { isWay: true });
  await addGroup(buildFlankStart, { isWay: true, isLong });
  await addGroup(buildBeams, { isWay: true });
  await addGroup(buildRosy, { isWay: true, isLong });
  await addGroup(buildWhiteHall, { isWay: true, room: "hall", air: [0.016, 0.024, 0.025], isLong, alsoFrom: [55, 84, 7, 18, -272, -306] });
  // Each room at the end is seen from the next ones too, through its doors.
  await addGroup(buildRoundRooms, { room: "round", air: [0.1, 0.098, 0.105], fog: [0.2, 0.2, 0.21, 0.006], alsoFrom: [2, 84, 1, 25, -272, -330] });
  await addGroup(buildVioletWay, { room: "violet", air: [0.045, 0.025, 0.12], fog: [0.09, 0.03, 0.34, 0.016], isLong, alsoFrom: [48, 84, 6, 26, -274, -436] });
  await addGroup(buildCyanHall, { room: "cyan", air: [0.08, 0.13, 0.14], fog: [0.22, 0.56, 0.58, 0.017], isLong, alsoFrom: [46, 72, 6, 26, -304, -436] });
  await addGroup(buildLilacHall, { room: "lilac", air: [0.075, 0.055, 0.13], fog: [0.26, 0.17, 0.48, 0.012], isLong, alsoFrom: [35.6, 80.4, 6, 26, -304, -436] });
  await addGroup(buildReactor, { room: "reactor", air: [0.05, 0.035, 0.05], fog: [0.4, 0.29, 0.38, 0.008], isLong, alsoFrom: [50, 67, 7, 18, -304, -385], outFrom: 86 });
  // A phone counts fewer lamps on each part, so there the hull comes in shorter ones:
  // the belly over the way keeps the lamps that make it shine.
  let hullEnds = [300, 126, -37, BEND_FROM, -447];
  if (isLong) {
    hullEnds = [300, 190, 126, 50, -37, -110, BEND_FROM, -447];
  }
  for (let index = 0; index < hullEnds.length - 1; index += 1) {
    const [front, back] = [hullEnds[index], hullEnds[index + 1]];
    await addGroup((welder) => {
      buildHull(welder, front, back);
    }, { isLong: true });
    await addGroup((welder) => {
      buildDress(welder, front, back);
    }, { isWay: true, isLit: false, isDress: true });
  }
  await addGroup((welder) => {
    return buildBooms(welder).map((at) => {
      return [...at, 1.5, 1, 0.12, 0.1, 0.9];
    });
  }, { isLit: false, hasPlain: true });
  await addGroup(buildFarHull, { hasPlain: true });
  await addGroup(buildHub, { isLit: false, isFar: true });
  await addGroup(buildRing, { hasShadow: false, isLit: false, isFar: true });
  await addGroup(buildWings, { hasShadow: false, isLit: false, isFar: true });
  await addGroup(buildKetch, { hasShadow: false, own: "ketch" });

  for (const half of halves) {
    renderer.setRenderTarget(half.target);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(half.scene, camera);
  }
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000001, 1);
  await rest();

  // The soft shine of the lamps along the way.
  for (const { at, colour, strength, reach } of LAMPS) {
    // The reddish ones have no lamp of their own to be seen.
    if (at[2] < 226 && reach > 10 && colour[0] < 1) {
      flares.push([...at, 3.4, ...colour, Math.min(strength, 6) * 0.05]);
    }
  }
  // Red lights that blink at the ends of girders and decks.
  for (const [name, { box: [left, , , back, height] }] of Object.entries(DECKS)) {
    if (name !== "table" && name !== "step") {
      flares.push([left - 0.1, height + 0.1, back + 0.4, 1.4, 1, 0.12, 0.08, -1]);
    }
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

  // Shows what can be seen from where the camera is: rooms from in or near them,
  // the outside unless one is shut in, and each part of the way in the right twin.
  function choose() {
    const eye = camera.position;
    const isShutIn = SEALED.some((box) => {
      return isInBox(eye, box);
    });
    const canSeeOut = isInBox(eye, WINDOW_VIEW);
    const isOnWay = isInBox(eye, ALONG_WAY);
    // Through the open airlock one sees the room behind it.
    const isAtDoor = isInBox(eye, [-7, 7, -4, 6, AIRLOCK.back, 196]);
    for (const { mesh, plain, isRoom, isWay, isFar, isDress, alsoFrom, outFrom, box } of parts) {
      const isBeforeWindow = outFrom !== null && eye.x > outFrom && box.distanceToPoint(eye) < WINDOW_REACH;
      const isThroughDoor = isBeforeWindow || (alsoFrom !== null && isInBox(eye, alsoFrom));
      if (isRoom) {
        const isNear = isInBox(eye, [box.min.x, box.max.x, box.min.y, box.max.y, box.max.z, box.min.z], ROOM_MARGIN);
        mesh.visible = isNear || isThroughDoor || (isAtDoor && box.max.z > 0);
        continue;
      }
      let isShown = !isShutIn || isThroughDoor || (canSeeOut && isFar);
      if (isOnWay && isWay && box.distanceToPoint(eye) > WAY_REACH[quality]) {
        isShown = false;
      }
      const isHidden = isOnWay && isDress && eye.z > FLANK_START;
      const isTooSmall = isDress && box.distanceToPoint(eye) > DRESS_REACH;
      if ((isHidden || isTooSmall) && quality === "low") {
        isShown = false;
      }
      let isFine = true;
      if (plain !== null) {
        let reach = FINE_REACH[quality];
        if (isDress) {
          reach = DRESS_FINE_REACH[quality];
        }
        isFine = !isHidden && box.distanceToPoint(eye) < reach;
        plain.visible = isShown && !isFine;
      }
      mesh.visible = isShown && isFine;
    }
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
    choose();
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
      for (const { target } of halves) {
        target.dispose();
      }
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
