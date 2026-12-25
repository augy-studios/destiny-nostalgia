// Explore: what Ishtar Chronoscopic Analysis needs besides the scene of
// Reestablish Power: a calm moment with the power on, the ground in the
// street, halls, ravine and on the roofs, and which parts are drawn from where.
// The fields of `room` are explained in ../room-world.js.
import { CRAWLSPACE, LEFT_HALL, RAVINE as RAVINE_SPOT, RIGHT_HALL, STREET as STREET_SPOT, TUNNEL } from "../../games/reestablish-power-map.js";
import { SEEN_ZONES, VIEWS } from "../../play/reestablish-power-scene-cameras.js";
import { BUILDINGS, ROOF, ROOF_ROOMS } from "../../play/reestablish-power-scene-town.js";
import { LIP_START, lipGroundAt, outerGroundAt, streetGroundAt } from "./reestablish-power-around.js";
import { DETAIL, buildScenery } from "./reestablish-power-build.js";
import { SHAFT_LIGHT, createShaft } from "./reestablish-power-shaft.js";

// The game's first view, but every node has power, so the cables glow.
const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isParty: false,
  isShort: false,
  phase: "intro",
  startedAt: null,
  round: 0,
  rounds: 4,
  spot: 0,
  about: "Red canyon walls behind you, the street ahead and the Spire far beyond it.",
  ways: [{ spot: 1, name: "the street", milliseconds: 3600 }],
  chargedUntil: null,
  canPool: false,
  canShoot: false,
  seats: [{ name: "You", isHuman: true, isYou: true, spot: 0, walk: null, chargedUntil: null, dazedUntil: 0, focus: null }],
  circuits: [
    { name: "Top left", count: 6, powered: 6, isDone: false, wasLit: false, isOneCharge: true, wrongs: 0, calledAt: null, path: [null, null, null, null, null, null, 2] },
    { name: "Bottom left", count: 4, powered: 4, isDone: false, wasLit: false, isOneCharge: true, wrongs: 0, calledAt: null, path: [null, null, null, null, null, null, null, 2] },
    { name: "Top right", count: 4, powered: 4, isDone: false, wasLit: false, isOneCharge: true, wrongs: 0, calledAt: null, path: [null, null, null, null, null, null, null, 2] },
    { name: "Bottom right", count: 6, powered: 6, isDone: false, wasLit: false, isOneCharge: true, wrongs: 0, calledAt: null, path: [null, null, null, null, null, 2] },
  ],
  nodes: [
    { index: 0, circuit: 0, order: 0, isStart: true, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 1, circuit: 0, order: 1, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 2, circuit: 0, order: 2, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 3, circuit: 0, order: 3, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 4, circuit: 0, order: 4, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 5, circuit: 0, order: 5, isStart: false, isLast: true, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 6, circuit: 1, order: 0, isStart: true, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 7, circuit: 1, order: 1, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 8, circuit: 1, order: 2, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 9, circuit: 1, order: 3, isStart: false, isLast: true, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 10, circuit: 2, order: 0, isStart: true, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 11, circuit: 2, order: 1, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 12, circuit: 2, order: 2, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 13, circuit: 2, order: 3, isStart: false, isLast: true, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 14, circuit: 3, order: 0, isStart: true, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 15, circuit: 3, order: 1, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 16, circuit: 3, order: 2, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 17, circuit: 3, order: 3, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 18, circuit: 3, order: 4, isStart: false, isLast: false, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
    { index: 19, circuit: 3, order: 5, isStart: false, isLast: true, place: null, spots: null, isHere: false, canShoot: false, hasPower: true, openUntil: null },
  ],
  cables: [],
  minotaurs: [],
  pools: [],
  swarms: [],
  foes: [],
  visited: [0],
  events: [],
  lastEvent: null,
  slips: 0,
  readyAt: 0,
  hint: { code: "start", circuit: null, node: null, spot: null, way: null },
  results: [null, null, null, null],
  isWon: false,
};
// The floors under a roof: [left, right, near, far, height, lowest eye, highest eye].
const INDOORS = [
  // The crawlspace under the right hall, and that hall's floor with its hole.
  [17.4, 28.4, 28, 48, -5, -9, -0.6],
  [16.75, 28.6, 25.9, 47, 0.06, -0.6, 5],
  // The left hall, the tunnel out of it and the platform in the ravine.
  [-28.4, -16.75, 4, 44, 0.06, -3, 5],
  [-43.6, -28.2, 9.6, 14.4, 0.06, -3, 4],
  [-84, -56.4, -12, 21, 1.75, -1, 60],
];
const HOLE = [19.6, 24.6, 36, 41];
const RAVINE = [-84, -43, -40, 28];
const ROOF_LOWEST_EYE = 5.2;
// The flat ground of the street.
const STREET = [-44, 44, LIP_START, 100];
const UNDER_HOUSES = -10;

