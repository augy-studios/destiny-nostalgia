// Explore: Clarity Control, deep in the Deep Stone Crypt on Europa, and the
// Morning Star, the space station high above it. Four pods in the hall lead up,
// four on the station lead down again.
//
// No game is played here, so this place has no scene in js/play/. Its scene is
// made below by createRoom(), with the same doors as the scenes there, and `room`
// is what every room map has (see ../room-world.js). The rest of it:
//   atraks-plan.js      measures, where one can stand, and the pods as doors
//   atraks-zones.js     the lamps and the air of each room
//   atraks-builder.js   how walls and things are put together
//   atraks-paints.js    what they are made of
//   atraks-pictures.js  murals, signs and screens
//   atraks-shades.js    how everything is lit
//   atraks-smoke.js     smoke, steam, shafts of light and dust
//   atraks-sky.js       the two skies
//   atraks-things.js    consoles, crates, pods, railings
//   atraks-heaps.js     heaps, tanks, benches, scanners, coils, wrecks
//   atraks-hall.js, -entry.js, -lab.js, -ring.js, -cave.js, -shaft.js, -ice.js   the crypt
//   atraks-sides.js, -yellow.js, -red.js                                its two side rooms
//   atraks-station.js, -stage.js, -lifts.js, -balconies.js            the hall of the station
//   atraks-wings.js, -walk.js, -locks.js, -hull.js                    its other rooms, and outside
//   atraks-pods.js, -ride.js, -ride-path.js, -ride-sky.js, -ride-tube.js   the pods
// The soft glow over each picture is Explore's own (../finish.js).
import { canUseWebGl2, loadThree } from "../../play/verity-scene-common.js";
import { createBuilder } from "./atraks-builder.js";
import { buildCave, buildCaveMist } from "./atraks-cave.js";
import { buildEntry } from "./atraks-entry.js";
import { buildHall, buildHallLights } from "./atraks-hall.js";
import { buildHull } from "./atraks-hull.js";
import { buildIce } from "./atraks-ice.js";
import { buildControl, buildLab, buildLabMist } from "./atraks-lab.js";
import { paintPictures } from "./atraks-pictures.js";
import { CRYPT, STATION, cryptFloorAt, isRideArea, podAt, stationFloorAt } from "./atraks-plan.js";
import { podFloorAt } from "./atraks-ride-path.js";
import { buildRed, buildRedMist } from "./atraks-red.js";
import { createPodRide } from "./atraks-ride.js";
import { createShades } from "./atraks-shades.js";
import { HAZE, createSmoke } from "./atraks-smoke.js";
import { buildShaft, buildShaftMist } from "./atraks-shaft.js";
import { skyShade } from "./atraks-sky.js";
import { buildStation, buildStationMist } from "./atraks-station.js";
import { buildWing } from "./atraks-wings.js";
import { buildYellow, buildYellowMist } from "./atraks-yellow.js";
import { ZONES } from "./atraks-zones.js";

const EXPOSURE = 1;
const DETAILS = { low: 0.35, medium: 0.62, high: 1 };

// Every room: its light, its area and who builds it.
const ROOMS = [
  { zone: "hall", area: CRYPT, build: buildHall },
  { zone: "lab", area: CRYPT, build: buildLab },
  { zone: "control", area: CRYPT, build: buildControl },
  { zone: "entry", area: CRYPT, build: buildEntry },
  { zone: "red", area: CRYPT, build: buildRed },
  { zone: "yellow", area: CRYPT, build: buildYellow },
  { zone: "cave", area: CRYPT, build: buildCave },
  { zone: "shaft", area: CRYPT, build: buildShaft },
  { zone: "ice", area: CRYPT, build: buildIce },
  { zone: "station", area: STATION, build: buildStation },
  { zone: "wingEast", area: STATION, build(set) { buildWing(set, false); } },
  { zone: "wingWest", area: STATION, build(set) { buildWing(set, true); } },
  { zone: "outside", area: STATION, build: buildHull },
];
// Lit clouds: each { at, size, light } (light as a colour), and how much it drifts.
const MIST = [[buildHallLights, buildRedMist, buildYellowMist, buildLabMist, buildCaveMist, buildShaftMist], [buildStationMist]];

