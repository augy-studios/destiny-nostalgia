// Explore: the Tower of Destiny 2, all of it in one piece: the Courtyard over the Last
// City, the Bazaar, the Hangar, the Annex with Ada-1's forge, the ways between them, and
// the great wall that carries it.
//
// No game is played here, so this place has no scene in js/play/. Its scene is made
// below by createRoom(), with the same doors as the scenes there, and `room` is what
// every room map has (see ../room-world.js). The rest of it:
//   tower-two-plan.js     measures, lamps, floors, and what can be seen from where
//   tower-two-parts.js    walls, lamps and signs that many places use
//   tower-two-paints.js   the paints, and tower-two-things.js ferns, ivy, crates, stairs
//   tower-two-tree.js     the trees
//   tower-two-corner.js   the corner with the old tree, and the red tent
//   tower-two-old.js      the ruin of the old Tower on the wall (-old-plan.js its measures,
//                         -old-way.js the way through it to the old Tower itself)
//   tower-two-court.js    the floor of the Courtyard, the bridge and Zavala's balcony
//   tower-two-court-monument.js the two tall blades over the way into the garden
//   tower-two-court-garden.js   the sunken garden, its hedges and the footbridge
//   tower-two-court-gallery.js  the front of the gallery with the gilt figure
//   tower-two-court-deck.js     the deck where Shaxx stands
//   tower-two-court-service.js  the narrow walk from there to the inner yard
//                         (-court-plan.js their measures, -court-parts.js hedges and tubs,
//                         -court-shades.js their stones and floors)
//   tower-two-west.js     the rooms of the gallery and what is on its roof, Banshee-44
//   tower-two-east.js     the bay of Rahool and Tess, and the level above it
//   tower-two-bazaar.js   the Bazaar's street, tables, garden and Ikora's place, with
//                         -bazaar-wall.js (great wall, covered hall), -bazaar-gate.js (the
//                         gatehouse), -bazaar-yard.js (the second yard and the red hall),
//                         -bazaar-side.js (the side yard with the way down), and what all
//                         of them use in -bazaar-parts.js and -bazaar-shades.js
//   tower-two-houses.js   the houses round the Bazaar and the red rail over them
//   tower-two-street.js   the inner yard, and tower-two-walk.js the tunnel to the Bazaar
//   tower-two-annex-plan.js     the measures, lamps and floors of the Annex, with
//                               -parts.js for what its rooms have in common
//   tower-two-annex-down.js     the way down to it from the Bazaar
//   tower-two-annex-road.js     its road, the tiled hall and the way to Ada-1
//   tower-two-annex-passages.js the blue and the teal passage
//   tower-two-annex.js          the big hall with the lift deck, open to the City
//   tower-two-annex-shell.js    the Annex from outside
//   tower-two-works.js    the Drifter's machine hall and the kitchen beside the big hall
//   tower-two-forge.js    Ada-1's room
//   tower-two-climb-plan.js     the measures, lamps and floors of the climb from the Hangar
//                               to the Courtyard, with -climb-parts.js for its steps
//   tower-two-climb-shaft.js    the shaft with the open steps
//   tower-two-climb-loft.js     the upper hall with the balcony
//   tower-two-climb-rise.js     the teal stairs and the dark place at their head
//   tower-two-climb-way.js      the road in the open and the broad steps to the Courtyard
//   tower-two-hangar.js   the Hangar (its other files are named there), and
//                         tower-two-ships.js the ships in it
//   tower-two-crew.js     Saint-14's corner and the covered ship in the Hangar
//   tower-two-clutter.js  bottles, cables, racks and crates in all of these
//   tower-two-wall.js     what holds all of it up
//   tower-two-far.js      the land, the mountains and the Traveler, and tower-two-far-city.js
//                         the houses of the City and the far part of the wall
//   tower-two-light.js    where the light of the sky and of the lamps gets to
//   tower-two-shades.js   how everything is lit and what it is made of; each area adds its
//                         own kinds (-court-shades.js, -hangar-shades.js, -bazaar-shades.js)
//   tower-two-paint.js    the pictures of the sky, the City, the wear and the signs
// Its walls are put together by the welder in tower-two-welder.js.
// The finishing touches on each picture are Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { AGES, LAMPS, MIST, SUN_WAY, floorAt, isLeftOut, isSeen, partAt, unit } from "./tower-two-plan.js";
import { acrossOf, createWelder } from "./tower-two-welder.js";
import { buildBridge, buildEdge, buildFloor } from "./tower-two-court.js";
import { buildMonument } from "./tower-two-court-monument.js";
import { buildGarden, buildGardenPlants } from "./tower-two-court-garden.js";
import { buildGalleryFront } from "./tower-two-court-gallery.js";
import { buildDeck } from "./tower-two-court-deck.js";
import { buildService } from "./tower-two-court-service.js";
import { buildCorner, buildTent } from "./tower-two-corner.js";
import { buildOldTower } from "./tower-two-old.js";
import { buildBanshee, buildGalleryRoof, buildGalleryRooms, buildWay } from "./tower-two-west.js";
import { buildBay, buildNorthSides, buildTier } from "./tower-two-east.js";
import { buildBazaarGarden, buildIkora, buildSquare, buildStreetThings, buildTables } from "./tower-two-bazaar.js";
import { buildHall, buildLeaningWall } from "./tower-two-bazaar-wall.js";
import { buildGateEast, buildGateRoom, buildGateWest, buildLowHouses } from "./tower-two-bazaar-gate.js";
import { buildMonarchy, buildYardBlock, buildYardFloor } from "./tower-two-bazaar-yard.js";
import { buildSeats, buildSideYard } from "./tower-two-bazaar-side.js";
import { buildBlock, buildHouses, buildRail } from "./tower-two-houses.js";
import { buildFoyer } from "./tower-two-street.js";
import { buildLane } from "./tower-two-walk.js";
import { buildCourtClutter } from "./tower-two-clutter.js";
import { buildLongWay, buildWayDown } from "./tower-two-annex-down.js";
import { buildAnnexHall, buildAnnexSides } from "./tower-two-annex.js";
import { buildBluePassage, buildTealPassage } from "./tower-two-annex-passages.js";
import { buildAdaWay, buildRoad, buildTiledHall } from "./tower-two-annex-road.js";
import { buildAnnexShell } from "./tower-two-annex-shell.js";
import { buildKitchen, buildWorks } from "./tower-two-works.js";
import { buildForgeRoom, buildForgeStage } from "./tower-two-forge.js";
import { buildShaft } from "./tower-two-climb-shaft.js";
import { buildLoft, buildLoftYard } from "./tower-two-climb-loft.js";
import { buildCover, buildTealStairs } from "./tower-two-climb-rise.js";
import { buildOpenWay } from "./tower-two-climb-way.js";
import { buildHangarFloor, buildHangarWalls } from "./tower-two-hangar.js";
import { makeDoorGlare } from "./tower-two-hangar-glare.js";
import { buildAprons } from "./tower-two-hangar-apron.js";
import { buildHangarFrame } from "./tower-two-hangar-roof.js";
import { buildHangarCrew, buildHangarWest } from "./tower-two-hangar-west.js";
import { buildHangarEast } from "./tower-two-hangar-east.js";
import { buildDarkShip, buildGrayPigeon, buildLongShip, buildWhiteShip } from "./tower-two-ships.js";
import { buildCrewEast } from "./tower-two-crew.js";
import { buildEastShells, buildNearWall, buildWestShells } from "./tower-two-wall.js";
import { buildWorksOnWall } from "./tower-two-wall-works.js";
import { makeFar } from "./tower-two-far.js";
import { createLightGrid } from "./tower-two-light.js";
import { paintPictures } from "./tower-two-paint.js";
import { createShades } from "./tower-two-shades.js";