// Higher than this, or outside the map, everything that shows is drawn.
const ALL_ZONES_HEIGHT = 12;
// Without the tunnel and the crawlspace, which nobody can look into from there.
const HIGH_ZONES = ["outside", "far", "ravine", "top", "lab", "hut"];
// The halls only open to the street: from higher than this, or from past the
// ends of the houses, nobody sees into them, and from behind neither.
const HALLS_HEIGHT = 40;
const OWN_HALL_HEIGHT = 20;
const HALLS_NEAR = -60;
const HALLS_FAR = 100;
// Which place of the game an eye is at: [left, right, near, far, low, high,
// place]. The first that fits counts.
const PLACE_BOXES = [
  [17.4, 28.4, 28, 48, -9, -0.4, "CRAWLSPACE"],
  [15.8, 29, 25.6, 47.4, -0.4, 5, "RIGHT_HALL"],
  [-29, -15.8, 4, 44.4, -3, 5, "LEFT_HALL"],
  [-44, -28.6, 9, 15, -3, 5, "TUNNEL"],
  [-104, -43.8, -46, 34, -9, 12, "RAVINE"],
];
const LIGHT_SECONDS = 0.35;
// The game's small house at the canyon end isn't there in the real place.
const { leftSpire, leftCanyon, rightSpire, rightCanyon } = BUILDINGS;
const HOUSES = [leftSpire, leftCanyon, rightSpire, rightCanyon];
const { top: topRoom, lab, hut } = ROOF_ROOMS;

// Whether a place is in a box of [left, right, near, far].
function isWithin([left, right, near, far], x, z) {
  return x >= left && x <= right && z >= near && z <= far;
}

// Whether a place is over one of the houses' roofs.
function isOverRoof(x, z) {
  return HOUSES.some(({ side, front, back, near, far }) => {
    const across = x * side;
    return across >= front && across <= back && z >= near && z <= far;
  });
}

// The height of the ground, or null where there is none. `nearY` picks between floors.
function heightAt(x, z, nearY) {
  if (nearY > ROOF_LOWEST_EYE && isOverRoof(x, z)) {
    return ROOF;
  }
  for (const box of INDOORS) {
    if (nearY > box[5] && nearY < box[6] && isWithin(box, x, z)) {
      if (box[4] === 0.06 && isWithin(HOLE, x, z)) {
        return null;
      }
      return box[4];
    }
  }
  // The high ground lies over the edges of the street's own; nobody stands under it.
  const outer = outerGroundAt(x, z);
  if (outer !== null && outer > 2 && nearY > outer - 4) {
    return outer;
  }
  if (isWithin(RAVINE, x, z) && x < -44) {
    return 0;
  }
  const lip = lipGroundAt(x, z);
  if (lip !== null && nearY > lip - 4) {
    return lip;
  }
  if (isWithin(STREET, x, z)) {
    const height = streetGroundAt(x, z);
    if (height < UNDER_HOUSES) {
      return null;
    }
    return height;
  }
  return outer;
}