// A moment for the page between two pieces of work.
function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// All clouds of an area as cards that face the eye.
function makeMist(THREE, clouds) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("cloud", new THREE.InstancedBufferAttribute(new Float32Array(clouds.flatMap(({ at, size }) => { return [...at, size]; })), 4));
  geometry.setAttribute("light", new THREE.InstancedBufferAttribute(new Float32Array(clouds.flatMap(({ light, drift = 1 }) => { return [...light, drift]; })), 4));
  geometry.instanceCount = clouds.length;
  return geometry;
}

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
  let seconds = 0;
  let area = CRYPT;
  // Before anything is in the scene: walls here are only seen from inside, so that
  // the rooms lie open for whoever looks in, and nothing needs cutting.
  explorer.onReady({ THREE, scene, camera, renderer });
  await rest();

  const pictures = paintPictures(THREE, quality);
  await rest();
  const shared = {
    uSheet: { value: pictures.sheet },
    uGrain: { value: pictures.grain },
    uSeconds: { value: 0 },
    uBrightness: { value: 1 },
    uAirPart: { value: 1 },
  };
  const shades = createShades(THREE, renderer, shared, quality);
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  const skies = [];
  const halves = [new THREE.Group(), new THREE.Group()];
  const casters = [[], []];
  const mists = [];
  const smokes = [];

  for (const { zone, area: own, build } of ROOMS) {
    const detail = DETAILS[quality];
    const set = { solid: createBuilder(detail), marks: createBuilder(detail) };
    build(set);
    const { solid, marks, uniforms } = shades.zone(ZONES[zone], HAZE[own]);
    const mesh = new THREE.Mesh(set.solid.build(THREE), solid);
    halves[own].add(mesh);
    if (!set.marks.isEmpty()) {
      const drawn = new THREE.Mesh(set.marks.build(THREE), marks);
      drawn.renderOrder = 2;
      halves[own].add(drawn);
    }
    if (ZONES[zone].shadow !== null) {
      casters[own].push({ shadow: ZONES[zone].shadow, uniforms, meshes: [mesh] });
    }
    await rest();
  }
  halves.forEach((half, index) => {
    shades.castShadows(casters[index]);
    const sky = skyShade(THREE, shared, index === STATION);
    skies.push(sky);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), sky);
    dome.renderOrder = 1;
    const clouds = MIST[index].flatMap((list) => { return list(); });
    const mist = new THREE.Mesh(makeMist(THREE, clouds), shades.mist());
    mist.renderOrder = 3;
    const smoke = createSmoke(THREE, { shared, quality, half: index });
    smokes.push(smoke);
    mists.push(smoke.mesh);
    for (const wide of [dome, mist, smoke.mesh]) {
      wide.frustumCulled = false;
      half.add(wide);
    }
    mists.push(mist);
    scene.add(half);
  });
  await rest();
  const ride = createPodRide(THREE, { shared, shades, halves, mists, detail: DETAILS[quality] });
  ride.addTo(scene);
  ride.showHalf(area);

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
      for (const sky of skies) {
        sky.dispose();
      }
      for (const smoke of smokes) {
        smoke.dispose();
      }
      ride.dispose();
      shades.dispose();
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
      // Shows the crypt (0) or the station (1). In any other area a pod is on its
      // way, and the ride shows what is seen.
      setArea(next) {
        area = next;
        if (!isRideArea(area)) {
          ride.showHalf(area);
        }
      },
      ride,
      readArea() {
        return area;
      },
      setBrightness(share) {
        shared.uBrightness.value = share;
      },
      // The air gets thinner for an eye that is far away.
      setAirShare(share) {
        shared.uAirPart.value = share;
      },
    },
  };
}

export const room = {
  view: {},
  background: null,
  air: null,
  // Its painted pictures and shadows are lost with the graphics.
  isGoneAfterLoss: true,
  cutFor() {
    return null;
  },
  createGround({ readArea }) {
    const ground = { height: 0, still: 0, kind: "none" };
    return function groundAt(x, z, nearY) {
      let height = null;
      if (isRideArea(readArea())) {
        height = podFloorAt(nearY);
      } else if (readArea() === STATION) {
        height = stationFloorAt(x, z, nearY);
      } else {
        height = cryptFloorAt(x, z, nearY);
      }
      ground.kind = "none";
      if (height !== null) {
        ground.kind = "land";
        ground.height = height;
      }
      return ground;
    };
  },
  // The pods lead from one half to the other.
  doorAt: podAt,
  // Everything is made by createRoom() and stands still.
  build() {
    return {
      update() {},
      dispose() {},
    };
  },
  follow: null,
};