const EXPOSURE = 1;
const DETAILS = { high: 2, medium: 1, low: 0 };
const SHADOW_SIZES = { high: 4096, medium: 3072, low: 2048 };
// How far one looks for the sky, in metres, when the light is worked out.
const SKY_STEPS = { high: 28, medium: 24, low: 14 };
// How many lamps show from which side the light comes, for one group of meshes.
const LAMP_LIMITS = { high: 12, medium: 10, low: 5 };
// What the picture of the shadows holds: its middle, and half its width, height and
// depth in metres, seen from the sun.
const SHADOW_BOX = { middle: [8, 0, -8], wide: 160, high: 92, deep: 210 };
const NEAR = 0.14;
const FAR = 16000;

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

// How thick the air is in a room, from the first of its parts.
function mistOf(parts) {
  if (parts.length === 0 || MIST[parts[0]] === undefined) {
    return 0;
  }
  return MIST[parts[0]];
}

// How dirty the walls and floors of a room are. Ada-1 keeps hers clean.
function ageOf(parts, group) {
  const age = AGES[parts[0]];
  if (age !== undefined) {
    return age;
  }
  if (group === "ships") {
    return 0.3;
  }
  return 0.56;
}

// Every piece of the Tower: which group it is seen with (isSeen in the plan), what
// builds it, and the parts whose lamps shine on it. `leaves` says when it may be left out
// for an eye far outside (isLeftOut in the plan).
const PIECES = [
  { group: "court", build: buildFloor, lamps: [] },
  { group: "court", build: buildBridge, lamps: [] },
  { group: "court", build: buildEdge, lamps: [] },
  { group: "court", build: buildCorner, lamps: [], leaves: "behind" },
  { group: "court", build: buildGalleryRooms, lamps: ["gallery"], leaves: "far" },
  { group: "court", build: buildGalleryRoof, lamps: [] },
  { group: "court", build: buildWay, lamps: ["way", "gallery"], leaves: "far" },
  { group: "court", build: buildBanshee, lamps: ["banshee"], leaves: "far" },
  { group: "court", build: buildGalleryFront, lamps: ["gallery"], leaves: "behind" },
  { group: "court", build: buildMonument, lamps: [] },
  { group: "court", build: buildGarden, lamps: [], leaves: "behind" },
  { group: "court", build: buildGardenPlants, lamps: [], leaves: "far" },
  { group: "court", build: buildDeck, lamps: ["shaxx"], leaves: "behind" },
  { group: "court", build: buildService, lamps: ["service"], leaves: "far" },
  { group: "court", build: buildBay, lamps: ["bay"], leaves: "far" },
  { group: "court", build: buildTier, lamps: [] },
  { group: "court", build: buildTent, lamps: ["gallery"], leaves: "far" },
  { group: "wall", build: buildOldTower, lamps: [], hasShadow: false },
  { group: "court", build: buildNorthSides, lamps: [] },
  { group: "bazaar", build: buildSquare, lamps: ["bazaar"] },
  { group: "bazaar", build: buildTables, lamps: ["bazaar"], leaves: "far" },
  { group: "bazaar", build: buildBazaarGarden, lamps: [], leaves: "behind" },
  { group: "bazaar", build: buildIkora, lamps: ["bazaar"], leaves: "behind" },
  { group: "bazaar", build: buildLeaningWall, lamps: ["bazaar"] },
  { group: "bazaar", build: buildStreetThings, lamps: [], leaves: "far" },
  { group: "bazaar", build: buildBlock, lamps: ["bazaar"] },
  { group: "bazaar", build: buildHouses, lamps: ["bazaar"] },
  { group: "bazaar", build: buildRail, lamps: [] },
  { group: "bazaar", build: buildGateEast, lamps: ["bazaar"], leaves: "behind" },
  { group: "bazaar", build: buildLowHouses, lamps: [] },
  { group: "bazaar", build: buildSeats, lamps: ["side"], leaves: "far" },
  { group: "foyer", build: buildFoyer, lamps: ["foyer"], leaves: "far" },
  { group: "foyer", build: buildLane, lamps: ["lane"], leaves: "far" },
  { group: "bazaar", build: buildHall, lamps: ["lane"], leaves: "far" },
  { group: "yard", build: buildGateRoom, lamps: ["gate"], leaves: "far" },
  { group: "yard", build: buildGateWest, lamps: ["yard"], leaves: "behind" },
  { group: "yard", build: buildYardBlock, lamps: ["yard"] },
  { group: "yard", build: buildYardFloor, lamps: ["yard", "monarchy"], leaves: "behind" },
  { group: "yard", build: buildMonarchy, lamps: ["monarchy"], leaves: "behind" },
  { group: "yard", build: buildSideYard, lamps: ["side"], leaves: "far" },
  { group: "down", build: buildWayDown, lamps: ["down"], hasShadow: false },
  { group: "down", build: buildLongWay, lamps: ["down"], hasShadow: false },
  { group: "road", build: buildRoad, lamps: ["road"], hasShadow: false },
  { group: "tiles", build: buildTiledHall, lamps: ["tiles"], hasShadow: false },
  { group: "tiles", build: buildAdaWay, lamps: ["tiles"], hasShadow: false },
  { group: "blue", build: buildBluePassage, lamps: ["blue"], hasShadow: false },
  { group: "teal", build: buildTealPassage, lamps: ["teal"], hasShadow: false },
  { group: "annex", build: buildAnnexHall, lamps: ["annex"] },
  { group: "annex", build: buildAnnexSides, lamps: ["annex"], leaves: "far" },
  { group: "drifter", build: buildKitchen, lamps: ["drifter"], hasShadow: false },
  { group: "works", build: buildWorks, lamps: ["works"], hasShadow: false },
  { group: "forge", build: buildForgeRoom, lamps: ["forge"], hasShadow: false },
  { group: "forge", build: buildForgeStage, lamps: ["forge"], hasShadow: false },
  { group: "court", build: buildOpenWay, lamps: ["road"], leaves: "behind" },
  { group: "rise", build: buildCover, lamps: ["rise", "road"], hasShadow: false },
  { group: "rise", build: buildTealStairs, lamps: ["rise"], hasShadow: false },
  { group: "loft", build: buildLoftYard, lamps: ["loft"], hasShadow: false },
  { group: "loft", build: buildLoft, lamps: ["loft"], hasShadow: false },
  { group: "shaft", build: buildShaft, lamps: ["shaft"], hasShadow: false },
  { group: "hangar", build: buildHangarFloor, lamps: ["hangar"], hasShadow: false },
  { group: "hangar", build: buildHangarWalls, lamps: ["hangar"] },
  { group: "hangar", build: buildAprons, lamps: ["hangar"] },
  { group: "hangar", build: buildHangarFrame, lamps: ["hangar"], hasShadow: false },
  { group: "hangar", build: buildHangarWest, lamps: ["hangar"], hasShadow: false, leaves: "far" },
  { group: "hangar", build: buildHangarCrew, lamps: ["hangar"], hasShadow: false, leaves: "far" },
  { group: "hangar", build: buildHangarEast, lamps: ["hangar"], hasShadow: false, leaves: "far" },
  { group: "hangar", build: buildCrewEast, lamps: ["hangar"], hasShadow: false, leaves: "far" },
  { group: "ships", build: buildDarkShip, lamps: ["hangar"], hasShadow: false },
  { group: "ships", build: buildGrayPigeon, lamps: ["hangar"], hasShadow: false },
  { group: "ships", build: buildLongShip, lamps: ["hangar"], hasShadow: false },
  { group: "ships", build: buildWhiteShip, lamps: ["hangar"] },
  { group: "court", build: buildCourtClutter, lamps: [], leaves: "far" },
  { group: "wall", build: buildNearWall, lamps: [], hasShadow: false },
  { group: "wall", build: buildWorksOnWall, lamps: [], hasShadow: false },
  { group: "wall", build: buildWestShells, lamps: [] },
  { group: "wall", build: buildAnnexShell, lamps: [] },
  { group: "wall", build: buildEastShells, lamps: [] },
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
    uGrid: { value: null },
  };
  const shades = createShades(THREE, shared, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  await rest();

  // The Tower in pieces, so that what can't be seen isn't drawn.
  const detail = DETAILS[quality];
  const flares = {};
  const groups = [];
  const shadowScene = new THREE.Scene();
  const lightGrid = createLightGrid();
  function addMesh(group, geometry, lamps, leaves) {
    const mesh = new THREE.Mesh(geometry, shades.solidFor(lampsNear(geometry.boundingSphere, lamps).slice(0, LAMP_LIMITS[quality]), mistOf(lamps), ageOf(lamps, group)));
    scene.add(mesh);
    groups.push({ group, mesh, leaves });
    return mesh;
  }
  for (const { group, build, lamps, leaves, hasShadow = true } of PIECES) {
    const welder = createWelder(detail);
    const rows = build(welder);
    if (Array.isArray(rows)) {
      if (flares[group] === undefined) {
        flares[group] = [];
      }
      flares[group].push(...rows);
    }
    const geometry = welder.finish(THREE);
    addMesh(group, geometry, lamps, leaves);
    lightGrid.add(geometry);
    if (hasShadow) {
      shadowScene.add(new THREE.Mesh(geometry, shades.shadow));
    }
    await rest();
  }

  // Every lamp lights what is round it, the small ones as well as those of the plan.
  const small = Object.values(flares).flat().map(([x, y, z, size, red, green, blue, strength]) => {
    return { at: [x, y, z], reach: 2.6 + Math.min(size, 3) * 1.7, colour: [red, green, blue], strength: Math.min(Math.abs(strength), 1.4) * 2.2 };
  });
  const lightPicture = await lightGrid.finish(THREE, [...LAMPS, ...small], SKY_STEPS[quality], rest);
  shared.uGrid.value = lightPicture;

  renderer.setRenderTarget(shadowTarget);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(shadowScene, camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000001, 1);
  await rest();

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
  groups.push({ group: "glare", mesh: addLight(makeDoorGlare(THREE, detail), shades.glare, 10) });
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
      const { group, mesh, leaves } = groups[index];
      mesh.visible = isSeen(group, part, x, y, z) && !isLeftOut(leaves, x, y, z, detail);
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
      lightPicture.dispose();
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