// The place of the game an eye is at, which knows what can be seen and how
// dark it is. The street when nothing else fits.
function placeAt({ x, y, z }) {
  for (const [left, right, near, far, low, high, name] of PLACE_BOXES) {
    if (y > low && y < high && isWithin([left, right, near, far], x, z)) {
      return name;
    }
  }
  return "STREET";
}
// What shows from high up or from outside.
function highZones({ x, y, z }) {
  const zones = [...HIGH_ZONES];
  if (y > HALLS_HEIGHT || z < HALLS_NEAR || z > HALLS_FAR) {
    return zones;
  }
  const isOverLeft = x < 0 && (y > OWN_HALL_HEIGHT || x < -BUILDINGS.leftSpire.back);
  const isOverRight = x >= 0 && (y > OWN_HALL_HEIGHT || x > BUILDINGS.rightSpire.back);
  if (!isOverLeft) {
    zones.push("hall");
  }
  if (!isOverRight) {
    zones.push("right");
  }
  return zones;
}

const SPOTS = { CRAWLSPACE, RIGHT_HALL, LEFT_HALL, TUNNEL, RAVINE: RAVINE_SPOT, STREET: STREET_SPOT };
let light = 1;

// Opens the eye for `wanted` times the light, bit by bit.
function openEye(tools, wanted, delta) {
  light += (wanted - light) * (1 - Math.exp(-delta / LIGHT_SECONDS));
  tools.setLight(light);
}

// The door in the street and what is under it, for this visit.
let shaft = createShaft();

// Draws what can be seen from here, and opens the eye in the dark halls.
function follow(eye, view, tools, delta) {
  shaft.step(eye, delta);
  if (shaft.isInside) {
    const zones = [];
    if (shaft.isTownSeen(eye)) {
      zones.push("outside", "far");
    }
    tools.setZones(zones);
    openEye(tools, SHAFT_LIGHT, delta);
    return;
  }
  const spot = SPOTS[placeAt(eye)];
  const isIndoors = spot !== STREET_SPOT;
  if (isIndoors && !view.isOutside) {
    const zones = SEEN_ZONES[spot].filter((zone) => { return zone !== "small"; });
    if (spot === RAVINE_SPOT) {
      // The houses show over and through the rock.
      zones.push("outside");
    }
    tools.setZones(zones);
  } else if (eye.y > ALL_ZONES_HEIGHT || view.isOutside || Math.abs(eye.x) > BUILDINGS.rightSpire.back) {
    tools.setZones(highZones(eye));
  } else {
    // Between the houses: the street, both halls through their doors, and the
    // rooms on the roofs, which are cheap.
    tools.setZones(["outside", "far", "hall", "right", "tunnel", "top", "lab", "hut"]);
  }
  let wanted = 1;
  if (isIndoors) {
    wanted = VIEWS[spot].light;
  } else if ([topRoom, lab, hut].some((box) => { return eye.y > ROOF && eye.y < ROOF + 4 && isWithin(box, eye.x, eye.z); })) {
    wanted = 1.35;
  }
  openEye(tools, wanted, delta);
}

export const room = {
  view: VIEW,
  // Its own sky is all round.
  background: null,
  // Its haze is thinned by its own setAirShare().
  air: null,
  isGoneAfterLoss: false,
  // Outdoors there are no walls to look through.
  cutFor() {
    return null;
  },
  createGround() {
    const ground = { height: 0, kind: "land" };
    return function groundAt(x, z, nearY) {
      let height = shaft.floorAt(x, z, nearY);
      if (height === undefined) {
        height = heightAt(x, z, nearY);
      }
      ground.kind = "none";
      ground.height = 0;
      if (height !== null) {
        ground.kind = "land";
        ground.height = height;
      }
      return ground;
    };
  },
  doorAt: null,
  async build(parts) {
    shaft = createShaft();
    // First, while the scene's surfaces are still as the game made them.
    shaft.prepare({ ...parts, detail: DETAIL[parts.quality] });
    const scenery = await buildScenery(parts);
    shaft.settle(parts.scene, scenery.hatch);
    return {
      // Under the ground nothing of the land can be seen.
      update({ eye, view }) {
        const place = placeAt(eye);
        const isDeep = shaft.isInside && !shaft.isTownSeen(eye);
        scenery.update(isDeep || (!view.isOutside && !shaft.isInside && place === "CRAWLSPACE"));
      },
      setMotionReduced: shaft.setMotionReduced,
      dispose() {
        shaft.dispose();
        scenery.dispose();
      },
    };
  },
  follow,
};
