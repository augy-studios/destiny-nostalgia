// The worlds of the Destinillion flight: every planet, moon, rock field and
// far place that the journey scene shows at a stop, built from Three.js. This file is
// the way in; each world lives in its own module in js/play/space/, which
// says how it is lit, which maps it loads at each quality and how it is built.
//
// The surfaces use NASA and USGS public-domain maps (see
// images/destinillion/space/CREDITS.md and the credits files beside it). Nessus and
// Kepler, which nobody has photographed, are rebuilt from Destiny's own pictures,
// with Bungie named in the credits. The Reef's rocks and light are our own work,
// beside asteroids measured by NASA. The Dreadnaught and the
// Leviathan are built from scratch in code after Destiny's pictures, with no game file.
//
// Every world is built about one unit in radius, centred at the origin. The
// journey scene scales and places the returned group. Directions follow the
// Three.js layout: +y up, and the look's faceLongitude faces +z.

import { createContext, disposeTree } from "./space/context.js";
import { skyMapFiles } from "./space/sky.js";
import { WORLDS as EARTH_WORLDS } from "./space/earth.js";
import { WORLDS as ROCK_WORLDS } from "./space/rock-worlds.js";
import { WORLDS as VENUS_WORLDS } from "./space/venus.js";
import { WORLDS as SUN_WORLDS } from "./space/sun.js";
import { WORLDS as MARS_WORLDS } from "./space/mars.js";
import { WORLDS as JUPITER_WORLDS } from "./space/jupiter.js";
import { WORLDS as SATURN_WORLDS } from "./space/saturn.js";
import { WORLDS as NESSUS_WORLDS } from "./space/nessus-globe.js";
import { WORLDS as NEPTUNE_WORLDS } from "./space/neptune.js";
import { WORLDS as KEPLER_WORLDS } from "./space/kepler.js";
import { WORLDS as SMALL_WORLDS } from "./space/small-bodies.js";
import { WORLDS as REEF_WORLDS } from "./space/reef.js";

// Every id createBody() builds. The stop ids that share a body (tower and
// cosmodrome use Earth; neomuna uses Neptune) are listed in STOP_BODIES.
export const BODY_IDS = [
  "earth",
  "moon",
  "venus",
  "mercury",
  "sun",
  "mars",
  "reef",
  "io",
  "europa",
  "jupiter",
  "saturn",
  "dreadnaught",
  "titan",
  "leviathan",
  "nessus",
  "neptune",
  "kuiper",
  "heliopause",
  "kepler",
  "edge",
];

// Which body each route stop shows.
const STOP_BODIES = {
  tower: "earth",
  cosmodrome: "earth",
  moon: "moon",
  venus: "venus",
  mercury: "mercury",
  sun: "sun",
  mars: "mars",
  reef: "reef",
  io: "io",
  europa: "europa",
  dreadnaught: "dreadnaught",
  titan: "titan",
  leviathan: "leviathan",
  nessus: "nessus",
  neomuna: "neptune",
  kuiper: "kuiper",
  heliopause: "heliopause",
  kepler: "kepler",
  beyond: "edge",
};

// The big body drawn behind some stops (Earth behind the Moon, Jupiter
// behind Io and Europa, Saturn behind Titan and the Dreadnaught stop).
const BACKDROPS = {
  moon: "earth",
  io: "jupiter",
  europa: "jupiter",
  titan: "saturn",
  dreadnaught: "saturn",
};

// Every world by its id: { look, maps(level), build(context) }.
const WORLDS = Object.assign(
  {},
  EARTH_WORLDS,
  ROCK_WORLDS,
  VENUS_WORLDS,
  SUN_WORLDS,
  MARS_WORLDS,
  JUPITER_WORLDS,
  SATURN_WORLDS,
  NESSUS_WORLDS,
  NEPTUNE_WORLDS,
  KEPLER_WORLDS,
  SMALL_WORLDS,
  REEF_WORLDS
);

