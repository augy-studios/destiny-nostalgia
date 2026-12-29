// The room of Macrocosm in 3D: the hall of planets from the raid Root of
// Nightmares, modelled and painted by our own code after screenshots. The rules it
// shows are in js/games/macrocosm*.js.
//
//   const room = await createRoom(host, { quality, isMotionReduced, onPress });
//   room.update(view, time);   // often; the view from viewFor(...)
//   room.destroy();
//
// onPress(target) hears a tap on something: { k: "centurion" }, { k: "lieutenant", n },
// { k: "take", p }, { k: "send", p } or { k: "shard" }.
// Everything can be done from the panel too, so the canvas is hidden from screen readers.
//
// The room draws only from the view. It compares each view with the last and starts the
// animations itself. With reduced motion planets fade across, cameras cut, and one still
// picture is drawn after each change. When a round is won the planets align, a show of
// about four seconds, and when it's lost they crash into each other: see updateAligned() and
// updateWipe(). A tap on the picture skips either. Without WebGL 2 isWebGl() is false.
//
// Files: macrocosm-scene-paint.js (painted surfaces), -shapes.js (modelling tools),
// -room.js (the place), -growths.js (what the Traveler grew there),
// -figures.js (the Cabal, Guardians) and -planets.js (planets, plates and lights).

import { facingTriangle, triangleOf } from "../games/macrocosm-ops.js";
import { placeName } from "../games/macrocosm.js";
import { createFigures } from "./macrocosm-scene-figures.js";
import { createPainter, mix, smoothStep } from "./macrocosm-scene-paint.js";
import { archPoint, createPlanets, PLANET_COUNT } from "./macrocosm-scene-planets.js";
import { createSurroundings, GAME_LAYOUT, lieutenantSpot, planetHome, PLATE_CENTRES, TRIANGLE_CENTRES } from "./macrocosm-scene-room.js";
import { WIDE_LAYOUT } from "./macrocosm-scene-wide.js";
import { createSharpness } from "./room-detail.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";

const FLIGHT_SECONDS = 1.2;
const SHAKE_SECONDS = 0.9;
// When the planets collide, in seconds: they fall towards each other faster and faster, a
// burst of light hides them just before they touch, and they come back at their own places.
const CRASH_SECONDS = 0.85;
const RETURN_SECONDS = 1.9;
const WIPE_SECONDS = 3;
const CRASH_SPOT = [0, 6.6, -3];
const CRASH_SIZE = 44;
// With reduced motion a collision is only one soft dimming of the hall, this long.
const REDUCED_WIPE_SECONDS = 0.7;
const CAMERA_SECONDS = 0.6;
const CENTRE_START = 12;
// Below this width in pixels the tags are smaller.
const NARROW_WIDTH = 600;
const SHARD_SPOT = [0, 4.4, -5];
// When the three middle planets are right, in seconds from the moment they were: they land,
// the plates light up one after the other, the light swells, and it all grows calm again.
const LANDING_SECONDS = 1.05;
const PLATE_DELAY_SECONDS = 0.22;
const REVEAL_END_SECONDS = 3.3;
const ALIGNED_SECONDS = 4.2;
// After the last round's win the curtain at the back opens: when it begins and when it is
// open, counted like the times above. With reduced motion it only fades, in this many seconds.
const CURTAIN_START_SECONDS = 0.9;
const CURTAIN_END_SECONDS = 3;
const REDUCED_CURTAIN_SECONDS = 0.6;
// Any time after everything in the show is over, for somebody who skips it.
const LONG_AFTER_SECONDS = 20;
// How fast the waves of light run out over the floor, in metres a second, and how long after
// the first the last round's second one follows.
const WAVE_SPEED = 7.5;
const SECOND_WAVE_SECONDS = 0.75;
// How high the planets hang over the left, front and right plate once they are in line: the
// one you brought, and the plate's own above it.
const BROUGHT_HEIGHTS = [3.5, 4.5, 3.5];
const ALIGNED_HEIGHTS = [7.9, 9.4, 7.9];
const BROUGHT_RADIUS = 1.3;
// Once they have shown their true side, the planets over the triangles drift this far
// outwards, up and back into the haze, near and far ones, and leave the middle to itself.
const NEAR_DRIFT = [7, 2.5, -9];
const FAR_DRIFT = [4.4, 1.4, -4];
const DRIFT_VEIL = 0.84;
// The far ones rise this much as the show begins, so that they clear the two great statues.
const FAR_RISE = 2.6;
const LIGHT_SPARK = "#eaf6ff";
const DARK_SPARK = "#ff8a3a";
const EXPOSURE = 1.12;

// Where the camera stands and looks. `width` is how many metres must fit across at the
// distance of the thing it looks at, so nothing is cut off on a narrow screen. `leastAngle`
// is the smallest angle of view from top to bottom, in degrees, if it isn't the usual one, and
// `seconds` how long the camera takes to get there, if it isn't CAMERA_SECONDS.
const USUAL_LEAST_ANGLE = 42;
const CAMERAS = {
  wide: { from: [0, 7.8, 35], to: [0, 6, -8], width: 63 },
  entrance: { from: [0, 1.8, 75], to: [0, 9.6, 10], width: 50, leastAngle: 25 },
  aligned: { from: [0, 2.6, 23], to: [0, 4.7, -3], width: 40, leastAngle: 46, seconds: 2.2 },
  // Close up to the planets in line, and between those of the front and the right plate: the
  // gap there is just wide enough for the whole door tower as the curtain opens.
  ending: { from: [3, 4.6, 10.4], to: [1.2, 7.2, -6], width: 14, leastAngle: 48, seconds: 2.4 },
};

// The camera for one triangle: it leans towards it, but keeps the one opposite in view.
function triangleCamera(triangle) {
  const [x, y, z] = TRIANGLE_CENTRES[triangle];
  const side = Math.sign(x);
  if (triangle >= 2) {
    // The near planets stand in front of a far triangle, so stay back far enough for them.
    return { from: [side * 0.7, 10.2, 32], to: [side * 0.5, 5.2, -8], width: 66 };
  }
  return { from: [side * 1.2, y + 9.8, z + 30], to: [side * 0.5, y + 3.2, z - 3], width: 58 };
}

