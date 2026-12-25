// Explore: what Macrocosm needs besides the scene of the game: a calm moment
// with nobody home and all planets in their places, the floors, and the rest of
// the hall, after the pictures of the raid's own place. The game only looks
// towards the water; here you can turn round, look under the floor and go out.
// The fields of `room` are explained in ../room-world.js.
//
// Beside this file: macrocosm-plan.js (measures and floors), -haze.js (the haze,
// and walls that open), -kit.js (what the new parts are made with),
// -look.js (how the surfaces of the game change here), -walls.js,
// -gate.js, -below.js and -growths.js (the hall) and -outside.js.
import { buildBelow } from "./macrocosm-below.js";
import { buildGate } from "./macrocosm-gate.js";
import { buildGrowths } from "./macrocosm-growths.js";
import { createHaze } from "./macrocosm-haze.js";
import { createKit, findMaterials } from "./macrocosm-kit.js";
import { dressStone, hideGateLamps } from "./macrocosm-look.js";
import { buildOutside } from "./macrocosm-outside.js";
import { awayFromHall, floorAt } from "./macrocosm-plan.js";
import { buildWalls } from "./macrocosm-walls.js";

// Three places of a triangle, each with the planet that belongs there.
function triangleView(triangle, side) {
  const places = [0, 1, 2].map((corner) => {
    return { place: triangle * 3 + corner, planet: triangle * 3 + corner };
  });
  return { triangle, side, lieutenant: 0, places };
}

const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isParty: false,
  round: 0,
  rounds: 3,
  phase: "break",
  startsAt: null,
  timer: null,
  seats: [{ name: "You", isHuman: true, isYou: true, holding: null, station: 4 }],
  triangles: [triangleView(0, "L"), triangleView(1, "D"), triangleView(2, "L"), triangleView(3, "D")],
  centurions: 0,
  nextWaveAt: null,
  plates: [{ place: 12, planet: null }, { place: 13, planet: null }, { place: 14, planet: null }],
  insight: null,
  shift: null,
  lastShift: null,
  aligned: null,
  callouts: [],
  readyAt: 0,
  readyAwayAt: 450,
  hint: "start",
  results: [null, null, null],
};

const FILL_LIGHT = { sky: "#8fc8d4", ground: "#2f6a74", power: 4.8 };

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Builds what the game's scene doesn't have. It all hangs in the scene and is
// freed with it, so there is nothing left for dispose().
async function buildAll(parts) {
  const { THREE, scene, tools } = parts;
  const haze = createHaze(THREE, dressStone(findMaterials(scene, tools.textures)));
  if (haze.adapt(scene) < 8) {
    throw new Error("Macrocosm's haze has other words now: see HAZE_CODE in macrocosm-scene-room.js");
  }
  hideGateLamps(THREE, scene);
  await rest();
  const hall = new THREE.Group();
  const kit = createKit(parts);
  buildWalls(kit);
  await rest();
  buildGate(kit);
  buildBelow(kit);
  await rest();
  buildGrowths(kit);
  kit.finish(hall);
  // In the raid the haze itself seems to shine, so nothing is ever quite black.
  const { sky, ground, power } = FILL_LIGHT;
  const fill = new THREE.HemisphereLight(sky, ground, power);
  hall.add(fill);
  scene.add(hall);
  await rest();
  const outside = buildOutside(parts);
  scene.add(outside.group);
  haze.adapt(hall);
  haze.adapt(outside.group);
  Object.assign(tools.uniforms, haze.uniforms);
  return {
    update({ eye, view, delta }) {
      const away = awayFromHall(eye.x, eye.y, eye.z);
      haze.update({ eye, away, airShare: view.airShare, delta });
      outside.update(away);
      // Through an open wall the pale light of the outside comes in as well.
      fill.intensity = FILL_LIGHT.power * (1 + haze.uniforms.uOutside.value * 1.3);
    },
    dispose() {},
  };
}

export const room = {
  view: VIEW,
  // Behind everything hangs the haze itself.
  background: null,
  // Both the haze and the walls that open are its own: see macrocosm-haze.js.
  air: null,
  isGoneAfterLoss: false,
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      ground.kind = "none";
      const height = floorAt(x, z, nearY);
      if (height !== null) {
        ground.kind = "land";
        ground.height = height;
      }
      return ground;
    };
  },
  doorAt: null,
  build: buildAll,
  follow: null,
};