// The body id for a stop id or a body id; null if it is neither.
export function bodyIdFor(stopId) {
  if (Object.prototype.hasOwnProperty.call(STOP_BODIES, stopId)) {
    return STOP_BODIES[stopId];
  }
  if (BODY_IDS.indexOf(stopId) >= 0) {
    return stopId;
  }
  return null;
}

// The id of the big body drawn behind a stop, or null when there is none.
export function backdropFor(stopId) {
  const bodyId = bodyIdFor(stopId);
  if (bodyId === null) {
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(BACKDROPS, bodyId)) {
    return BACKDROPS[bodyId];
  }
  return null;
}

// The file names of the maps one world loads at a level (see levelFor in
// space/levels.js), without those the map plan leaves out.
export function mapFilesOf(bodyId, level) {
  return WORLDS[bodyId].maps(level).filter((file) => {
    return file !== null;
  });
}

// The file names of every map the flight loads at a level, in the order of BODY_IDS
// (the route's own order).
export function mapFilesFor(level) {
  const files = new Set(skyMapFiles(level));
  for (const id of BODY_IDS) {
    for (const file of mapFilesOf(id, level)) {
      files.add(file);
    }
  }
  return Array.from(files);
}

// Makes the world turn slowly about its (tilted) axis.
function addSpin(context) {
  const speed = context.look.spin;
  if (speed === 0) {
    return;
  }
  context.updaters.push(function spin(elapsedSeconds) {
    context.spinner.rotation.y = speed * elapsedSeconds;
  });
}

// Builds the body for a stop id (or body id). Resolves with
//   { group, radius, extent, id, tilt, sunDirection, update(elapsedSeconds),
//     dispose(), setSunDirection(vector), setFillDirection(vector),
//     setPresence(zeroToOne), setSight(zeroToOne), setReducedMotion(flag) }.
// `group` is centred at the origin and about one unit in radius (`extent` is
// the reach including rings, haze and fields). The default sun direction
// suits a camera on the +z side; the scene overrides it with
// setSunDirection. Options: level (see levelFor in space/levels.js), mapLoader (see
// createMapLoader in space/maps.js; it owns the maps and frees them) and reducedMotion.
export async function createBody(THREE, stopId, options) {
  const bodyId = bodyIdFor(stopId);
  if (bodyId === null) {
    throw new Error("Unknown destination body: " + stopId);
  }
  const world = WORLDS[bodyId];
  const context = createContext(THREE, bodyId, world, options, options.level);
  await world.build(context);
  addSpin(context);
  let isReducedMotion = options.reducedMotion;
  let isDisposed = false;
  return {
    id: bodyId,
    group: context.group,
    tilt: context.tilt,
    radius: context.radius,
    extent: context.extent,
    sunDirection: context.shared.sunDirection.value.clone(),
    // Moves the clock and every drifting layer. Does nothing with reduced motion.
    update(elapsedSeconds) {
      if (isReducedMotion || isDisposed) {
        return;
      }
      context.shared.time.value = elapsedSeconds;
      for (const updater of context.updaters) {
        updater(elapsedSeconds);
      }
    },
    // Points the Sun's light (a direction in world space, toward the Sun).
    setSunDirection(direction) {
      context.shared.sunDirection.value.copy(direction).normalize();
    },
    // Points the bounce light: earthshine on the Moon, Jupiter-shine on Io.
    setFillDirection(direction) {
      context.shared.fillDirection.value.copy(direction).normalize();
    },
    // Fades the sky layers and particles (nebulae, curtains, motes), 0 to 1.
    setPresence(amount) {
      context.shared.presence.value = THREE.MathUtils.clamp(amount, 0, 1);
    },
    // How far the rocks of a field are in sight, 0 to 1: the Reef's darken and
    // shrink away as it falls. Other worlds take no notice of it.
    setSight(amount) {
      context.shared.sight.value = THREE.MathUtils.clamp(amount, 0, 1);
    },
    // Freezes (true) or releases (false) every animation.
    setReducedMotion(flag) {
      isReducedMotion = Boolean(flag);
    },
    // Frees geometry and materials. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      if (context.group.parent) {
        context.group.parent.remove(context.group);
      }
      disposeTree(context.group);
    },
  };
}