// The camera while Planetary Insight lights up a side: close enough to tell all six planets of
// its two triangles apart, on a phone too. The near ones hang low in the picture, the far ones high.
function sideCamera(side) {
  return { from: [side * 9, 11, 24], to: [side * 14.2, 6.3, -5], width: 27, leastAngle: 35 };
}

// How big the planet over a place is, in metres from its middle to its edge.
function planetRadius(place, { radii } = GAME_LAYOUT) {
  if (place === CENTRE_START + 1) {
    return radii.front;
  }
  if (place >= CENTRE_START) {
    return radii.middle;
  }
  if (place < 6) {
    return radii.near;
  }
  return radii.far;
}

function leastAngleOf(place) {
  if (place.leastAngle === undefined) {
    return USUAL_LEAST_ANGLE;
  }
  return place.leastAngle;
}

function secondsOf(place) {
  if (place.seconds === undefined) {
    return CAMERA_SECONDS;
  }
  return place.seconds;
}

// Moves `value` towards `target`, by a share that depends on the time passed.
function ease(value, target, delta, speed) {
  return value + (target - value) * (1 - Math.exp(-delta * speed));
}

function kindNumber(kind) {
  if (kind === "D") {
    return 1;
  }
  return 0;
}

// What createRoom gives back when there is no WebGL: the same calls, doing nothing.
function emptyRoom() {
  return {
    update() {},
    setMotionReduced() {},
    setCovered() {},
    resize() {},
    destroy() {},
    isWebGl() {
      return false;
    },
  };
}

// Small tags over the planets with their place and, while they are lit, their kind.
function createTags(layer) {
  const tags = [];
  for (let index = 0; index < PLANET_COUNT + 3; index += 1) {
    const tag = document.createElement("span");
    tag.style.cssText = "position:absolute;left:0;top:0;padding:1px 7px;border-radius:9px;background:rgba(6,18,24,.74);color:#eefaff;"
      + "font:600 12px/1.45 system-ui,sans-serif;white-space:nowrap;will-change:transform;display:none";
    layer.append(tag);
    tags.push({ element: tag, text: "", transform: "", isShown: false, side: "below" });
  }
  return tags;
}

// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, tags, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = null, explorer = null }) {
  if (!canUseWebGl2()) {
    return emptyRoom();
  }
  let THREE = null;
  let renderer = null;
  try {
    THREE = await loadThree();
    renderer = new THREE.WebGLRenderer({ antialias: quality !== "low", powerPreference: "high-performance" });
  } catch (error) {
    return emptyRoom();
  }
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:manipulation";
  const tagLayer = document.createElement("div");
  tagLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  // Darker towards the edges, as the real hall is.
  const shadeFrame = document.createElement("div");
  shadeFrame.style.cssText = "position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 80% at 50% 46%, transparent 55%, rgba(1, 8, 12, .5) 100%)";
  wrapper.append(canvas);
  if (explorer === null) {
    wrapper.append(shadeFrame, tagLayer);
  }
  host.append(wrapper);
  const tags = createTags(tagLayer);

  let paintDetail = 1;
  if (quality !== "high") {
    paintDetail = 0.5;
  }
  const sharpness = createSharpness(renderer, resize);
  // Explore has finishing touches of its own (js/explore/finish.js), which end in the same film look.
  let finish = null;
  if (explorer === null) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = EXPOSURE;
  } else {
    // Counted over all the passes of a frame, not only the last.
    renderer.info.autoReset = false;
    finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  }
  if (quality !== "low") {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // The stonework never moves, so its shadows are drawn once.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 400);
  const painter = createPainter(THREE, { detail: paintDetail });
  const { textures } = painter;
  // Explore walks through a hall at the real size; the game has its own smaller floor.
  let layout = GAME_LAYOUT;
  if (explorer !== null) {
    layout = WIDE_LAYOUT;
  }
  const place3d = createSurroundings(THREE, { scene, textures, quality, layout });
  const figures = createFigures(THREE, { scene, textures, uniforms: place3d.uniforms, quality });
  const lights = createPlanets(THREE, { scene, textures, uniforms: place3d.uniforms, quality, lampSpots: place3d.lampSpots, layout });

  // Everything that is being shown right now. The last view says what it should become.
  const shown = {
    view: null,
    gameTime: 0,
    gameTimeAt: 0,
    mood: 0,
    centurions: [0, 0],
    lieutenants: [0, 0, 0, 0],
    flinches: [0, 0, 0, 0],
    shard: 0,
    // Seconds since the planets came into line, or null while they aren't.
    alignedAge: null,
    // How far the plates' own planets are on their way into line, how much the light swells.
    settled: 0,
    swell: 0,
    // How far the curtain at the back is open, 0 to 1.
    curtain: 0,
    // How far the planets over the triangles have drifted off into the haze, 0 to 1.
    drifted: 0,
    wipeAge: null,
    flights: new Map(),
    shakes: new Map(),
    places: Array.from({ length: PLANET_COUNT }, (unused, index) => { return index; }),
    cameraName: "",
    cameraShare: 1,
    cameraStart: null,
    cameraNow: { from: [...CAMERAS.entrance.from], to: [...CAMERAS.entrance.to], width: CAMERAS.entrance.width, leastAngle: CAMERAS.entrance.leastAngle },
  };
  let isReduced = isMotionReduced;
  let frameRequest = null;
  let previousFrameAt = performance.now();
  let isDestroyed = false;
  let width = 1;
  let height = 1;
  // The share of the picture, from the right, that something else covers.
  let coveredShare = 0;

  // The game's clock now: the last time given, plus what has passed since.
  function gameNow() {
    return shown.gameTime + (performance.now() - shown.gameTimeAt);
  }

  /* Working out what changed. */

  // Where every planet belongs in a view, by planet: a place number, or null when it is away.
  function placesIn(view) {
    const places = new Array(PLANET_COUNT).fill(null);
    for (const triangle of view.triangles) {
      for (const { place, planet } of triangle.places) {
        if (planet !== null && planet !== undefined) {
          places[planet] = place;
        }
      }
    }
    view.plates.forEach(({ place, planet }, plate) => {
      places[CENTRE_START + plate] = place;
      if (planet !== null) {
        places[planet] = place;
      }
    });
    return places;
  }

  // Starts the flights, bursts and shakes that lead from the last view to this one.
  function noticeChanges(previous, view) {
    const places = placesIn(view);
    places.forEach((spot, planet) => {
      const oldSpot = shown.places[planet];
      if (spot !== oldSpot && spot !== null && oldSpot !== null) {
        shown.flights.set(planet, { from: [...lights.planets[planet].position], age: 0, lift: 2.4 + (planet % 3) * 1.5 });
      }
    });
    shown.places = places;
    if (previous === null) {
      return;
    }
    const hasShiftEnded = view.lastShift !== null && (previous.lastShift === null || previous.lastShift.at !== view.lastShift.at);
    if (hasShiftEnded) {
      for (const spot of view.lastShift.returned) {
        const planet = places.indexOf(spot);
        if (planet !== -1) {
          shown.shakes.set(planet, 0);
        }
      }
    }
    const sparkle = !isReduced;
    if (view.centurions < previous.centurions && sparkle) {
      for (let index = view.centurions; index < previous.centurions; index += 1) {
        const [x, y, z] = figures.centurionHome(index);
        lights.burst([x, y + 1.6, z], { count: 34, colour: "#ff9a5a", speed: 5.5, span: 0.9, size: 0.5 });
      }
    }
    view.triangles.forEach((triangle, index) => {
      const before = previous.triangles[index].lieutenant;
      if (triangle.lieutenant < before) {
        shown.flinches[index] = 1;
        if (triangle.lieutenant === 0 && sparkle) {
          const [x, y, z] = lieutenantSpot(index);
          lights.burst([x, y + 1.9, z], { count: 60, colour: "#fff0d2", speed: 7, span: 1.2, size: 0.6 });
        }
      }
    });
    if (previous.shift !== null && previous.shift.isShardUp && (view.shift === null || !view.shift.isShardUp) && sparkle) {
      lights.burst(SHARD_SPOT, { count: 50, colour: "#a6e8ff", speed: 7, span: 1, size: 0.5 });
    }
    if (view.aligned !== null && previous.aligned === null) {
      shown.alignedAge = 0;
    }
    const newWipe = view.results.some((result, round) => {
      return result !== null && result.outcome === "wipe" && previous.results[round] === null;
    });
    if (newWipe) {
      shown.wipeAge = 0;
    }
  }

  /* Each frame. */

  // Whether your Insight is showing the side of the room you're standing on.
  function isSideLit(view, station) {
    if (view.insight === null || gameNow() >= view.insight.endsAt || station < 0 || station >= 4) {
      return false;
    }
    const { place } = view.insight.lights[0];
    return place < CENTRE_START && Math.floor(place / 3) % 2 === station % 2;
  }

  // Which camera suits the view: a side that's lit up, the triangle you are at, the plates, or everything.
  function wantedCamera(view) {
    if (view.phase === "intro") {
      return ["entrance", CAMERAS.entrance];
    }
    if (view.phase === "done") {
      return ["ending", CAMERAS.ending];
    }
    if (view.aligned !== null) {
      return ["aligned", CAMERAS.aligned];
    }
    if (view.phase === "break") {
      return ["wide", CAMERAS.wide];
    }
    // With a planet in your hands you need to see both sides.
    const { station, holding } = view.seats[view.you];
    if (isSideLit(view, station) && holding === null) {
      const side = [-1, 1][station % 2];
      return [`side${side}`, sideCamera(side)];
    }
    if (station >= 0 && station < 4 && holding === null) {
      return [`triangle${station}`, triangleCamera(station)];
    }
    return ["wide", CAMERAS.wide];
  }

  function updateCamera(view, delta, seconds) {
    const [name, wanted] = wantedCamera(view);
    if (name !== shown.cameraName) {
      const isFirst = shown.cameraName === "";
      shown.cameraName = name;
      shown.cameraStart = { from: [...shown.cameraNow.from], to: [...shown.cameraNow.to], width: shown.cameraNow.width, leastAngle: shown.cameraNow.leastAngle };
      shown.cameraShare = 0;
      if (isFirst || isReduced) {
        shown.cameraShare = 1;
      }
    }
    shown.cameraShare = Math.min(1, shown.cameraShare + delta / secondsOf(wanted));
    const share = smoothStep(0, 1, shown.cameraShare);
    const now = shown.cameraNow;
    for (let axis = 0; axis < 3; axis += 1) {
      now.from[axis] = mix(shown.cameraStart.from[axis], wanted.from[axis], share);
      now.to[axis] = mix(shown.cameraStart.to[axis], wanted.to[axis], share);
    }
    now.width = mix(shown.cameraStart.width, wanted.width, share);
    now.leastAngle = mix(shown.cameraStart.leastAngle, leastAngleOf(wanted), share);
    let sway = 0.16;
    if (isReduced) {
      sway = 0;
    }
    camera.position.set(now.from[0] + Math.sin(seconds * 0.23) * sway, now.from[1] + Math.sin(seconds * 0.31) * sway * 0.6, now.from[2]);
    camera.lookAt(now.to[0], now.to[1], now.to[2]);
    const distance = Math.hypot(now.from[0] - now.to[0], now.from[1] - now.to[1], now.from[2] - now.to[2]);
    // What matters stays in the middle of the part that nothing covers.
    camera.setViewOffset(width, height, (coveredShare * width) / 2, 0, width, height);
    const aspect = (width * (1 - coveredShare)) / height;
    const forWidth = 2 * Math.atan(now.width / 2 / distance / aspect) * (180 / Math.PI);
    camera.fov = Math.min(74, Math.max(now.leastAngle, forWidth));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  // The show when the middle is right, as in the raid: the planets align. The light in the
  // hall swells once and dies down, and a slow wave of it runs over the floor, up the curtain
  // and over everything it meets; the last round sends two. With reduced motion there is only
  // one soft fade to a brighter hall.
  function updateAligned(view, delta) {
    if (view.aligned === null) {
      shown.alignedAge = null;
    } else if (shown.alignedAge === null) {
      // Somebody who comes back to the page later only sees how it ended.
      shown.alignedAge = LONG_AFTER_SECONDS;
    }
    const before = shown.alignedAge;
    let swell = 0;
    let settled = 0;
    let drifted = 0;
    let waves = [0, 0];
    if (before !== null) {
      shown.alignedAge += delta;
      const age = shown.alignedAge;
      settled = 1;
      swell = 0.35;
      if (!isReduced) {
        drifted = smoothStep(REVEAL_END_SECONDS - 0.5, ALIGNED_SECONDS + 0.8, age);
        let power = 0.8;
        waves = [age - LANDING_SECONDS, 0];
        if (view.phase === "done") {
          power = 1.1;
          waves[1] = age - LANDING_SECONDS - SECOND_WAVE_SECONDS;
        }
        const calm = smoothStep(2.4, ALIGNED_SECONDS, age);
        swell = smoothStep(LANDING_SECONDS * 0.8, 2.2, age) * mix(power, 0.22, calm);
        sparkleOnPlates(view, before, age);
      }
    }
    shown.settled = ease(shown.settled, settled, delta, 3);
    if (isReduced) {
      shown.settled = settled;
    }
    shown.drifted = drifted;
    shown.swell = ease(shown.swell, swell, delta, 6);
    place3d.setGlory(shown.swell, waves.map((seconds) => {
      // Each wave rises softly, and is gone before it has run up the whole of the curtain.
      return { reach: Math.max(0, seconds) * WAVE_SPEED, strength: smoothStep(0, 0.5, seconds) * (1 - smoothStep(2.4, 3.8, seconds)) };
    }));
    renderer.toneMappingExposure = EXPOSURE * (1 + shown.swell * 0.1);
  }

  // The curtain at the back. It opens when the last round is won and stays open; in every
  // other view, a wipe or a new game too, it is shut.
  function updateCurtain(view, delta) {
    if (view.phase !== "done" || view.aligned === null) {
      shown.curtain = 0;
      place3d.setCurtain(0);
      return;
    }
    if (!isReduced) {
      shown.curtain = Math.max(shown.curtain, smoothStep(CURTAIN_START_SECONDS, CURTAIN_END_SECONDS, shown.alignedAge));
      place3d.setCurtain(shown.curtain);
      return;
    }
    // Nothing slides: the shut curtain fades away, and the open one fades in.
    shown.curtain = Math.min(1, shown.curtain + delta / REDUCED_CURTAIN_SECONDS);
    let open = 0;
    if (shown.curtain > 0.5) {
      open = 1;
    }
    place3d.setCurtain(open, Math.abs(shown.curtain * 2 - 1));
  }

  // The second a plate lights up, counted from the moment the planets were right.
  function plateLightsAt(plate) {
    return LANDING_SECONDS + plate * PLATE_DELAY_SECONDS;
  }

  // A few sparks from each plate as it lights up.
  function sparkleOnPlates(view, before, age) {
    view.aligned.plates.forEach((kind, plate) => {
      if (before < plateLightsAt(plate) && age >= plateLightsAt(plate) && age < ALIGNED_SECONDS) {
        let colour = LIGHT_SPARK;
        if (kind === "D") {
          colour = DARK_SPARK;
        }
        let count = 26;
        if (view.phase === "done") {
          count = 44;
        }
        const [x, y, z] = PLATE_CENTRES[plate];
        lights.burst([x, y + 0.4, z], { count, colour, speed: 3.4, span: 1.7, size: 0.4, pull: -0.6 });
      }
    });
  }

  // The kind a planet shows while they align, or null. The ones in the middle light up first
  // and stay lit; the others follow, the far ones last, and fade back after a moment.
  function alignedKind(view, planet, spot) {
    if (view.aligned === null) {
      return null;
    }
    const kinds = [...view.aligned.planets, ...view.aligned.plates];
    let start = LANDING_SECONDS + 0.35;
    let end = REVEAL_END_SECONDS;
    if (spot >= CENTRE_START) {
      start = plateLightsAt(spot - CENTRE_START);
      end = Infinity;
    } else if (spot >= 6) {
      start += 0.3;
    }
    const isShowing = shown.alignedAge >= start && shown.alignedAge < end;
    if (isShowing || isReduced) {
      return kinds[planet];
    }
    return null;
  }

  // The kind each place shows you right now, or undefined.
  function litKinds(view, now) {
    const kinds = new Map();
    if (view.insight !== null && now < view.insight.endsAt) {
      for (const { place, kind } of view.insight.lights) {
        kinds.set(place, kind);
      }
    }
    return kinds;
  }

  function updatePlanets(view, delta, seconds, now) {
    const kinds = litKinds(view, now);
    const held = view.seats[view.you].holding;
    lights.planets.forEach((planet, index) => {
      const spot = shown.places[index];
      const isCentre = index >= CENTRE_START;
      if (spot === null) {
        planet.size = ease(planet.size, 0, delta, 8);
        return;
      }
      let wantedSize = planetRadius(spot, layout);
      const home = planetHome(spot, layout);
      let bob = Math.sin(seconds * 0.8 + index * 1.9) * 0.1;
      if (isReduced) {
        bob = 0;
      }
      home[1] += bob;
      if (isCentre) {
        home[1] = mix(home[1], PLATE_CENTRES[index - CENTRE_START][1] + ALIGNED_HEIGHTS[index - CENTRE_START] + bob, shown.settled);
      } else if (spot >= CENTRE_START) {
        // The one you brought hangs under the plate's own, close over the plate.
        home[1] = PLATE_CENTRES[spot - CENTRE_START][1] + BROUGHT_HEIGHTS[spot - CENTRE_START] + bob;
        wantedSize = BROUGHT_RADIUS;
      }
      if (spot >= 6 && spot < CENTRE_START) {
        home[1] += FAR_RISE * shown.settled;
      }
      if (spot < CENTRE_START && shown.drifted > 0) {
        let drift = FAR_DRIFT;
        if (spot < 6) {
          drift = NEAR_DRIFT;
        }
        home[0] += Math.sign(home[0]) * drift[0] * shown.drifted;
        home[1] += drift[1] * shown.drifted;
        home[2] += drift[2] * shown.drifted;
      }
      planet.veil = 0;
      if (spot < CENTRE_START) {
        planet.veil = shown.drifted * DRIFT_VEIL;
      }
      let target = home;
      const flight = shown.flights.get(index);
      if (flight !== undefined) {
        flight.age += delta / FLIGHT_SECONDS;
        if (isReduced) {
          flight.age += delta / 0.4;
        }
        if (flight.age >= 1) {
          shown.flights.delete(index);
        } else if (isReduced) {
          // Fade across: small at the old spot, then grow at the new one.
          target = home;
          wantedSize *= Math.abs(flight.age * 2 - 1);
          if (flight.age < 0.5) {
            target = flight.from;
          }
        } else {
          target = archPoint(flight.from, home, smoothStep(0, 1, flight.age), flight.lift);
        }
      }
      const shake = shown.shakes.get(index);
      if (shake !== undefined) {
        const age = shake + delta / SHAKE_SECONDS;
        shown.shakes.set(index, age);
        if (age >= 1) {
          shown.shakes.delete(index);
        } else if (!isReduced) {
          target = [target[0] + Math.sin(age * 44) * 0.45 * (1 - age), target[1], target[2]];
        }
      }
      let sizeSpeed = 9;
      if (shown.wipeAge !== null && !isReduced) {
        if (shown.wipeAge < CRASH_SECONDS) {
          const pull = Math.pow(shown.wipeAge / CRASH_SECONDS, 3);
          target = target.map((value, axis) => {
            return mix(value, CRASH_SPOT[axis] + Math.sin(index * 2.4 + axis * 2) * 1.5, pull);
          });
        } else if (shown.wipeAge < RETURN_SECONDS) {
          // Gone in the light, all but the first moment of it.
          target = planet.position;
          wantedSize = 0;
          sizeSpeed = 26;
        } else {
          sizeSpeed = 4;
        }
      }
      planet.position = target;
      planet.size = ease(planet.size, wantedSize, delta, sizeSpeed);
      let kind = kinds.get(spot);
      let revealSpeed = 18;
      if (view.aligned !== null) {
        kind = alignedKind(view, index, spot);
        if (!isReduced) {
          revealSpeed = 5;
        }
      }
      let reveal = 0;
      if (kind === "L" || kind === "D") {
        reveal = 1;
        planet.kindMix = kindNumber(kind);
      }
      planet.reveal = ease(planet.reveal, reveal, delta, revealSpeed);
      let glow = 0;
      if (held === index) {
        glow = 0.8 + Math.sin(seconds * 4) * 0.12;
      } else if (held !== null) {
        glow = 0.12;
      }
      const isLeaving = view.shift !== null && view.shift.moves.some((move) => { return move.planet === index; });
      if (isLeaving) {
        glow = 0.4;
      }
      planet.glow = ease(planet.glow, glow, delta, 10);
    });
  }

  // The collision: a burst of light where the planets meet, which rises once and dies away,
  // a ring of it that runs out over the floor, and a hall that goes half dark for a second.
  function updateWipe(view, delta) {
    let light = 0;
    let dark = 0;
    if (shown.wipeAge !== null) {
      const before = shown.wipeAge;
      shown.wipeAge += delta;
      const age = shown.wipeAge;
      let length = WIPE_SECONDS;
      if (isReduced) {
        length = REDUCED_WIPE_SECONDS;
        dark = Math.sin(Math.PI * Math.min(1, age / length));
      } else {
        light = smoothStep(CRASH_SECONDS - 0.4, CRASH_SECONDS + 0.08, age) * (1 - smoothStep(CRASH_SECONDS + 0.12, CRASH_SECONDS + 0.95, age));
        dark = smoothStep(CRASH_SECONDS - 0.25, CRASH_SECONDS + 0.35, age) * (1 - smoothStep(CRASH_SECONDS + 1, WIPE_SECONDS, age));
        if (before < CRASH_SECONDS && age >= CRASH_SECONDS) {
          lights.burst(CRASH_SPOT, { count: 90, colour: "#ffb574", speed: 15, span: 1.8, size: 0.7, pull: 4 });
        }
        const seconds = age - CRASH_SECONDS;
        place3d.setGlory(0, [
          { reach: Math.max(0, seconds) * WAVE_SPEED * 1.6, strength: 1.2 * smoothStep(0, 0.2, seconds) * (1 - smoothStep(0.9, 2, seconds)) },
          { reach: 0, strength: 0 },
        ]);
      }
      // The next round doesn't wait for the end of it.
      const isPlaying = view.phase === "align" || view.phase === "centre";
      if (age >= length || isPlaying) {
        shown.wipeAge = null;
        light = 0;
        dark = 0;
      }
      renderer.toneMappingExposure = EXPOSURE * (1 - dark * 0.55);
    }
    lights.setCrash(CRASH_SPOT, CRASH_SIZE * (0.45 + light * 0.55), light);
  }

  function updatePlates(view, delta) {
    lights.plates.forEach((disc, index) => {
      let lit = 0;
      let pillar = 0;
      if (view.aligned !== null && (isReduced || shown.alignedAge >= plateLightsAt(index))) {
        disc.kindMix = kindNumber(view.aligned.plates[index]);
        lit = 1;
        pillar = mix(1, 0.4, smoothStep(2.4, ALIGNED_SECONDS, shown.alignedAge));
      } else if (view.plates[index].planet !== null) {
        lit = 0.12;
      }
      disc.lit = ease(disc.lit, lit, delta, 5);
      disc.pillar = ease(disc.pillar, pillar, delta, 4);
    });
  }

  // Where another player stands: by their triangle, or on the main floor.
  function guardianSpot(station, index) {
    if (station >= 0 && station < 4) {
      const [x, y, z] = TRIANGLE_CENTRES[station];
      return [x - Math.sign(x) * 2.6 + (index - 1) * 0.8, y, z + 2.6];
    }
    return [(index - 1) * 2.2, 0.02, 7.2];
  }

  function updateFigures(view, delta, seconds) {
    const isPlaying = view.phase === "align" || view.phase === "centre";
    shown.centurions = shown.centurions.map((amount, index) => {
      let wanted = 0;
      if (isPlaying && index < view.centurions) {
        wanted = 1;
      }
      return ease(amount, wanted, delta, 9);
    });
    shown.lieutenants = shown.lieutenants.map((amount, index) => {
      let wanted = 0;
      if (isPlaying && view.triangles[index].lieutenant > 0) {
        wanted = 1;
      }
      return ease(amount, wanted, delta, 9);
    });
    shown.flinches = shown.flinches.map((amount) => {
      return ease(amount, 0, delta, 5);
    });
    figures.updateCenturions(seconds, shown.centurions);
    figures.updateLieutenants(seconds, shown.lieutenants, shown.flinches);
    const others = view.seats.filter((seat) => {
      return !seat.isYou;
    });
    figures.updateGuardians(seconds, delta, others.map((seat, index) => {
      return guardianSpot(seat.station, index);
    }), isReduced);
  }

  function updateTrails(view, delta, seconds) {
    const trails = [];
    if (view.shift !== null) {
      for (const move of view.shift.moves) {
        trails.push({ from: lights.planets[move.planet].position, to: planetHome(move.to), lift: 2.2 + (move.planet % 3) * 1.1, isHeld: false, reach: 0 });
      }
    }
    for (const seat of view.seats) {
      if (seat.holding !== null) {
        trails.push({ from: lights.planets[seat.holding].position, to: null, lift: 0, isHeld: true, reach: planetRadius(shown.places[seat.holding]) });
      }
    }
    lights.setTrails(trails, seconds);
    let wantedShard = 0;
    if (view.shift !== null && view.shift.isShardUp) {
      wantedShard = 1;
    }
    shown.shard = ease(shown.shard, wantedShard, delta, 8);
    lights.setShard([SHARD_SPOT[0], SHARD_SPOT[1] + Math.sin(seconds * 1.4) * 0.12, SHARD_SPOT[2]], shown.shard, seconds);
  }

  const projected = new THREE.Vector3();

  // Where a spot in the room is on the screen, in pixels, or null when it's behind you.
  function screenSpot(position) {
    projected.set(...position).project(camera);
    if (projected.z > 1) {
      return null;
    }
    return { x: (projected.x * 0.5 + 0.5) * width, y: (0.5 - projected.y * 0.5) * height };
  }

  // How many pixels a length in metres takes up at a spot.
  function screenLength(position, metres) {
    const distance = camera.position.distanceTo(projected.set(...position));
    return (metres / distance / Math.tan((camera.fov * Math.PI) / 360)) * (height / 2);
  }

  // Where every planet is on the screen: { place, x, y, radius } in pixels.
  function planetCircles() {
    const circles = [];
    lights.planets.forEach((planet, index) => {
      const spot = screenSpot(planet.position);
      if (spot !== null && planet.size > 0.1) {
        circles.push({ place: shown.places[index], ...spot, radius: screenLength(planet.position, planet.size) });
      }
    });
    return circles;
  }

  // The spots a tag can have round its thing: { side, x, top }, the one it had last time first.
  // Only a tag that must be read may stand anywhere but under or over a planet.
  function tagSpots({ tag, position, reach, rank }, half, tall) {
    const spot = screenSpot(position);
    if (spot === null) {
      return [];
    }
    const spots = [{ side: "below", x: spot.x, top: spot.y + reach }, { side: "above", x: spot.x, top: spot.y - reach - tall }];
    if (rank >= 3 && reach > 0) {
      spots.push({ side: "right", x: spot.x + reach + half, top: spot.y - tall / 2 }, { side: "left", x: spot.x - reach - half, top: spot.y - tall / 2 });
      // One line further up, where three lit planets stand close together.
      spots.push({ side: "higher", x: spot.x, top: spot.y - reach - tall * 2.15 - 2 });
      // Better on its own planet than nowhere.
      spots.push({ side: "over", x: spot.x, top: spot.y - tall / 2 });
    }
    return [...spots.filter(({ side }) => { return side === tag.side; }), ...spots.filter(({ side }) => { return side !== tag.side; })];
  }

  // Puts the wanted tags where they cover neither each other nor somebody else's planet, the
  // most important first, or leaves them out. A tag likes to stay on the side it was on.
  function placeTags(wanted) {
    const small = width < NARROW_WIDTH;
    let letter = 7.4;
    let padding = 14;
    let tall = 18;
    if (small) {
      letter = 6.3;
      padding = 8;
      tall = 15;
    }
    const taken = [];
    const circles = planetCircles();
    // Whether a box lies over a planet that isn't the one it names.
    function coversPlanet(box, place) {
      return circles.some((circle) => {
        const nearX = Math.min(box.right, Math.max(box.left, circle.x));
        const nearY = Math.min(box.bottom, Math.max(box.top, circle.y));
        return circle.place !== place && Math.hypot(nearX - circle.x, nearY - circle.y) < circle.radius * 0.94;
      });
    }
    wanted.sort((first, second) => { return second.rank - first.rank; });
    for (const item of wanted) {
      const { tag, text } = item;
      const half = (text.length * letter + padding) / 2;
      let found = null;
      if (text !== "") {
        for (const { side, x, top } of tagSpots(item, half, tall)) {
          const box = { left: x - half, right: x + half, top, bottom: top + tall };
          const isInside = box.right > 0 && box.left < width && box.top > -tall / 2 && box.bottom < height + tall / 2;
          const isClear = side === "over" || !coversPlanet(box, item.place);
          const isFree = isInside && isClear && taken.every((other) => {
            return box.right < other.left || box.left > other.right || box.bottom < other.top || box.top > other.bottom;
          });
          if (isFree) {
            tag.side = side;
            taken.push(box);
            found = { x, y: top };
            break;
          }
        }
      }
      setTag(tag, text, found);
    }
  }

  // Writes one tag, touching the page only when something is different.
  function setTag(tag, text, spot) {
    const isShown = spot !== null;
    if (isShown !== tag.isShown) {
      tag.isShown = isShown;
      tag.element.style.display = "none";
      if (isShown) {
        tag.element.style.display = "block";
      }
    }
    if (!isShown) {
      return;
    }
    if (tag.text !== text) {
      tag.text = text;
      tag.element.textContent = text;
    }
    const transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, 0)`;
    if (tag.transform !== transform) {
      tag.transform = transform;
      tag.element.style.transform = transform;
    }
  }

  function updateTags(view, now) {
    const kinds = litKinds(view, now);
    const isPlaying = view.phase === "align" || view.phase === "centre";
    const words = { L: "Light", D: "Dark" };
    const { station, holding } = view.seats[view.you];
    const wanted = [];
    for (let place = 0; place < PLANET_COUNT; place += 1) {
      const home = planetHome(place);
      let text = "";
      if (isPlaying && place < CENTRE_START) {
        text = placeName(place);
      }
      const kind = kinds.get(place);
      if (isPlaying && kind !== undefined) {
        text = `${placeName(place)} ${words[kind]}`;
        // On a phone there is only room for the word that matters.
        if (place >= CENTRE_START || width < NARROW_WIDTH) {
          text = words[kind];
        }
      }
      // Lit ones matter most, then the planet you hold, then your triangle and the one across.
      let rank = 0;
      if (kind !== undefined) {
        rank = 3;
      } else if (holding !== null && shown.places[holding] === place) {
        rank = 2;
      } else if (Math.floor(place / 6) === Math.floor(station / 2)) {
        rank = 1;
      }
      // In a small picture the names nobody needs right now only get in the way.
      if (rank === 0 && width < NARROW_WIDTH && (kinds.size > 0 || holding !== null)) {
        text = "";
      }
      wanted.push({ place, tag: tags[place], text, position: home, reach: screenLength(home, planetRadius(place) + 0.1), rank });
    }
    // The word for each plate once it is lit, so that nothing is told by colour alone.
    lights.plates.forEach((disc, index) => {
      let text = "";
      if (view.aligned !== null && disc.lit > 0.5) {
        text = words[view.aligned.plates[index]];
      }
      const [x, y, z] = PLATE_CENTRES[index];
      wanted.push({ tag: tags[PLANET_COUNT + index], text, place: CENTRE_START + index, position: [x, y, z + 1.6], reach: 0, rank: 3 });
    });
    placeTags(wanted);
  }

  // Moves everything on by `delta` seconds and draws the picture.
  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed) {
      return;
    }
    let seconds = performance.now() / 1000;
    if (isReduced) {
      seconds = 12;
    }
    const now = gameNow();
    // Violet haze at the entrance, teal once the encounter is on.
    let mood = 1;
    if (view.phase === "intro") {
      mood = 0;
    }
    shown.mood = ease(shown.mood, mood, delta, 0.9);
    if (isReduced) {
      shown.mood = mood;
    }
    place3d.setMood(shown.mood);
    place3d.update(seconds);
    if (explorer === null) {
      updateCamera(view, delta, seconds);
    } else {
      explorer.beforeDraw({ seconds, delta });
    }
    updateAligned(view, delta);
    if (explorer === null) {
      updateCurtain(view, delta);
    }
    updateWipe(view, delta);
    updatePlanets(view, delta, seconds, now);
    updatePlates(view, delta);
    updateFigures(view, delta, seconds);
    updateTrails(view, delta, seconds);
    lights.update(seconds);
    lights.updateSparks(seconds, delta, isReduced);
    camera.updateMatrixWorld();
    if (finish !== null) {
      renderer.info.reset();
      finish.render(scene, camera);
      return;
    }
    updateTags(view, now);
    renderer.render(scene, camera);
  }

  function frame() {
    frameRequest = null;
    if (isDestroyed) {
      return;
    }
    const time = performance.now();
    sharpness.noteFrame(time - previousFrameAt);
    const delta = Math.min(0.25, (time - previousFrameAt) / 1000);
    previousFrameAt = time;
    draw(delta);
    askForFrame();
  }

  // Keeps the loop going, but not while the page is hidden or motion is reduced.
  function askForFrame() {
    if (explorer === null && frameRequest === null && !isDestroyed && !isReduced && !document.hidden) {
      frameRequest = requestAnimationFrame(frame);
    }
  }

  let settleTimer = null;

  // With reduced motion: draws a few pictures over half a second, so that things fade, then stops.
  function drawStill(stepsLeft) {
    clearTimeout(settleTimer);
    if (explorer !== null) {
      return;
    }
    draw(0.09);
    // Another still may have cut the last fade short, so the curtain always gets to its end.
    const isCurtainFading = shown.curtain > 0 && shown.curtain < 1;
    if ((stepsLeft > 0 || isCurtainFading) && !isDestroyed && isReduced) {
      settleTimer = setTimeout(() => {
        drawStill(Math.max(0, stepsLeft - 1));
      }, 70);
    }
  }

  /* Tapping things. */

  // Everything that can be tapped in the view now: { target, position, radius
  // (metres), isWanted (somewhere the planet you hold can go) }.
  function tapSpots(view) {
    const spots = [];
    const isPlaying = view.phase === "align" || view.phase === "centre";
    if (!isPlaying) {
      return spots;
    }
    for (let index = 0; index < view.centurions; index += 1) {
      const [x, y, z] = figures.centurionHome(index);
      spots.push({ target: { k: "centurion" }, position: [x, y + 1.7, z], radius: 1.6 });
    }
    view.triangles.forEach((triangle, index) => {
      if (triangle.lieutenant > 0) {
        const [x, y, z] = lieutenantSpot(index);
        spots.push({ target: { k: "lieutenant", n: index }, position: [x, y + 1.9, z], radius: 1.6 });
      }
    });
    if (view.shift !== null && view.shift.isShardUp) {
      spots.push({ target: { k: "shard" }, position: SHARD_SPOT, radius: 1.3 });
    }
    let kind = "take";
    // The triangle the planet in your hands can go to, or null.
    let wantedTriangle = null;
    const { holding } = view.seats[view.you];
    if (holding !== null) {
      kind = "send";
      const heldAt = shown.places[holding];
      if (view.phase === "align" && heldAt !== null && heldAt !== undefined && heldAt < CENTRE_START) {
        wantedTriangle = facingTriangle(triangleOf(heldAt));
      }
    }
    let placeCount = CENTRE_START;
    if (kind === "send" && view.phase === "centre") {
      placeCount = PLANET_COUNT;
    }
    for (let place = 0; place < placeCount; place += 1) {
      const isWanted = wantedTriangle !== null && triangleOf(place) === wantedTriangle;
      spots.push({ target: { k: kind, p: place }, position: planetHome(place), radius: planetRadius(place), isWanted });
      if (place >= CENTRE_START) {
        spots.push({ target: { k: kind, p: place }, position: PLATE_CENTRES[place - CENTRE_START], radius: 1.8, isWanted: true });
      }
    }
    return spots;
  }

  // The thing under a point of the screen, or null. The closest fit wins, and small things
  // are never harder to hit than a 44 pixel button.
  function targetAt(clientX, clientY) {
    if (shown.view === null) {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    let best = null;
    let bestShare = 1;
    for (const { target, position, radius, isWanted } of tapSpots(shown.view)) {
      const spot = screenSpot(position);
      if (spot === null) {
        continue;
      }
      const reach = Math.max(22, screenLength(position, radius));
      let share = Math.hypot(spot.x - (clientX - box.left), spot.y - (clientY - box.top)) / reach;
      // Where planets crowd each other, one you can send to beats one you can't.
      if (share < 1 && isWanted === true) {
        share *= 0.45;
      }
      if (share < bestShare) {
        best = target;
        bestShare = share;
      }
    }
    return best;
  }

  function onClick(event) {
    if (shown.wipeAge !== null) {
      shown.wipeAge = null;
      return;
    }
    if (shown.alignedAge !== null && shown.alignedAge < ALIGNED_SECONDS) {
      shown.alignedAge = LONG_AFTER_SECONDS;
      shown.cameraShare = 1;
      return;
    }
    const target = targetAt(event.clientX, event.clientY);
    if (target !== null && onPress !== null) {
      onPress(target);
    }
  }

  function onPointerMove(event) {
    if (event.pointerType !== "mouse") {
      return;
    }
    canvas.style.cursor = "default";
    if (targetAt(event.clientX, event.clientY) !== null) {
      canvas.style.cursor = "pointer";
    }
  }

  function onVisibilityChange() {
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away; it can hand them back later.
  function onContextLost(event) {
    event.preventDefault();
  }

  function onContextRestored() {
    renderer.shadowMap.needsUpdate = true;
    if (isReduced) {
      drawStill(1);
    }
  }

  function resize() {
    width = Math.max(1, wrapper.clientWidth);
    height = Math.max(1, wrapper.clientHeight);
    renderer.setSize(width, height, false);
    if (finish !== null) {
      finish.setSize(renderer.domElement.width, renderer.domElement.height);
    }
    for (const { element } of tags) {
      element.style.fontSize = "12px";
      element.style.padding = "1px 7px";
      if (width < NARROW_WIDTH) {
        element.style.fontSize = "10px";
        element.style.padding = "0 4px";
      }
    }
    if (isReduced) {
      drawStill(0);
    }
  }

  if (explorer === null) {
    canvas.addEventListener("click", onClick);
    canvas.addEventListener("pointermove", onPointerMove);
  } else {
    explorer.onReady({ THREE, scene, camera, renderer });
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibilityChange);
  const observer = new ResizeObserver(resize);
  observer.observe(wrapper);
  resize();

  // Frees everything the scene made: models, materials, pictures and the canvas.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    isDestroyed = true;
    clearTimeout(settleTimer);
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
    }
    observer.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    scene.traverse((item) => {
      if (item.geometry !== undefined) {
        item.geometry.dispose();
      }
      if (item.material !== undefined) {
        item.material.dispose();
      }
      if (item.isInstancedMesh || item.isLight) {
        item.dispose();
      }
    });
    painter.dispose();
    if (finish !== null) {
      finish.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
    wrapper.remove();
  }

  const room = {
    update(view, time) {
      const previous = shown.view;
      shown.gameTime = time;
      shown.gameTimeAt = performance.now();
      const isChanged = previous === null || JSON.stringify({ ...previous, t: 0 }) !== JSON.stringify({ ...view, t: 0 });
      noticeChanges(previous, view);
      shown.view = view;
      if (previous === null) {
        shown.mood = 1;
        if (view.phase === "intro") {
          shown.mood = 0;
        }
      }
      if (isReduced && isChanged) {
        drawStill(8);
      }
      askForFrame();
    },
    setMotionReduced(flag) {
      isReduced = Boolean(flag);
      previousFrameAt = performance.now();
      if (isReduced) {
        drawStill(8);
      }
      askForFrame();
    },
    // Says which share of the picture, from the right, the page has laid a card over.
    setCovered(share) {
      if (share !== coveredShare) {
        coveredShare = share;
        if (isReduced) {
          drawStill(0);
        }
      }
    },
    resize,
    destroy,
    isWebGl() {
      return !isDestroyed;
    },
    // For the test page: what the last picture cost.
    drawnCounts() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
  if (explorer !== null) {
    // What Explore needs besides the camera, and what its own parts of the hall are made with.
    room.explorerTools = {
      uniforms: place3d.uniforms,
      textures,
      materials: place3d.materials,
      setCurtain: place3d.setCurtain,
      drawNow(delta) {
        draw(delta);
      },
      setPixelRatio(ratio) {
        renderer.setPixelRatio(ratio);
        resize();
      },
    };
  }
  return room;
}
