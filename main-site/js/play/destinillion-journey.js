// Destinillion's journey scene: the 3D flight across the solar system that
// plays after each answer that fits. The play module calls
// createJourneyScene(container, options) once when the game screen opens,
// then flyTo(distance, tierName) after each answer, showWrong() for a name
// that does not fit, showStall() when time runs out, showFinish(total) at the
// end, and dispose() when the screen closes.
//
// What this module promises the game:
// - Every Promise it returns settles, even in a hidden tab, after the WebGL
//   context is lost, or after dispose(): the game never waits on a picture.
// - Reduced motion (the setting passed in, prefers-reduced-motion, or the
//   site's background setting "off") means no animation loop at all: every
//   move is a short fade to black, a cut and a fade back (WCAG 2.3.3).
// - Nothing flashes: the Sun pass changes brightness once, smoothly, and the
//   "One in a Destinillion" ring grows and fades once (WCAG 2.3.1).
// - The plain still view is used only when WebGL 2 is missing, Three.js cannot be
//   loaded, or the graphics card took the view away. In the last case one new view is
//   built quietly and takes over; after a second loss the still view stays.
// - The canvas is aria-hidden. Everything a player must read (name cards, the
//   distance meter, toasts) is HTML drawn by the play module.
//
// Loading: how much is drawn depends on the device's class (space/device.js), and
// the maps are chosen so that the whole route fits into its memory
// (space/map-plan.js). prepareAll() builds every world once, before the game; after
// that nothing is loaded, built or freed until the view closes, so no flight has to
// wait for anything. Worlds are only put into the scene and taken out of it.
//
// The look is that of a camera in space: one white Sun on the worlds, black
// shadows, the real stars, and an exposure set for sunlit planets. The sky is
// nearly black, with a trace of each place's Destiny colour (PLACE_GRADES), and
// the worlds carry a Destiny tint of their own (space/destiny-grades.js).
//
// Art and IP: the planets come from destinillion-bodies.js (NASA and USGS maps
// that are free to use). Nessus and Kepler have no real photographs: they are rebuilt from
// pictures of Destiny 2, copyright Bungie, Inc. (images/destinillion/space/CREDITS.md).
// The Reef's slabs and light and the ship (space/ship.js) are our own design. The
// Dreadnaught (space/dreadnaught-ship.js) and the Leviathan (space/leviathan-ship.js) are modelled
// from scratch after Destiny's pictures; no game file is used. The Traveler and other Bungie
// structures are not modelled.

import { graphicsQuality } from "../graphics-quality.js";
import { STOPS, ROUTE_END, distanceText, stopIndexForDistance } from "../games/destinillion-route.js";
import { createBody, BODY_IDS, backdropFor, mapFilesFor, mapFilesOf } from "./destinillion-bodies.js";
import { currentTrouble } from "./destinillion-trouble.js";
import { classFor, isDeviceClass, lighterClass, pixelRatioFor, profileFor, readDeviceFacts } from "./space/device.js";
import { levelFor, sizedMap } from "./space/levels.js";
import { bufferBytes, planForDevice } from "./space/map-plan.js";
import { createMapLoader } from "./space/maps.js";
import { createLedger, textureBytes } from "./space/memory.js";
import { giveTurn, waitForGraphics } from "./space/waiting.js";
import { buildShip } from "./space/ship.js";
import { buildSky } from "./space/sky.js";
import { standInTint } from "./space/destiny-grades.js";
import { canDrawGlare, createGlare } from "./space/glare.js";

/* Settings that never change. */

// How each answer tier flies (SPEC-3D section 5). Durations match the flight
// sounds: flight-short 1.1 s, flight-medium 1.9 s, flight-long 2.6 s (its
// tail fades after the ship stops). chaseBehind and chaseUp place the chase
// camera; extraFov widens the view at mid-flight; trailScale widens the
// contrail. The extras: a glow at the nozzles, coloured speed streaks,
// sparkles shed along the trail, and the single breakthrough ring.
const TIER_FLIGHTS = {
  common: { duration: 1100, chaseBehind: 6.3, chaseUp: 1.7, extraFov: 0, trailScale: 1.0, colour: "#d8d2ca", hasGlow: false, hasStreaks: false, hasSparkles: false, hasRing: false, hasSwing: false },
  uncommon: { duration: 1900, chaseBehind: 6.6, chaseUp: 1.75, extraFov: 2, trailScale: 1.1, colour: "#5fd17a", hasGlow: false, hasStreaks: false, hasSparkles: false, hasRing: false, hasSwing: false },
  rare: { duration: 1900, chaseBehind: 6.9, chaseUp: 1.8, extraFov: 3, trailScale: 1.2, colour: "#6aa6ff", hasGlow: true, hasStreaks: false, hasSparkles: false, hasRing: false, hasSwing: false },
  legendary: { duration: 2600, chaseBehind: 7.5, chaseUp: 1.95, extraFov: 5, trailScale: 1.3, colour: "#b27bff", hasGlow: true, hasStreaks: true, hasSparkles: false, hasRing: false, hasSwing: false },
  exotic: { duration: 2600, chaseBehind: 7.8, chaseUp: 2.0, extraFov: 6, trailScale: 1.4, colour: "#ffd24a", hasGlow: true, hasStreaks: true, hasSparkles: true, hasRing: false, hasSwing: false },
  destinillion: { duration: 2600, chaseBehind: 8.3, chaseUp: 2.1, extraFov: 8, trailScale: 1.5, colour: "#f4f0ff", hasGlow: true, hasStreaks: true, hasSparkles: true, hasRing: true, hasSwing: true },
  bonus: { duration: 1100, chaseBehind: 6.3, chaseUp: 1.7, extraFov: 0, trailScale: 1.0, colour: "brand", hasGlow: false, hasStreaks: false, hasSparkles: false, hasRing: false, hasSwing: false },
};

// Reduced motion: the fade to black and back, in total.
const CUT_FADE_MILLISECONDS = 250;

// The engine flame grows from idle to full in this long (the "fits" verdict).
const IGNITION_MILLISECONDS = 350;

// Time ran out: the flame sputters out and the ship drifts back.
const STALL_MILLISECONDS = 800;

// A name that does not fit: the ship wobbles and the camera trembles a little.
const WOBBLE_MILLISECONDS = 300;

// The finish shot: a hold on the last view while the overview is made ready,
// then a crane up to the whole flown route, then a hold on the route.
// - The ready hold waits for the stand-in planets and one hidden warm-up
//   draw, but never longer than FINISH_WARM_LIMIT_MILLISECONDS.
// - The shot runs on its own clock: each drawn frame moves it on by its real
//   time, but by at most FINISH_STEP_LIMIT_MILLISECONDS, so one slow frame
//   slows the shot down instead of skipping most of it.
// - FINISH_CEILING_MILLISECONDS is the most the crane and the hold may take
//   on the wall clock, so a very slow device still moves on.
const FINISH_CRANE_MILLISECONDS = 1800;
const FINISH_HOLD_MILLISECONDS = 2000;
const FINISH_STEP_LIMIT_MILLISECONDS = 100;
const FINISH_WARM_LIMIT_MILLISECONDS = 1500;
const FINISH_CEILING_MILLISECONDS = 6000;
// Frames drawn on the last view after the warm-up draw, before the crane
// starts (the warm-up's one slow frame lands here, while nothing moves).
const FINISH_SETTLE_FRAMES = 2;

// A stop counts as "arrived at" from its distance to this many units past it
// (SPEC-FINAL 3.3). Inside that window the ship rests beside the body.
const ARRIVE_WINDOW = 60;

// Past Kepler the ship carries straight on, this many world units per unit
// of distance.
const BEYOND_UNITS_PER_DISTANCE = 0.05;
// How far past Kepler the camera takes to turn from it to the dark ahead, so
// that the planet slides out of the view behind the ship.
const BEYOND_TURN_DISTANCE = 160;

// The resident window: bodies whose stops lie in [distance - behind,
// distance + ahead] are in the scene; the others wait outside it. The
// longest single flight is 1,000 (plus a 300 bonus), so the target of any
// flight is always there before the ship is.
const RESIDENT_BEHIND = 400;
const RESIDENT_AHEAD = 1200;
// While a flight runs, only places up to this far past its end join the scene.
const FLIGHT_LOOK_AHEAD = 300;

// Bodies further than this from the camera are not drawn (giants further).
const DRAW_DISTANCE = 700;
const GIANT_DRAW_DISTANCE = 1000;

// The game never waits for planet maps longer than this at start.
const READY_TIMEOUT_MILLISECONDS = 4000;

// The device's page counts as hidden when its graphics were lost if it came back into
// view no longer ago than this: phones take the graphics from hidden pages, and the
// page often hears of it only when it shows again.
const BACK_IN_VIEW_MILLISECONDS = 3000;

// Contrails: points live this long, the ribbon never grows longer than this
// many world units, and it is this wide at the nozzle.
const TRAIL_SECONDS = 1.1;
const TRAIL_POINT_LIMIT = 72;
const TRAIL_LENGTH_LIMIT = 8;
const TRAIL_WIDTH = 0.06;
const TRAIL_PEAK_ALPHA = 0.55;

// While nothing moves the scene draws at most this often, to save battery.
const IDLE_FRAME_MILLISECONDS = 1000 / 30;

// Adaptive resolution: busy frames are timed in windows of FRAME_WINDOW. A
// window slower than SLOW_FRAME_MILLISECONDS drops the render scale one
// step; four quick windows in a row raise it again.
const SLOW_FRAME_MILLISECONDS = 22.2;
const FAST_FRAME_MILLISECONDS = 17.2;
const FRAME_WINDOW = 40;
// A device too slow to fill a window in a whole flight is judged by the middle frame of
// that flight, if it drew at least this many.
const LEAST_FLIGHT_FRAMES = 10;
const MINIMUM_RENDER_SCALE = 0.5;
const RENDER_SCALE_STEP = 0.15;

// A device that needs longer than this for one frame, even at half sharpness, is
// too weak for its class (measured once, on the loading screen).
const TOO_SLOW_MILLISECONDS = 33;

// The shaders of a world are paid for by drawing it into a corner of the picture
// this many pixels wide and high.
const CORNER_PIXELS = 32;

// How often to look whether the ship is resting, for work that waits for that.
const REST_LOOK_MILLISECONDS = 120;

// How long nobody must have typed before loading goes on behind a prompt.
const TYPING_PAUSE_MILLISECONDS = 1500;

// The share of the loading bar for the downloads, and for the worlds. The rest is for the
// engines and the look round.
const DOWNLOAD_SHARE = 0.4;
const WORLD_SHARE = 0.5;

// The Sun is a real body in the scene (SPEC-3D 1.1). World units are not to
// scale. Every planet is lit from the true direction of the Sun, including
// through the sun-dive; a point light at its centre lights the ship.
const SUN_CENTRE = [-360, 0, -20];
const SUN_RADIUS = 36;
// The light intensity at which a white surface facing the Sun comes out as
// exactly white (Three.js divides by pi).
const SUN_INTENSITY_SCALE = Math.PI;

// The ship's flames, contrails and sparks are drawn after the worlds, whose
// soft edges make them see-through things too (orders 0 to 2).
const SHIP_GLOW_ORDER = 4;

// The sky dome follows the camera so it always looks infinitely far away.
const SKY_RADIUS = 2000;

// Saturn's rings lie in the plane its axial tilt sets: 18 degrees, leaning
// about the x axis (SPEC-3D 1.2 gives the tilt; the lean's direction was
// chosen so the whole route keeps at least 2 units off the ring plane inside
// the rings). The scene turns the Saturn it is given so its rings lie in
// this plane, whatever tilt the bodies module drew it with. The Dreadnaught
// stop sits just above the rings' lit face.
const SATURN_TILT_DEGREES = 18;

// The bodies in the world: where each sits and how big it is (SPEC-3D 1.2).
// `ids` lists the names destinillion-bodies.js may know it by, first match
// wins. `isGiant` bodies are drawn from further away. `isField` bodies are
// rock fields: the path is cleared through them.
const WORLD_BODIES = [
  { key: "earth", ids: ["earth"], centre: [0, 0, 0], radius: 10 },
  { key: "moon", ids: ["moon"], centre: [-38, 8, 30], radius: 3.2 },
  { key: "venus", ids: ["venus"], centre: [-190, -6, 92], radius: 9.5 },
  { key: "mercury", ids: ["mercury"], centre: [-315.5, 4, 102.2], radius: 4 },
  { key: "sun", ids: ["sun"], centre: SUN_CENTRE, radius: SUN_RADIUS, isAlwaysResident: true, isGiant: true },
  { key: "mars", ids: ["mars"], centre: [-185, -10, -190], radius: 7 },
  { key: "reef", ids: ["reef"], centre: [-40, 4, -225], radius: 14, isField: true },
  { key: "jupiter", ids: ["jupiter"], centre: [150, -20, -390], radius: 40, isGiant: true },
  { key: "io", ids: ["io"], centre: [112, 6, -262], radius: 3.6 },
  { key: "europa", ids: ["europa"], centre: [178, -6, -240], radius: 3.1 },
  { key: "saturn", ids: ["dreadnaught", "saturn"], centre: [440, -6, -380], radius: 30, isGiant: true, hasRings: true },
  { key: "titan", ids: ["titan"], centre: [478, -8, -262], radius: 4.2 },
  { key: "leviathan", ids: ["leviathan"], centre: [600, 14, -225], radius: 30, isField: true },
  { key: "nessus", ids: ["nessus"], centre: [690, 2, -205], radius: 5 },
  { key: "neptune", ids: ["neptune"], centre: [890, -10, -160], radius: 22, isGiant: true },
  { key: "kuiper", ids: ["kuiper"], centre: [1010, 6, -120], radius: 26, isField: true },
  { key: "heliopause", ids: ["heliopause"], centre: [1135, 14, -92], radius: 45, isField: true },
  { key: "kepler", ids: ["kepler"], centre: [1270, 0, -80], radius: 5 },
  { key: "edge", ids: ["edge"], centre: [1386, -3, -98], radius: 60, isField: true, isGiant: true },
];

// What each world is called while it is being made ready, and where along the route the
// ship is when it has the best view of it, for those that have no stop of their own.
const WORLD_TITLES = {
  earth: "Earth",
  moon: "the Moon",
  venus: "Venus",
  mercury: "Mercury",
  sun: "the Sun",
  mars: "Mars",
  reef: "the Reef",
  jupiter: "Jupiter",
  io: "Io",
  europa: "Europa",
  saturn: "Saturn",
  titan: "Titan",
  leviathan: "the Leviathan",
  nessus: "Nessus",
  neptune: "Neptune",
  kuiper: "the Kuiper belt",
  heliopause: "the heliopause",
  kepler: "Kepler",
  edge: "the edge of the map",
};
const VIEW_DISTANCES = { jupiter: 2500, edge: 7000 };

// Which neighbour's reflected sunlight faintly lights a moon's night side.
const FILL_SOURCES = { moon: "earth", io: "jupiter", europa: "jupiter", titan: "saturn" };

// The stand-in planets of the finish shot: a plain lit sphere per world body
// (a small copy of its map where it has one), so the overview shows every
// planet of the route even though the real bodies leave the scene once the ship is
// far past them. `colour` is the sphere's colour (and the fallback when a map
// does not load); `map` is the name of the planet's map ("" for none; the file
// is the one its body loads); `size` scales the
// radius (rock fields are shown smaller, as a hint rather than a ball). The
// Sun is always a real body and the edge is too far to matter.
const STAND_INS = {
  earth: { colour: "#46617e", map: "earth", size: 1 },
  moon: { colour: "#a5a3a0", map: "moon", size: 1 },
  venus: { colour: "#e2d6b4", map: "venus", size: 1 },
  mercury: { colour: "#8f8982", map: "mercury", size: 1 },
  mars: { colour: "#a97a58", map: "mars", size: 1 },
  reef: { colour: "#6c6266", map: "", size: 0.5 },
  jupiter: { colour: "#c4ab8e", map: "jupiter", size: 1 },
  io: { colour: "#d6cb94", map: "io", size: 1 },
  europa: { colour: "#cbc4b6", map: "europa", size: 1 },
  saturn: { colour: "#d6c49c", map: "saturn", size: 1 },
  titan: { colour: "#c49a58", map: "", size: 1 },
  leviathan: { colour: "#8f8468", map: "", size: 0.5 },
  nessus: { colour: "#93b5a5", map: "", size: 1 },
  neptune: { colour: "#9cc0cc", map: "neptune", size: 1 },
  kuiper: { colour: "#8c8480", map: "", size: 0.5 },
  heliopause: { colour: "#6c84a0", map: "", size: 0.5 },
  kepler: { colour: "#5c7a6c", map: "kepler", size: 1 },
};
// How much light of their own the stand-ins have, so that their night sides can
// still be found on what is really a map.
const STAND_IN_GLOW = 0.3;
// A stand-in's map is drawn this size, however big the file is.
const STAND_IN_MAP_WIDTH = 256;
const STAND_IN_MAP_HEIGHT = 128;
// The edges of its rings in Saturn radii: where the ring strips begin and end
// (RING_INNER and TORN_RING_OUTER in space/saturn.js).
const STAND_IN_RING_INNER = 1.2278;
const STAND_IN_RING_OUTER = 2.9;
// Stand-ins are built one at a time. Quietly, during play, each waits this long for
// the ship to rest.
const STAND_IN_STEP_MILLISECONDS = 400;

// Bodies whose sky layers, haze or motes belong to one stretch of the route
// (the bodies module fades them with setPresence): [first, last] distance
// where they are fully present. They fade in over the 250 before and out
// over the 250 after. Any body not listed stays fully present, save the Reef,
// which goes by REEF_SIGHT.
const PRESENCE_WINDOWS = {
  heliopause: [6150, 6700],
  edge: [6750, Infinity],
};

// A world that joins or leaves the scene while the ship rests fades in or out
// over this long.
const ARRIVAL_MILLISECONDS = 600;

// The Reef's rocks and its light can be seen only from this near its stop (first
// number: fully, second: not at all). From further off the belt is as empty as the
// real one looks: drawn small, its large rocks would be a heap beside Jupiter.
const REEF_SIGHT = [130, 240];

// The worlds that stand behind the Reef. They are lit from the front, which looks
// wrong before a light that shines from behind, so they show only once most of
// the Reef's light has gone.
const WORLDS_BEHIND_REEF = new Set(["jupiter", "io", "europa", "saturn", "titan"]);

// The route: one node per stop and waypoint (distance from the route
// module), plus two "via" nodes that bend the path round the Sun without a
// card. Points are the rest points of SPEC-3D 1.3, worked out there from each
// body's centre, its sun direction and the lit fraction wanted, and checked
// for clearance (the path keeps 1.5 radii from every body).
// framing: how the camera frames a ship resting there.
//   body   the body fills about 60% of the view, the ship lower right
//   sun    the Sun off to one side, the ship heading on
//   field  inside a rock field, looking along the path
//   rings  beside Saturn, looking down into the hole in its rings at the Dreadnaught
//   open   open space, looking at the body named by lookKey
//   giant  as body, but the camera looks toward lookPoint: something vast that lies far
//          from the middle of its body (the Leviathan, among its rocks)
//   via    not a rest place (no card, the camera never frames it)
// bodyKey: the body this place is about (used for residency and framing).
// Io, Europa and Titan rest on the side of their moon away from their giant,
// so the camera looks past the moon with Jupiter or Saturn filling the sky
// behind it.
const ROUTE_LAYOUT = [
  { id: "tower", point: [-10.8, 8.3, -25.6], framing: "body", bodyKey: "earth" },
  { id: "cosmodrome", point: [-7.2, 11.7, -10.8], framing: "body", bodyKey: "earth" },
  { id: "moon", point: [-40.3, 10.8, 38.9], framing: "body", bodyKey: "moon" },
  { id: "venus", point: [-208.7, 1.6, 109.3], framing: "body", bodyKey: "venus" },
  { id: "mercury", point: [-332.9, 8, 88.7], framing: "body", bodyKey: "mercury" },
  { id: "via-sun-in", distance: 1180, point: [-421.6, 12, 58.8], framing: "via", bodyKey: "sun" },
  { id: "sun", point: [-456, 14, -20], framing: "sun", bodyKey: "sun" },
  { id: "via-sun-out", distance: 1350, point: [-412, 8, -110.1], framing: "via", bodyKey: "sun" },
  { id: "mars", point: [-177.9, -4, -171.2], framing: "body", bodyKey: "mars" },
  { id: "reef", point: [-40, 4, -225], framing: "field", bodyKey: "reef", lookKey: "io" },
  { id: "io", point: [109.3, 7.9, -252.9], framing: "body", bodyKey: "io" },
  { id: "europa", point: [179.5, -5.2, -231.8], framing: "body", bodyKey: "europa" },
  { id: "dreadnaught", point: "dreadnaught", framing: "rings", bodyKey: "saturn" },
  { id: "titan", point: [481.5, -8.2, -251.2], framing: "body", bodyKey: "titan" },
  { id: "leviathan", point: [600, 14, -225], framing: "giant", bodyKey: "leviathan", lookPoint: [656, 10, -322] },
  { id: "nessus", point: [682.9, 6.6, -218.6], framing: "body", bodyKey: "nessus" },
  { id: "neomuna", point: [892.6, 5.8, -212.6], framing: "body", bodyKey: "neptune" },
  { id: "kuiper", point: [1010, 6, -120], framing: "field", bodyKey: "kuiper", lookKey: "kepler" },
  { id: "heliopause", point: [1135, 14, -92], framing: "open", bodyKey: "heliopause", lookKey: "kepler" },
  { id: "kepler", point: [1266.4, 4.6, -94.9], framing: "body", bodyKey: "kepler" },
];

// Which bodies stay built while the ship is near a stop, besides its own:
// the big neighbours that fill the sky there. The bodies module's
// backdropFor() adds to this list.
const EXTRA_BACKDROPS = {
  moon: ["earth"],
  io: ["jupiter"],
  europa: ["jupiter"],
  dreadnaught: ["saturn"],
  titan: ["saturn"],
  leviathan: ["saturn"],
  heliopause: ["kepler"],
  kepler: ["edge"],
};

// Each place's light. The planets set their own brightness (see
// space/surface.js), so the exposure stays near 1 and these mostly light the
// ship and choose the sky.
// sun: how strongly the Sun lights the ship, 1 being full daylight.
// bounce / bounceStrength: sunlight thrown back at the ship by the world
//   beside it, in that world's Destiny colour. Close to a large
//   world it is about a quarter of full daylight; far from any there is
//   next to none, and the side away from the Sun is black.
// rim / rimStrength: a thin light along the ship's edges, so it never sinks
//   into the black.
// haze / hazeStrength: the two colours of the faintest light in the far sky.
//   They follow the skies of Destiny's own orbit views. Space stays nearly
//   black: the glow is never brighter than 0.02.
// hazeSpread: 1 where those colours lie over the whole sky as one even glow, 0 or
//   left out where they stand in soft patches.
// stars: how well the stars show. A camera set for a sunlit planet sees few.
// Each grade blends in over the leg toward it.
const PLACE_GRADES = {
  tower: { sun: 0.95, sunColour: "#eef3ff", exposure: 1.0, bounce: "#86aee6", bounceStrength: 0.3, rim: "#ced8e3", rimStrength: 0.12, haze: ["#1d4a94", "#3a2f7a"], hazeStrength: 0.013, hazeSpread: 1, stars: 0.45 },
  cosmodrome: { sun: 0.95, sunColour: "#eef3ff", exposure: 1.0, bounce: "#86aee6", bounceStrength: 0.32, rim: "#ced8e3", rimStrength: 0.12, haze: ["#1d4a94", "#3a2f7a"], hazeStrength: 0.013, hazeSpread: 1, stars: 0.45 },
  moon: { sun: 0.95, sunColour: "#f6f4fa", exposure: 1.0, bounce: "#a3a9bd", bounceStrength: 0.28, rim: "#d4d8de", rimStrength: 0.1, haze: ["#2c3f66", "#4a3040"], hazeStrength: 0.019, hazeSpread: 1, stars: 0.5 },
  venus: { sun: 0.95, sunColour: "#fff7e6", exposure: 1.0, bounce: "#cdbf98", bounceStrength: 0.24, rim: "#e7e3d6", rimStrength: 0.12, haze: ["#6e5a1e", "#35401f"], hazeStrength: 0.015, hazeSpread: 1, stars: 0.45 },
  mercury: { sun: 1.0, sunColour: "#ffe6bf", exposure: 1.0, bounce: "#cf9a60", bounceStrength: 0.24, rim: "#e9e3d9", rimStrength: 0.12, haze: ["#8a5a22", "#5a2414"], hazeStrength: 0.01, hazeSpread: 1, stars: 0.45 },
  sun: { sun: 1.0, sunColour: "#ffdcae", exposure: 0.95, bounce: "#ff9a4a", bounceStrength: 0.05, rim: "#eee0cb", rimStrength: 0.3, haze: ["#a03c10", "#5a1408"], hazeStrength: 0.034, hazeSpread: 1, stars: 0.3 },
  mars: { sun: 0.95, sunColour: "#ffe8d2", exposure: 1.0, bounce: "#c99572", bounceStrength: 0.28, rim: "#d4c5b9", rimStrength: 0.12, haze: ["#6a2c1c", "#1a2c50"], hazeStrength: 0.015, hazeSpread: 1, stars: 0.5 },
  reef: { sun: 0.95, sunColour: "#ece6ff", exposure: 1.0, bounce: "#9076dc", bounceStrength: 0.12, rim: "#b9a2ff", rimStrength: 0.4, haze: ["#2a1c96", "#2a1c96"], hazeStrength: 0.002, stars: 0.5 },
  io: { sun: 0.95, sunColour: "#f6f4d2", exposure: 1.0, bounce: "#aeb07a", bounceStrength: 0.26, rim: "#ddd5c3", rimStrength: 0.12, haze: ["#1c5a50", "#38481c"], hazeStrength: 0.026, hazeSpread: 1, stars: 0.55 },
  europa: { sun: 0.95, sunColour: "#e6eeff", exposure: 1.0, bounce: "#7f9fd8", bounceStrength: 0.26, rim: "#dae1e6", rimStrength: 0.12, haze: ["#1a3f94", "#2a2a70"], hazeStrength: 0.012, hazeSpread: 1, stars: 0.55 },
  dreadnaught: { sun: 0.9, sunColour: "#fff0d2", exposure: 1.0, bounce: "#d2ac70", bounceStrength: 0.32, rim: "#d3d5c3", rimStrength: 0.12, haze: ["#5c4e1c", "#2a3a4a"], hazeStrength: 0.026, hazeSpread: 1, stars: 0.55 },
  titan: { sun: 0.9, sunColour: "#ecf6ea", exposure: 1.0, bounce: "#84c0b4", bounceStrength: 0.26, rim: "#d4caba", rimStrength: 0.12, haze: ["#14606a", "#2a3a2a"], hazeStrength: 0.026, hazeSpread: 1, stars: 0.6 },
  leviathan: { sun: 0.95, sunColour: "#ffeccb", exposure: 1.0, bounce: "#c69a58", bounceStrength: 0.04, rim: "#bccbe0", rimStrength: 0.55, haze: ["#6a5424", "#3a2010"], hazeStrength: 0.028, hazeSpread: 1, stars: 1.0 },
  nessus: { sun: 0.95, sunColour: "#fff8ec", exposure: 1.0, bounce: "#8fb5a4", bounceStrength: 0.28, rim: "#b9dccb", rimStrength: 0.14, haze: ["#1a7a40", "#1a7044"], hazeStrength: 0.036, hazeSpread: 1, stars: 0.6 },
  neomuna: { sun: 0.9, sunColour: "#e6f2ff", exposure: 1.0, bounce: "#6ab0e6", bounceStrength: 0.3, rim: "#bfd3d9", rimStrength: 0.16, haze: ["#125a94", "#1c2c84"], hazeStrength: 0.014, hazeSpread: 1, stars: 0.65 },
  kuiper: { sun: 0.9, sunColour: "#eef2fa", exposure: 1.0, bounce: "#7a90b4", bounceStrength: 0.03, rim: "#bec4ca", rimStrength: 0.18, haze: ["#1a3a6a", "#1c4a54"], hazeStrength: 0.022, hazeSpread: 1, stars: 1.0 },
  heliopause: { sun: 0.85, sunColour: "#e6f0ff", exposure: 1.0, bounce: "#6a94c4", bounceStrength: 0.03, rim: "#b3bfc9", rimStrength: 0.2, haze: ["#164a8a", "#1a5a6a"], hazeStrength: 0.034, hazeSpread: 1, stars: 1.0 },
  kepler: { sun: 0.85, sunColour: "#fffaf4", exposure: 1.0, bounce: "#8fb3a4", bounceStrength: 0.24, rim: "#b4c8c4", rimStrength: 0.18, haze: ["#0e6a64", "#4a2c6a"], hazeStrength: 0.005, stars: 1.0 },
  beyond: { sun: 0.85, sunColour: "#fffaf4", exposure: 1.0, bounce: "#7c948c", bounceStrength: 0.03, rim: "#b4c8c4", rimStrength: 0.2, haze: ["#0e6a64", "#4a2c6a"], hazeStrength: 0.005, stars: 1.0 },
};

/* The public entry point. */

// Where the files live unless the options say otherwise: the vendored
// Three.js build (vendor/three/README.md) and the planet maps.
const DEFAULT_THREE_URL = "/vendor/three/three.site.r187b.min.js";
const DEFAULT_TEXTURE_BASE = "/images/destinillion/space/";

// The site paths of the files a scene with the default options loads on
// this device: the Three.js build, and the planet maps in the sizes that a view of class
// `className` uses (space/device.js; left out, the class this device would get now).
// js/offline-warm.js asks the service worker to keep exactly these for offline play.
export function offlineFiles(className) {
  let chosenClass = className;
  if (chosenClass === undefined) {
    chosenClass = classFor({ trouble: currentTrouble() });
  }
  const profile = profileFor(chosenClass, graphicsQuality());
  if (profile === null) {
    return [];
  }
  const files = [DEFAULT_THREE_URL];
  const level = levelFor(profile.quality, planForDevice(profile, window.devicePixelRatio));
  for (const fileName of mapFilesFor(level)) {
    files.push(DEFAULT_TEXTURE_BASE + fileName);
  }
  return files;
}

// Builds the journey scene inside `container` (an element the game sizes
// with CSS; it should be position: relative) and returns its controls once
// the first frame is drawn (or the still view is up). Options:
//   reducedMotion  true to cut with a fade instead of flying. The scene also
//                  honours prefers-reduced-motion and html[data-motion="off"]
//                  by itself, live.
//   overviewOnly   true for the score page's map: no flights, only the Sun and
//                  the stand-in planets, then showOverview(legs, total)
//   quality        "ultra", "high", "medium" or "low"; the player's choice if left out.
//                  The device's class may draw less than that, never more
//   deviceClass    the class of device to draw for, a name from space/device.js.
//                  Left out, the device's own, lighter after crashes
//   waitsForWorlds false to be ready as soon as the engine is up, for a caller that
//                  runs prepareAll() next. Left out, the worlds round the ship
//                  are waited for (at most 4 seconds)
//   measuresSpeed  false to leave out the look at how fast the device draws, for tests
//                  on software graphics
//   textureBase    URL folder of the planet maps (ending in "/")
//   threeUrl       URL of the vendored Three.js build (three.site.r187b.min.js)
//   accentColor    optional CSS colour for the canopy (default: the
//                  container's --brand)
//   startDistance  optional distance the ship starts at (a resumed run)
//   onArrive(stop) called for each stop or waypoint the ship reaches, in
//                  order, with the STOPS entry from destinillion-route.js
//   onStall()      called when the stall animation has played
//   onViewChange(isWebGl)  called when the 3D view had to give way to the still view
//                  (false) and when a new one has taken over (true)
// The controls: flyTo(distance, tierName), showWrong(), showStall(),
// showFinish(totalDistance), skipFinish(), finishLimitMilliseconds(),
// showOverview(legs, totalDistance), setReducedMotion(flag), resize(), pause(),
// resume(), dispose(), getStats(), and the extras ignite(), jumpTo(distance),
// setAccentColor(colour), projectWorldPoint(point), projectStops() and isWebGl().
// For the loading screen and for keeping a view between games: element (the
// container), prepareAll(wishes), isPrepared(), isLost(), hasMissingMaps(), resetRun(),
// noteTyping() and countedMemory().
export async function createJourneyScene(container, options) {
  const settings = readOptions(container, options);
  const motion = watchMotionPreference(settings.reducedMotion);
  // The view that is showing, and the class it is drawn for.
  let active = null;
  let className = settings.deviceClass;
  let isDisposed = false;
  let isPaused = false;
  // After a lost context one new view is tried, and after a look at the speed one
  // lighter one. Then it stays as it is.
  let canTryAgain = true;
  let canGoLighter = settings.measuresSpeed;
  let isLost = false;
  // The Promise of a new view being made behind the still view, or null.
  let replacing = null;
  // The running prepareAll(), { wishes, promise }, or null.
  let preparation = null;
  // Ends a view that is still being made when this scene is disposed of.
  const closing = new AbortController();

  // Shows the still view at `distance` in place of what is there. `hasFinished` says
  // whether the run is over.
  function showStillView(distance, hasFinished) {
    if (active !== null) {
      active.dispose();
    }
    settings.startDistance = distance;
    active = createStillView(container, settings, hasFinished);
  }

  // Resolves when the page can be seen, or when this scene is disposed of. A phone that
  // is short of memory takes the graphics from hidden pages first, so nothing new is
  // made on one.
  async function untilPageVisible() {
    while (document.visibilityState === "hidden" && !isDisposed) {
      await new Promise((resolve) => {
        document.addEventListener("visibilitychange", resolve, { once: true, signal: closing.signal });
        closing.signal.addEventListener("abort", resolve, { once: true });
      });
    }
  }

  // Uses up the one new try after the graphics card took a view away. Returns whether
  // there was one. A touch device goes one class down with it, unless the page was
  // hidden: phones take the graphics from hidden pages, which says nothing about how
  // strong they are.
  function takeNewTry(wasHidden) {
    if (!canTryAgain) {
      return false;
    }
    canTryAgain = false;
    if (readDeviceFacts(null).isTouch && !wasHidden) {
      className = lighterClass(className);
    }
    return true;
  }

  // Makes a 3D view for the class of the moment. Resolves with it, or with null when
  // there cannot be one. `waitsForWorlds` as in the options.
  async function open3dView(waitsForWorlds) {
    const profile = profileFor(className, settings.quality);
    if (profile === null || isDisposed) {
      return null;
    }
    const startsReduced = motion.isReduced();
    try {
      const THREE = await import(settings.threeUrl);
      const view = await createWebGlView(THREE, container, settings, {
        profile,
        startsReduced,
        waitsForWorlds,
        closingSignal: closing.signal,
        onLost,
      });
      if (motion.isReduced() !== startsReduced) {
        view.setReducedMotion(motion.isReduced());
      }
      return view;
    } catch (error) {
      if (isDisposed) {
        return null;
      }
      if (error.isContextLost === true && canTryAgain) {
        await untilPageVisible();
        if (isDisposed || !takeNewTry(error.wasHidden)) {
          return null;
        }
        return open3dView(waitsForWorlds);
      }
      console.warn("[journey] the 3D scene could not start; showing the still view", error);
      for (const leftover of container.querySelectorAll(".dn-journey-scene")) {
        leftover.remove();
      }
      return null;
    }
  }

  // Whether nobody needs a new 3D view any more: the run is over, or the view waits for
  // a next game that may never come.
  function isNotNeeded() {
    return isDisposed || isPaused || active.hasFinished();
  }

  // Makes a new 3D view behind the still view and lets it take over at the place the
  // ship has reached by then. On a loading screen it does not wait for worlds:
  // prepareAll() goes on with it. `mayStart()` resolves with whether to do it at all, and
  // when it does the work begins.
  async function replaceView(mayStart) {
    const isAllowed = await mayStart();
    if (!isAllowed) {
      isLost = true;
      return;
    }
    const isLoading = preparation !== null && !preparation.wishes.isQuiet;
    const view = await open3dView(!isLoading);
    if (view === null) {
      isLost = true;
      return;
    }
    const still = active;
    let placed = -1;
    while (!isDisposed && placed !== still.distance() && !view.isGone()) {
      placed = still.distance();
      // Somebody may have started to play meanwhile.
      if (placed !== view.distance()) {
        await view.jumpTo(placed);
      }
    }
    if (isNotNeeded() || view.isGone()) {
      view.dispose();
      isLost = true;
      return;
    }
    still.dispose();
    active = view;
  }

  // Runs replaceView(mayStart) and tells the page when the 3D view is back.
  function startReplacing(mayStart) {
    replacing = replaceView(mayStart).then(() => {
      replacing = null;
      if (isDisposed || !active.isWebGl) {
        return;
      }
      settings.onViewChange(true);
      if (preparation === null) {
        prepareAll({ isQuiet: true });
      }
    });
  }

  // The graphics card took the running view away. A new one is made only for a run
  // that still goes on: nobody may ever look at one for the score page or for a next
  // game, and the device has just run out of memory.
  function onLost(view, distance, wasHidden) {
    if (isDisposed || view !== active) {
      return;
    }
    showStillView(distance, view.hasFinished());
    if (isNotNeeded() || !canTryAgain) {
      isLost = true;
    } else {
      startReplacing(async () => {
        await untilPageVisible();
        return !isNotNeeded() && takeNewTry(wasHidden);
      });
    }
    settings.onViewChange(false);
  }

  // Gets everything ready, over again with a new view when the first one was lost or
  // too much for the device. Resolves with whether it all is ready.
  async function runPreparation(wishes) {
    while (!isDisposed && !wishes.signal.aborted) {
      if (replacing !== null) {
        await replacing;
      } else if (active.isPrepared()) {
        return true;
      } else {
        const view = active;
        const outcome = await view.prepareAll(wishes, canGoLighter);
        if (outcome === "too slow") {
          canGoLighter = false;
          className = lighterClass(className);
          showStillView(view.distance(), false);
          startReplacing(async () => {
            return !isNotNeeded();
          });
        } else if (outcome === "stopped" && view === active) {
          return false;
        }
      }
    }
    return false;
  }

  // Builds every world and everything else the flight will need, so that nothing has to
  // be loaded later. `wishes` (all optional):
  //   order     keys of WORLD_BODIES in the order to build them; nearest to the ship
  //             first if left out
  //   onStep    called with { share, label, done, total }: how much is ready, 0 to 1,
  //             a line to show, and how many of the worlds are done
  //   signal    an AbortSignal that ends it
  //   isQuiet   true while somebody plays: works only while the ship rests, with
  //             nothing to see of it. False hides the view until all is ready
  // Resolves with true when everything is ready, false when it was ended, and never
  // rejects. Called again while it runs, it takes over onStep and isQuiet and returns the
  // same Promise.
  function prepareAll(wishes) {
    const given = { order: [], onStep() {}, signal: closing.signal, isQuiet: false };
    if (wishes !== undefined) {
      for (const name of Object.keys(given)) {
        if (wishes[name] !== undefined) {
          given[name] = wishes[name];
        }
      }
    }
    if (preparation !== null) {
      preparation.wishes.onStep = given.onStep;
      preparation.wishes.isQuiet = given.isQuiet;
      active.setQuiet(given.isQuiet);
      return preparation.promise;
    }
    // The most reported so far: a second view starts over, but the bar never goes back.
    given.highestShare = 0;
    preparation = { wishes: given, promise: null };
    const promise = runPreparation(given).then((isReady) => {
      preparation = null;
      return isReady;
    });
    preparation.promise = promise;
    return promise;
  }

  active = await open3dView(settings.waitsForWorlds);
  if (active === null) {
    isLost = profileFor(settings.deviceClass, settings.quality) !== null;
    active = createStillView(container, settings, false);
  }

  motion.onChange((isReduced) => {
    active.setReducedMotion(isReduced);
  });

  return {
    // The element it draws in. It may be moved to another place in the page; call
    // resize() afterwards.
    element: container,
    prepareAll,
    // Whether nothing is left to load or build (always so for the still view).
    isPrepared() {
      return replacing === null && active.isPrepared();
    },
    // Whether the 3D view is gone for good, so that a next game needs a new one.
    isLost() {
      return isLost;
    },
    // Whether a map could not be loaded, so that a world looks plain.
    hasMissingMaps() {
      return active.hasMissingMaps();
    },
    // The player is typing: what still loads behind the game waits for a pause.
    noteTyping() {
      active.noteTyping();
    },
    // Back to the start for a new game: distance 0, no flights flown, no overview, the
    // engines idling.
    resetRun() {
      settings.runLog.length = 0;
      active.resetRun();
    },
    // The memory it holds as far as the page can count it, in bytes: { total, peak,
    // ceiling, textures, buffers, geometry }. All 0 without a 3D view.
    countedMemory() {
      return active.countedMemory();
    },
    // Flies to `distance` (the run's new total) with the look of
    // `tierName` ("common" ... "destinillion", or "bonus"). Resolves with
    // { distance, passedStops, reachedStop } when the flight ends.
    flyTo(distance, tierName) {
      return active.flyTo(distance, tierName);
    },
    // A name that does not fit: the ship wobbles, the camera trembles a
    // little. Nothing moves with reduced motion. Resolves when done.
    showWrong() {
      return active.showWrong();
    },
    // Time ran out: the engines sputter out and the ship drifts. It stays
    // stalled until the next flight. Resolves when the animation is done.
    showStall() {
      return active.showStall();
    },
    // The end of the run: the camera holds a moment on the last view while
    // the overview is made ready, then cranes up over the whole flown route.
    // Resolves when the shot is done (about 4 s, and never after
    // finishLimitMilliseconds(); a fade with reduced motion).
    showFinish(totalDistance) {
      return active.showFinish(totalDistance);
    },
    // Jumps to the end of the finish shot, if one is running.
    skipFinish() {
      active.skipFinish();
    },
    // The most the finish shot can take, in milliseconds (0 in the still
    // view, which has no shot). The game waits this long, at most.
    finishLimitMilliseconds() {
      return active.finishLimitMilliseconds();
    },
    // The score page's map: the overview of a finished run from its flights,
    // { fromDistance, toDistance, tier } each, with the distance it ended
    // at. The game's own view draws it, or, when that is gone, a small one made
    // with overviewOnly: true. Resolves when the view is up.
    showOverview(legs, totalDistance) {
      return active.showOverview(legs, totalDistance);
    },
    // The game's own reduced-motion choice (the scene also listens itself).
    setReducedMotion(flag) {
      motion.setExplicit(Boolean(flag));
    },
    resize() {
      active.resize();
    },
    // Stops drawing and settles any running flight (the play screen is
    // covered). resume() starts drawing again.
    pause() {
      isPaused = true;
      active.pause();
    },
    resume() {
      isPaused = false;
      active.resume();
    },
    // Frees everything: loop, timers, listeners, GPU memory, the canvas.
    // Settles any open Promise first. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      closing.abort();
      motion.dispose();
      active.dispose();
    },
    getStats() {
      return active.getStats();
    },
    // For dev tools and tests only: the Three.js objects (null in the
    // still view).
    inspect() {
      return active.inspect();
    },
    // Lights the engines (the "fits" verdict, while the reveal is fetched).
    ignite() {
      return active.ignite();
    },
    // Puts the ship at `distance` at once, with no flight (a resumed run).
    // Resolves with { distance, passedStops: [], reachedStop } so the caller
    // can label the stop the ship is at without working it out again.
    jumpTo(distance) {
      return active.jumpTo(distance);
    },
    setAccentColor(colour) {
      active.setAccentColor(colour);
    },
    // Where each stop is on screen, in CSS pixels from the container's top
    // left, for HTML labels over the finish shot: [{ id, title, x, y,
    // isOnScreen }]. The still view returns an empty list.
    projectWorldPoint(point) {
      return active.projectWorldPoint(point);
    },
    projectStops() {
      return active.projectStops();
    },
    isWebGl() {
      return active.isWebGl;
    },
  };
}

// Fills in defaults for the options and reads the accent colour.
function readOptions(container, options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  let accentColor = given.accentColor;
  if (typeof accentColor !== "string" || accentColor === "") {
    accentColor = getComputedStyle(container).getPropertyValue("--brand").trim();
  }
  if (accentColor === "") {
    accentColor = "#8ab4ff";
  }
  let quality = given.quality;
  if (typeof quality !== "string") {
    quality = graphicsQuality();
  }
  let deviceClass = given.deviceClass;
  if (!isDeviceClass(deviceClass)) {
    deviceClass = classFor({ trouble: currentTrouble() });
  }
  let startDistance = Number(given.startDistance);
  if (!Number.isFinite(startDistance) || startDistance < 0) {
    startDistance = 0;
  }
  let textureBase = given.textureBase;
  if (typeof textureBase !== "string") {
    textureBase = DEFAULT_TEXTURE_BASE;
  }
  let threeUrl = given.threeUrl;
  if (typeof threeUrl !== "string") {
    threeUrl = DEFAULT_THREE_URL;
  }
  let onArrive = null;
  if (typeof given.onArrive === "function") {
    onArrive = given.onArrive;
  }
  let onStall = null;
  if (typeof given.onStall === "function") {
    onStall = given.onStall;
  }
  let onViewChange = given.onViewChange;
  if (typeof onViewChange !== "function") {
    onViewChange = () => {};
  }
  return {
    reducedMotion: given.reducedMotion === true,
    isOverviewOnly: given.overviewOnly === true,
    waitsForWorlds: given.waitsForWorlds !== false,
    measuresSpeed: given.measuresSpeed !== false,
    deviceClass,
    onViewChange,
    // The flights flown so far, { fromDistance, toDistance, tier } each, for the finish
    // shot. Kept here so that a new view after a lost one still knows them.
    runLog: [],
    quality,
    textureBase,
    threeUrl,
    accentColor,
    startDistance,
    onArrive,
    onStall,
  };
}

// Works out whether motion should be reduced, live: the game's own flag,
// prefers-reduced-motion, or the site's background setting "off"
// (html[data-motion="off"]). Also reports "still" (html[data-motion="still"]),
// where flights animate but the idle scene does not drift or spin.
function watchMotionPreference(explicitFlag) {
  let explicit = explicitFlag;
  const listeners = [];
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastValue = compute();

  // The combined answer.
  function compute() {
    const dataMotion = document.documentElement.getAttribute("data-motion");
    if (explicit || mediaQuery.matches || dataMotion === "off") {
      return true;
    }
    return false;
  }

  // Tells the listeners when the combined answer changes.
  function recheck() {
    const value = compute();
    if (value === lastValue) {
      return;
    }
    lastValue = value;
    for (const listener of listeners) {
      listener(value);
    }
  }

  mediaQuery.addEventListener("change", recheck);
  const observer = new MutationObserver(recheck);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  return {
    isReduced() {
      return lastValue;
    },
    setExplicit(flag) {
      explicit = flag;
      recheck();
    },
    onChange(listener) {
      listeners.push(listener);
    },
    dispose() {
      mediaQuery.removeEventListener("change", recheck);
      observer.disconnect();
      listeners.length = 0;
    },
  };
}

// Whether the site's background setting is "still": the idle scene then
// stays put (no twinkle, spin or float), but flights still animate.
function isStillBackground() {
  return document.documentElement.getAttribute("data-motion") === "still";
}

// The STOPS entries strictly after `fromDistance` and at or before
// `toDistance`, in route order.
function stopsBetween(fromDistance, toDistance) {
  const crossed = [];
  for (const stop of STOPS) {
    if (stop.distance > fromDistance && stop.distance <= toDistance) {
      crossed.push(stop);
    }
  }
  return crossed;
}

// Calls `onArrive` for each stop in `stops`, never letting an error in the
// game's handler stop the scene.
function reportStops(onArrive, stops) {
  if (onArrive === null) {
    return;
  }
  for (const stop of stops) {
    try {
      onArrive(stop);
    } catch (error) {
      console.error("[journey] onArrive failed", error);
    }
  }
}

// Turns a tier name into its flight settings (unknown names fly as common).
function tierFlightOf(tierName) {
  const flight = TIER_FLIGHTS[tierName];
  if (flight === undefined) {
    return TIER_FLIGHTS.common;
  }
  return flight;
}

/* The still view: no WebGL. */

// A plain picture of space with the current place's name, offering the same
// controls as the 3D scene so the game plays the same. Every method settles
// at once. `isRunOver` says whether the run it stands in for has finished.
function createStillView(container, settings, isRunOver) {
  const panel = document.createElement("div");
  panel.className = "dn-journey-still";
  panel.setAttribute("aria-hidden", "true");
  panel.style.position = "absolute";
  panel.style.inset = "0";
  panel.style.display = "grid";
  panel.style.placeItems = "center";
  panel.style.alignContent = "center";
  panel.style.gap = "4px";
  panel.style.padding = "12px";
  panel.style.textAlign = "center";
  panel.style.background = "radial-gradient(circle at 30% 35%, #1b2a4a 0%, #0d1424 45%, #070a12 80%)";
  panel.style.color = "#f3f6ff";
  const title = document.createElement("p");
  title.style.margin = "0";
  title.style.font = "700 1.15rem/1.3 system-ui, sans-serif";
  const line = document.createElement("p");
  line.style.margin = "0";
  line.style.font = "500 0.9rem/1.3 system-ui, sans-serif";
  line.style.color = "#c9d3ea";
  panel.appendChild(title);
  panel.appendChild(line);
  container.appendChild(panel);
  let distance = settings.startDistance;
  let hasFinished = isRunOver;

  // Shows the last place reached.
  function showPlace() {
    const stop = STOPS[stopIndexForDistance(distance)];
    if (distance > ROUTE_END) {
      title.textContent = "Beyond the edge";
      line.textContent = `${distanceText(distance - ROUTE_END)} past Kepler`;
      return;
    }
    title.textContent = stop.title;
    line.textContent = stop.line;
  }
  showPlace();

  return {
    isWebGl: false,
    // How far the ship has got, and whether the run is over: a new 3D view asks this
    // before it takes over.
    distance() {
      return distance;
    },
    hasFinished() {
      return hasFinished;
    },
    // Nothing is loaded here, so there is nothing to get ready.
    prepareAll() {
      return Promise.resolve("done");
    },
    setQuiet() {},
    noteTyping() {},
    isPrepared() {
      return true;
    },
    hasMissingMaps() {
      return false;
    },
    countedMemory() {
      return { total: 0, peak: 0, ceiling: 0, textures: 0, buffers: 0, geometry: 0 };
    },
    resetRun() {
      distance = 0;
      hasFinished = false;
      showPlace();
    },
    flyTo(targetDistance, tierName) {
      const fromDistance = distance;
      distance = Math.max(0, Number(targetDistance));
      settings.runLog.push({ fromDistance, toDistance: distance, tier: tierName });
      const passedStops = stopsBetween(fromDistance, distance);
      reportStops(settings.onArrive, passedStops);
      showPlace();
      return Promise.resolve({ distance, passedStops, reachedStop: STOPS[stopIndexForDistance(distance)] });
    },
    showWrong() {
      return Promise.resolve();
    },
    showStall() {
      if (settings.onStall !== null) {
        settings.onStall();
      }
      return Promise.resolve();
    },
    showFinish() {
      hasFinished = true;
      return Promise.resolve();
    },
    skipFinish() {},
    finishLimitMilliseconds() {
      return 0;
    },
    showOverview() {
      return Promise.resolve();
    },
    ignite() {
      return Promise.resolve();
    },
    jumpTo(targetDistance) {
      distance = Math.max(0, Number(targetDistance));
      showPlace();
      return Promise.resolve({ distance: distance, passedStops: [], reachedStop: STOPS[stopIndexForDistance(distance)] });
    },
    setReducedMotion() {},
    resize() {},
    pause() {},
    resume() {},
    setAccentColor() {},
    projectWorldPoint() {
      return [0, 0, 1];
    },
    projectStops() {
      return [];
    },
    getStats() {
      return { isWebGl: false, distance };
    },
    inspect() {
      return null;
    },
    dispose() {
      panel.remove();
    },
  };
}

/* The 3D view. */

// Builds the renderer, the world and the controls (see createJourneyScene). `making`:
//   profile         how much this device may draw (profileFor in space/device.js)
//   startsReduced   whether motion is reduced
//   waitsForWorlds  whether to resolve only when the worlds round the ship are built
//   closingSignal   an AbortSignal that ends the making
//   onLost(view, distance, wasHidden)  called when the graphics card took a view away
//                   that was already in use
// Rejects when it cannot be made; if the graphics context was lost meanwhile, the error
// has isContextLost and wasHidden.
async function createWebGlView(THREE, container, settings, making) {
  patchToneMapping(THREE);
  const profile = making.profile;
  let isReducedMotion = making.startsReduced;

  // The canvas, plus a dark layer used for the reduced-motion fade and to
  // hide the first frames while the world is built.
  const wrapper = document.createElement("div");
  wrapper.className = "dn-journey-scene";
  wrapper.style.position = "absolute";
  wrapper.style.inset = "0";
  wrapper.style.overflow = "hidden";
  const fadeLayer = document.createElement("div");
  fadeLayer.style.position = "absolute";
  fadeLayer.style.inset = "0";
  fadeLayer.style.background = "#000000";
  fadeLayer.style.opacity = "1";
  fadeLayer.style.pointerEvents = "none";
  fadeLayer.style.transition = `opacity ${CUT_FADE_MILLISECONDS / 2}ms linear`;

  const renderer = new THREE.WebGLRenderer({
    antialias: profile.isAntialiased,
    powerPreference: "default",
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false,
    failIfMajorPerformanceCaveat: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 1);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.setAttribute("aria-hidden", "true");
  wrapper.appendChild(renderer.domElement);
  wrapper.appendChild(fadeLayer);
  // Behind the still view, if that is up while this one is being made.
  container.insertBefore(wrapper, container.querySelector(".dn-journey-still"));

  // What it holds, the maps it will load, and the loader that fetches them.
  const ledger = createLedger(profile.ceiling);
  const level = levelFor(profile.quality, planForDevice(profile, window.devicePixelRatio));
  const mapLoader = createMapLoader(THREE, {
    renderer,
    textureBase: settings.textureBase,
    anisotropy: Math.min(profile.anisotropy, renderer.capabilities.getMaxAnisotropy()),
    plan: level.plan,
    ledger,
    onOpen(fileName, picture) {
      bodies.keepSmallPicture(fileName, picture);
    },
    onBytes() {
      reportProgress();
    },
    untilResting: untilRestingOrHolding,
  });

  // The glare pass, on the levels that have it (null draws straight to the screen).
  let glare = null;
  if (profile.glareSamples > 0 && canDrawGlare(renderer)) {
    glare = createGlare(THREE, renderer, profile.glareSamples);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.15, SKY_RADIUS * 1.3);
  let baseFov = 48;

  // The light on the stand-in planets (the worlds and the ship light
  // themselves): the Sun as a point light at its real centre, with no fall-off so
  // that PLACE_GRADES sets how bright it is.
  const sunCentre = new THREE.Vector3().fromArray(SUN_CENTRE);
  const sunLight = new THREE.PointLight(0xffffff, SUN_INTENSITY_SCALE, 0, 0);
  sunLight.position.copy(sunCentre);
  scene.add(sunLight);

  // Canvas-drawn textures this view made, for dispose().
  const ownedTextures = [];

  const skyOptions = {
    quality: profile.quality,
    level,
    mapLoader,
    skyRadius: SKY_RADIUS,
    sunRadius: SUN_RADIUS,
    isDithered: glare === null,
    onReady: redrawIfStill,
  };
  const sky = buildSky(THREE, skyOptions);
  scene.add(sky.group);

  const route = buildRoute(THREE);

  const ship = buildShip(THREE, settings.accentColor, SHIP_GLOW_ORDER, ownedTextures);
  scene.add(ship.group);

  const trails = [buildTrail(THREE), buildTrail(THREE)];
  for (const trail of trails) {
    scene.add(trail.mesh);
  }

  const speedField = buildSpeedField(THREE, profile.dustCount);
  scene.add(speedField.mesh);
  const sparkles = buildSparkles(THREE);
  scene.add(sparkles.points);
  const breakthroughRing = buildBreakthroughRing(THREE);
  scene.add(breakthroughRing.mesh);
  const finishOverlay = buildFinishOverlay(THREE, glare !== null);
  scene.add(finishOverlay.group);
  for (const layer of [trails[0].mesh, trails[1].mesh, speedField.mesh, sparkles.points, breakthroughRing.mesh]) {
    layer.renderOrder = SHIP_GLOW_ORDER;
  }

  // The worlds. `onReady` runs when one that is wanted has joined the scene: it is drawn
  // in where no frame loop would pick it up (reduced motion).
  const bodies = createBodyKeeper(THREE, scene, route, settings, {
    profile,
    level,
    renderer,
    mapLoader,
    ledger,
    startsReduced: isReducedMotion,
    compile: compileForDrawing,
    warm: warmWorld,
    untilResting,
    untilRestingOrHolding,
    finishPrograms,
    onReady() {
      state.needsDraw = true;
      if (!state.isVeiled && (isReducedMotion || state.animationFrame === 0)) {
        if (state.flight === null && state.finish === null && !state.isFinished) {
          bodies.update(state.distance, camera, state.elapsedSeconds, false);
        } else if (state.isFinished && state.overview !== null) {
          // The map of the route is up: what has just loaded belongs on it.
          placeOverview(state.overview, 1);
        }
        draw();
      }
    },
  });

  // Draws again after something loaded, when no frame loop would.
  function redrawIfStill() {
    state.needsDraw = true;
    if (!state.isVeiled && (isReducedMotion || state.animationFrame === 0)) {
      draw();
    }
  }

  // Compiles the shaders of `object` ahead of time, for the picture they will
  // really be drawn into (Three.js builds other shaders for the glare pass's
  // picture than for the screen).
  function compileForDrawing(object, compileCamera, targetScene) {
    if (glare !== null) {
      renderer.setRenderTarget(glare.target);
    }
    try {
      return orStopped(renderer.compileAsync(object, compileCamera, targetScene));
    } finally {
      renderer.setRenderTarget(null);
    }
  }

  // Resolves when this view is over: disposed of, or taken away by the graphics card.
  let endWaits = null;
  const stopped = new Promise((resolve) => {
    endWaits = resolve;
  });

  // Waits for `promise`, but no longer than this view lives: it rejects when that ends.
  function orStopped(promise) {
    const ending = stopped.then(() => {
      throw new Error("the view is over");
    });
    return Promise.race([promise, ending]);
  }

  // State that changes as the game plays.
  const state = {
    distance: settings.startDistance,
    flight: null,
    effect: null,
    finish: null,
    throttle: 0.35,
    throttleTarget: 0.35,
    trailColour: new THREE.Color(TIER_FLIGHTS.common.colour),
    trailWidth: TRAIL_WIDTH,
    isVisible: document.visibilityState !== "hidden",
    isPaused: false,
    isContextLost: false,
    isDisposed: false,
    isStalled: false,
    isFinished: false,
    // While it is veiled nothing of it shows (black) and it draws no frames: it is
    // being made ready.
    isVeiled: true,
    // Whether the page has been given this view, and whether all of it is ready.
    isInUse: false,
    isPrepared: false,
    // The wishes of the running prepareAll(), or null, and how much of it is done.
    wishes: null,
    progress: { label: "", readyWorlds: 0, engineShare: 0 },
    // When the page last came back into view, and when the player last typed.
    shownAt: -Infinity,
    typedAt: -Infinity,
    overview: null,
    animationFrame: 0,
    lastFrameTime: 0,
    lastDrawTime: 0,
    frameTimes: [],
    allFrameTimes: [],
    framesDrawn: 0,
    lastWindowAverage: 0,
    renderScale: 1,
    // The sharpness to go to when the running flight is over.
    nextRenderScale: 1,
    // Whether the running flight has drawn enough frames for a window.
    hasFilledWindow: false,
    slowWindowsAtFloor: 0,
    slowWindows: 0,
    fastWindows: 0,
    cameraOffset: new THREE.Vector3(),
    cameraVelocity: new THREE.Vector3(),
    lookOffset: new THREE.Vector3(),
    lookVelocity: new THREE.Vector3(),
    bank: 0,
    bankVelocity: 0,
    fovExtra: 0,
    elapsedSeconds: 0,
    needsDraw: true,
    pendingTimers: new Set(),
  };

  ledger.set("geometry", "sky and ship", shapeBytes(scene) * 2);

  /* Sizing. */

  // Matches the drawing buffer and the camera to the container's size. The
  // vertical field of view widens on tall, narrow views so a planet still
  // fits from side to side.
  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    camera.aspect = aspect;
    let verticalFov = 48;
    const minimumHorizontalFov = 56;
    if (horizontalFovOf(THREE, verticalFov, aspect) < minimumHorizontalFov) {
      verticalFov = verticalFovOf(THREE, minimumHorizontalFov, aspect);
    }
    if (verticalFov > 80) {
      verticalFov = 80;
    }
    baseFov = verticalFov;
    applyFov();
    renderer.setSize(width, height, false);
    applyPixelRatio();
    state.needsDraw = true;
    refitOverview();
    if (!state.isVeiled && (isReducedMotion || state.animationFrame === 0)) {
      snapIfIdle();
      if (state.isFinished && state.overview !== null) {
        placeOverview(state.overview, 1);
      }
      draw();
    }
  }

  // Fits the overview camera to the view's new shape (the phone turned, the
  // keyboard closed) while the finish shot is running or holding.
  function refitOverview() {
    let overview = state.overview;
    if (state.finish !== null) {
      overview = state.finish.overview;
    }
    if (overview === null) {
      return;
    }
    const fit = finishOverlay.refit(camera.aspect);
    overview.position.copy(fit.position);
    overview.quaternion.copy(fit.quaternion);
    overview.fov = fit.fov;
    overview.far = fit.far;
  }

  // Sets the camera's field of view: the base plus the flight's extra.
  function applyFov() {
    let fov = baseFov + state.fovExtra;
    if (fov > 80) {
      fov = 80;
    }
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // The drawing buffer's pixel ratio: the device's, within the limits of its class,
  // times the adaptive render scale.
  function applyPixelRatio() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pixelRatio = pixelRatioFor(profile, width, height, window.devicePixelRatio);
    renderer.setPixelRatio(Math.max(0.5, pixelRatio * state.renderScale));
    sky.setPixelRatio(renderer.getPixelRatio());
    matchGlareToBuffer();
    ledger.set("buffers", "drawing", bufferBytes(profile, bufferSize.x * bufferSize.y));
  }

  const bufferSize = new THREE.Vector2();

  // Keeps the glare pass's pictures the size of the drawing buffer (at least one
  // pixel: a view out of the page rounds down to none, which cannot be drawn into).
  function matchGlareToBuffer() {
    renderer.getDrawingBufferSize(bufferSize);
    if (glare !== null) {
      glare.setSize(Math.max(1, bufferSize.x), Math.max(1, bufferSize.y));
    }
  }

  const resizeObserver = new ResizeObserver(() => {
    resize();
  });
  resizeObserver.observe(container);

  /* Placing the ship and the camera. */

  // Puts the ship and the camera exactly where they rest at the current
  // distance, with no easing. Used on start, after a cut, and when a hidden
  // tab or a lost context finishes a flight.
  function snapToDistance() {
    const pose = route.poseAt(state.distance);
    ship.group.position.copy(pose.position);
    state.bank = 0;
    state.bankVelocity = 0;
    orientShip(pose.tangent, 0, 0);
    if (state.isStalled) {
      applyStallPose(pose, 1);
    }
    const framing = route.framingAt(state.distance, pose, camera.fov, container.clientHeight);
    state.cameraOffset.subVectors(framing.camera, pose.position);
    state.lookOffset.subVectors(framing.look, pose.position);
    state.cameraVelocity.set(0, 0, 0);
    state.lookVelocity.set(0, 0, 0);
    state.fovExtra = 0;
    applyFov();
    camera.position.copy(framing.camera);
    camera.lookAt(framing.look);
    camera.updateMatrixWorld();
    applyGrade(route.gradeAt(state.distance));
    ship.setThrottle(state.throttle, 0, true);
    ship.group.updateMatrixWorld(true);
    clearTrails();
    sky.follow(camera, sunCentre, false);
    bodies.update(state.distance, camera, state.elapsedSeconds, false);
  }

  // Snaps the camera when nothing is animating (a resize while at rest).
  function snapIfIdle() {
    if (state.flight === null && state.effect === null && state.finish === null && !state.isFinished) {
      snapToDistance();
    }
  }

  const shipBasis = new THREE.Matrix4();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const sideAxis = new THREE.Vector3();
  const upAxis = new THREE.Vector3();
  const bankRotation = new THREE.Quaternion();
  const pitchRotation = new THREE.Quaternion();
  const forwardAxis = new THREE.Vector3(0, 0, 1);
  const crossAxis = new THREE.Vector3(1, 0, 0);

  // Turns the ship to face along `tangent`, banked by `bankAngle` and
  // pitched by `pitchAngle` (radians).
  function orientShip(tangent, bankAngle, pitchAngle) {
    sideAxis.crossVectors(worldUp, tangent).normalize();
    upAxis.crossVectors(tangent, sideAxis).normalize();
    shipBasis.makeBasis(sideAxis, upAxis, tangent);
    ship.group.quaternion.setFromRotationMatrix(shipBasis);
    bankRotation.setFromAxisAngle(forwardAxis, bankAngle);
    pitchRotation.setFromAxisAngle(crossAxis, pitchAngle);
    ship.group.quaternion.multiply(bankRotation).multiply(pitchRotation);
  }

  // The stalled ship: drifted back along the path and rolled 12 degrees.
  // `amount` runs 0 to 1 through the stall animation.
  function applyStallPose(pose, amount) {
    ship.group.position.addScaledVector(pose.tangent, -0.4 * amount);
    orientShip(pose.tangent, 0.21 * amount, 0.05 * amount);
  }

  const shipToSun = new THREE.Vector3();
  const shipToWorld = new THREE.Vector3();
  const shipToRim = new THREE.Vector3();
  const towardBody = new THREE.Vector3();

  // Points `shipToWorld` from the ship toward the planets and moons round it,
  // each counting for as much as it fills of the ship's sky, and returns how
  // large the largest one looks: its radius divided by its distance.
  function findBounceSource() {
    let largest = 0;
    shipToWorld.set(0, 0, 0);
    for (const worldBody of WORLD_BODIES) {
      if (worldBody.isField || worldBody.key === "sun") {
        continue;
      }
      towardBody.fromArray(worldBody.centre).sub(ship.group.position);
      const away = Math.max(towardBody.length(), worldBody.radius);
      const size = worldBody.radius / away;
      shipToWorld.addScaledVector(towardBody, (size * size * size) / away);
      largest = Math.max(largest, size);
    }
    shipToWorld.normalize();
    return largest;
  }

  // Sets the light, exposure and sky for the place the ship is at.
  function applyGrade(grade) {
    let exposure = grade.exposure;
    // Keep the screen's brightness steady as the Sun grows in view: one
    // smooth dip in exposure through the sun-dive, never a flicker.
    const sunFraction = sky.sunScreenFraction(camera, sunCentre, SUN_RADIUS);
    exposure = exposure / (1 + 0.6 * sunFraction);
    renderer.toneMappingExposure = exposure;
    sunLight.color.copy(grade.sunColour);
    sunLight.intensity = grade.sun * SUN_INTENSITY_SCALE;
    sky.setMood(grade.stars, grade.hazeFirst, grade.hazeSecond, grade.hazeStrength, grade.hazeSpread);
    shipToSun.subVectors(sunCentre, ship.group.position).normalize();
    // The ship's rim light comes from roughly opposite the Sun, a little
    // from above, so its dark side keeps an edge against the black.
    shipToRim.copy(shipToSun).negate();
    shipToRim.y = shipToRim.y + 0.35;
    shipToRim.normalize();
    const worldSize = findBounceSource();
    ship.setLight(grade, shipToSun, shipToWorld, worldSize, shipToRim);
  }

  /* The contrails. */

  const leftEngine = new THREE.Vector3();
  const rightEngine = new THREE.Vector3();

  // Adds the engines' current world positions to the two contrails.
  function feedTrails(nowSeconds) {
    ship.leftNozzle.getWorldPosition(leftEngine);
    ship.rightNozzle.getWorldPosition(rightEngine);
    trails[0].addPoint(leftEngine, nowSeconds);
    trails[1].addPoint(rightEngine, nowSeconds);
  }

  // Empties both contrails, for a cut.
  function clearTrails() {
    for (const trail of trails) {
      trail.clear();
    }
  }

  /* The frame loop. */

  // Asks for the next animation frame, unless one is already asked for or
  // nothing may animate (reduced motion, hidden, paused, veiled, lost, disposed).
  function scheduleFrame() {
    if (state.animationFrame !== 0) {
      return;
    }
    if (isReducedMotion || !state.isVisible || state.isPaused || state.isVeiled || state.isContextLost || state.isDisposed) {
      return;
    }
    state.animationFrame = requestAnimationFrame(onFrame);
  }

  // Stops the frame loop.
  function cancelFrame() {
    if (state.animationFrame !== 0) {
      cancelAnimationFrame(state.animationFrame);
      state.animationFrame = 0;
    }
  }

  // Whether something is moving right now (so frames are drawn at full rate).
  function isBusy() {
    if (state.flight !== null || state.effect !== null || state.finish !== null) {
      return true;
    }
    if (breakthroughRing.isActive || sparkles.isActive()) {
      return true;
    }
    return false;
  }

  // One animation frame: moves the flight on, eases the camera, keeps the
  // adaptive resolution honest and draws. Idle frames are drawn at 30 per
  // second (none at all with the "still" background, unless something
  // changed); busy frames at the display's rate.
  function onFrame(frameTime) {
    state.animationFrame = 0;
    if (state.isDisposed || state.isContextLost || state.isVeiled || !state.isVisible || state.isPaused || isReducedMotion) {
      return;
    }
    let deltaMilliseconds = 16.7;
    if (state.lastFrameTime > 0) {
      deltaMilliseconds = frameTime - state.lastFrameTime;
    }
    state.lastFrameTime = frameTime;
    const busy = isBusy();
    const isIdleStill = !busy && isStillBackground();
    scheduleFrame();
    if (!busy && !state.needsDraw && (isIdleStill || frameTime - state.lastDrawTime < IDLE_FRAME_MILLISECONDS)) {
      return;
    }
    let drawDelta = frameTime - state.lastDrawTime;
    if (state.lastDrawTime === 0 || drawDelta > 100) {
      drawDelta = 100;
    }
    state.lastDrawTime = frameTime;
    state.needsDraw = false;
    update(frameTime, drawDelta / 1000, isIdleStill);
    draw();
    if (busy) {
      trackFrameTime(Math.min(deltaMilliseconds, 250));
    }
  }

  const shipPosition = new THREE.Vector3();
  const chaseCamera = new THREE.Vector3();
  const chaseLook = new THREE.Vector3();
  const targetCamera = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const chaseSide = new THREE.Vector3();
  const lookPoint = new THREE.Vector3();
  const shakeOffset = new THREE.Vector3();
  const previousShipPosition = new THREE.Vector3();
  const shipVelocity = new THREE.Vector3();

  // Moves everything on by `deltaSeconds`.
  function update(frameTime, deltaSeconds, isIdleStill) {
    if (!isIdleStill) {
      state.elapsedSeconds = state.elapsedSeconds + deltaSeconds;
    }
    const nowSeconds = frameTime / 1000;
    const isStill = isStillBackground();

    if (state.finish !== null) {
      updateFinish(frameTime, deltaSeconds);
      return;
    }
    if (state.isFinished && state.overview !== null) {
      // The finish shot holds on the overview until a new flight leaves it.
      placeOverview(state.overview, 1);
      return;
    }

    let targetBank = 0;
    let pitchAngle = 0;
    let chaseWeight = 0;
    let flightSettings = null;
    let flightProgress = 0;
    let pose;
    previousShipPosition.copy(ship.group.position);

    if (state.flight !== null) {
      const flight = state.flight;
      flightSettings = flight.settings;
      const linearProgress = Math.min(1, (frameTime - flight.startTime) / flight.duration);
      flightProgress = linearProgress;
      const easedProgress = cubicBezierEase(THREE, linearProgress, 0.45, 0, 0.2, 1);
      state.distance = flight.fromDistance + (flight.toDistance - flight.fromDistance) * easedProgress;
      reportPassedStops(flight);
      pose = route.poseAt(state.distance);
      // Bank into the turn, from the sideways change of direction since the
      // last frame. Through the sun loop the curve is tight, so the bank is
      // clamped and smoothed by a spring.
      if (flight.lastTangent !== null && deltaSeconds > 0) {
        const turn = new THREE.Vector3().crossVectors(flight.lastTangent, pose.tangent);
        targetBank = THREE.MathUtils.clamp((-turn.y / deltaSeconds) * 0.9, -0.6, 0.6);
      }
      flight.lastTangent = pose.tangent.clone();
      chaseWeight = Math.pow(Math.sin(Math.PI * linearProgress), 0.6);
      pitchAngle = -0.08 * chaseWeight;
      state.throttleTarget = 1 + 0.12 * flight.tierRank;
      if (linearProgress >= 1) {
        finishFlight();
      }
    } else {
      pose = route.poseAt(state.distance);
    }

    shipPosition.copy(pose.position);
    shakeOffset.set(0, 0, 0);

    // Effects that act on the ship alone: ignition dip, stall drift, wobble.
    if (state.effect !== null) {
      const effect = state.effect;
      const effectProgress = Math.min(1, (frameTime - effect.startTime) / effect.duration);
      if (effect.kind === "ignite") {
        state.throttle = 0.3 + 0.7 * effectProgress;
        shipPosition.addScaledVector(upAxis, -0.08 * Math.sin(Math.PI * effectProgress));
      } else if (effect.kind === "stall") {
        // The flame decays to nothing with two smooth dips (no strobe: about
        // 2.5 changes per second), while the ship drifts back and rolls.
        const fade = Math.max(0, 1 - effectProgress);
        const dips = 0.72 + 0.28 * Math.cos(effectProgress * Math.PI * 4);
        state.throttle = 0.35 * fade * dips;
        state.throttleTarget = 0;
      } else if (effect.kind === "wobble") {
        targetBank = 0.07 * Math.sin(effectProgress * Math.PI * 6) * (1 - effectProgress);
        // A tiny camera tremble, a few hundredths of a unit.
        const tremble = 0.035 * (1 - effectProgress);
        shakeOffset.set(Math.sin(effectProgress * 47) * tremble, Math.sin(effectProgress * 61 + 1.3) * tremble, 0);
      }
      if (effectProgress >= 1) {
        finishEffect();
      }
    } else if (state.flight === null) {
      // Idle: the engines hum and the ship floats a little (not with the
      // "still" background setting).
      state.throttle = state.throttle + (state.throttleTarget - state.throttle) * Math.min(1, deltaSeconds * 4);
      if (!isStill && !state.isStalled) {
        shipPosition.addScaledVector(worldUp, 0.03 * Math.sin(state.elapsedSeconds * 1.3));
        targetBank = 0.03 * Math.sin(state.elapsedSeconds * 0.9);
      }
    } else {
      state.throttle = state.throttle + (state.throttleTarget - state.throttle) * Math.min(1, deltaSeconds * 8);
    }

    springBank(targetBank, deltaSeconds);
    ship.group.position.copy(shipPosition);
    orientShip(pose.tangent, state.bank, pitchAngle);
    let stallAmount = 0;
    if (state.effect !== null && state.effect.kind === "stall") {
      stallAmount = easeOutCubic(Math.min(1, (frameTime - state.effect.startTime) / state.effect.duration));
    } else if (state.isStalled) {
      stallAmount = 1;
    }
    if (stallAmount > 0) {
      applyStallPose(pose, stallAmount);
    }
    ship.setThrottle(state.throttle, state.elapsedSeconds, isStill && state.flight === null);
    ship.group.updateMatrixWorld(true);
    shipVelocity.subVectors(ship.group.position, previousShipPosition);
    let speed = 0;
    if (deltaSeconds > 0) {
      speed = shipVelocity.length() / deltaSeconds;
    }
    feedTrails(nowSeconds);

    // The camera: the rest framing for this place, pulled into a chase view
    // behind the ship in the middle of a flight. The camera's offset from the
    // ship (not its position) is eased with a critically damped spring, so it
    // never jerks and a fast ship never leaves the frame.
    const framing = route.framingAt(state.distance, pose, camera.fov, container.clientHeight);
    targetCamera.subVectors(framing.camera, pose.position);
    targetLook.subVectors(framing.look, pose.position);
    let fovTarget = 0;
    if (chaseWeight > 0) {
      const flight = state.flight;
      let behind = flightSettings.chaseBehind;
      let above = flightSettings.chaseUp;
      if (flight !== null && Math.abs(flight.toDistance - flight.fromDistance) > 600) {
        // Long flights pull the camera out at mid-flight and back in.
        const pull = 1 + 0.4 * Math.sin(Math.PI * flightProgress);
        behind = behind * pull;
        above = above * pull;
      }
      chaseSide.crossVectors(worldUp, pose.tangent).normalize();
      chaseCamera.copy(pose.tangent).multiplyScalar(-behind).addScaledVector(worldUp, above).addScaledVector(chaseSide, 1.3);
      if (flightSettings.hasSwing) {
        // One in a Destinillion: the camera swings round the ship once, a
        // slow cinematic arc out to the side and back behind.
        chaseCamera.applyAxisAngle(pose.tangent, 0.9 * Math.sin(Math.PI * flightProgress));
        chaseCamera.applyAxisAngle(worldUp, 0.5 * Math.sin(Math.PI * flightProgress));
      }
      chaseLook.copy(pose.tangent).multiplyScalar(16);
      targetCamera.copy(mixOffsets(THREE, [{ offset: targetCamera, weight: 1 - chaseWeight }, { offset: chaseCamera, weight: chaseWeight }], pose.tangent));
      targetLook.lerp(chaseLook, chaseWeight);
      fovTarget = flightSettings.extraFov * chaseWeight;
    }
    springTowards(THREE, state.cameraOffset, state.cameraVelocity, targetCamera, 0.14, deltaSeconds);
    springTowards(THREE, state.lookOffset, state.lookVelocity, targetLook, 0.18, deltaSeconds);
    state.fovExtra = fovTarget;
    applyFov();
    camera.position.copy(pose.position).add(state.cameraOffset).add(shakeOffset);
    lookPoint.copy(pose.position).add(state.lookOffset);
    camera.lookAt(lookPoint);
    camera.updateMatrixWorld();

    for (const trail of trails) {
      trail.update(nowSeconds, camera.position, state.trailColour, state.trailWidth);
    }
    applyGrade(route.gradeAt(state.distance));
    sky.follow(camera, sunCentre, false);
    let speedFraction = 0;
    if (state.flight !== null) {
      speedFraction = Math.min(1, speed / 60);
    }
    let streakColour = null;
    if (flightSettings !== null && flightSettings.hasStreaks) {
      streakColour = state.trailColour;
    }
    speedField.update(camera, pose.tangent, speedFraction, streakColour, deltaSeconds);
    let isShedding = false;
    if (state.flight !== null && flightSettings !== null) {
      isShedding = flightSettings.hasSparkles;
    }
    sparkles.update(nowSeconds, leftEngine, rightEngine, isShedding, deltaSeconds);
    breakthroughRing.update(frameTime, ship.group.position, camera);
    bodies.update(state.distance, camera, state.elapsedSeconds, !isStill);
  }

  // Eases the ship's bank toward `target` with a critically damped spring
  // (0.2 s), so tight turns never snap.
  function springBank(target, deltaSeconds) {
    const smoothTime = 0.2;
    const omega = 2 / smoothTime;
    const step = omega * deltaSeconds;
    const decay = 1 / (1 + step + 0.48 * step * step + 0.235 * step * step * step);
    const change = state.bank - target;
    const temporary = (state.bankVelocity + omega * change) * deltaSeconds;
    state.bankVelocity = (state.bankVelocity - omega * temporary) * decay;
    state.bank = target + (change + temporary) * decay;
  }

  // Draws one frame, if the context is usable.
  function draw() {
    if (state.isDisposed || state.isContextLost) {
      return;
    }
    renderScene();
    state.framesDrawn = state.framesDrawn + 1;
  }

  // Draws the scene to the screen, through the glare pass where there is one.
  function renderScene() {
    if (glare === null) {
      renderer.render(scene, camera);
      return;
    }
    glare.render(scene, camera);
  }

  // Records a busy frame's time and, once a window is full, settles whether the
  // drawing buffer should be smaller (slow) or larger again (quick for a while).
  // finishFlight() makes the change: a new buffer in the middle of a flight would stutter.
  function trackFrameTime(deltaMilliseconds) {
    state.frameTimes.push(deltaMilliseconds);
    state.allFrameTimes.push(deltaMilliseconds);
    if (state.allFrameTimes.length > 600) {
      state.allFrameTimes.shift();
    }
    if (state.frameTimes.length < FRAME_WINDOW) {
      return;
    }
    const average = averageOf(state.frameTimes);
    state.lastWindowAverage = average;
    state.frameTimes = [];
    state.hasFilledWindow = true;
    if (average > SLOW_FRAME_MILLISECONDS) {
      state.slowWindows = state.slowWindows + 1;
      state.fastWindows = 0;
    } else if (average < FAST_FRAME_MILLISECONDS) {
      state.fastWindows = state.fastWindows + 1;
      state.slowWindows = 0;
    } else {
      state.slowWindows = 0;
      state.fastWindows = 0;
    }
    if (state.slowWindows >= 1) {
      state.slowWindows = 0;
      wantLessSharpness();
    }
    if (state.fastWindows >= 4 && state.renderScale < 1) {
      state.nextRenderScale = Math.min(1, state.renderScale + RENDER_SCALE_STEP);
      state.fastWindows = 0;
    }
  }

  // Settles on one step less sharpness, and counts it when there is none left.
  function wantLessSharpness() {
    if (state.renderScale <= MINIMUM_RENDER_SCALE) {
      state.slowWindowsAtFloor = state.slowWindowsAtFloor + 1;
    }
    state.nextRenderScale = Math.max(MINIMUM_RENDER_SCALE, state.renderScale - RENDER_SCALE_STEP);
  }

  // Judges a flight that was too slow to fill even one window.
  function judgeSlowFlight() {
    if (state.hasFilledWindow || state.frameTimes.length < LEAST_FLIGHT_FRAMES) {
      return;
    }
    const middle = medianOf(state.frameTimes);
    state.frameTimes = [];
    if (middle > SLOW_FRAME_MILLISECONDS) {
      state.lastWindowAverage = middle;
      wantLessSharpness();
    }
  }

  // Changes the sharpness to what trackFrameTime() or judgeSlowFlight() settled on.
  function applyNextRenderScale() {
    if (state.nextRenderScale === state.renderScale) {
      return;
    }
    state.renderScale = state.nextRenderScale;
    applyPixelRatio();
    state.needsDraw = true;
  }

  /* Flights and effects. */

  // Calls onArrive for each stop the ship has now reached on this flight,
  // once each, in order.
  function reportPassedStops(flight) {
    while (flight.nextStopIndex < flight.stops.length && flight.stops[flight.nextStopIndex].distance <= state.distance + 0.001) {
      const stop = flight.stops[flight.nextStopIndex];
      flight.nextStopIndex = flight.nextStopIndex + 1;
      reportStops(settings.onArrive, [stop]);
    }
  }

  // Ends the current flight: the ship is exactly at the target, the engines
  // drop to idle, the stops not yet reported are reported, and the flight's
  // Promise resolves.
  function finishFlight() {
    const flight = state.flight;
    if (flight === null) {
      return;
    }
    state.flight = null;
    state.distance = flight.toDistance;
    reportPassedStops(flight);
    state.throttleTarget = 0.35;
    clearTimer(flight.fallbackTimer);
    state.needsDraw = true;
    judgeSlowFlight();
    applyNextRenderScale();
    bodies.request(state.distance);
    flight.resolve(flightResult(flight));
  }

  // What a finished flight resolves with.
  function flightResult(flight) {
    return {
      distance: flight.toDistance,
      passedStops: flight.stops,
      reachedStop: STOPS[stopIndexForDistance(flight.toDistance)],
    };
  }

  // Ends the current ship effect and resolves its Promise.
  function finishEffect() {
    const effect = state.effect;
    if (effect === null) {
      return;
    }
    state.effect = null;
    if (effect.kind === "stall") {
      state.throttle = 0;
      state.throttleTarget = 0;
      state.isStalled = true;
    }
    if (effect.kind === "ignite") {
      state.throttle = 1;
    }
    clearTimer(effect.fallbackTimer);
    state.needsDraw = true;
    effect.resolve();
    if (effect.kind === "stall" && settings.onStall !== null) {
      settings.onStall();
    }
  }

  // Starts a timer the view owns, so dispose() can cancel it.
  function startTimer(callback, milliseconds) {
    const timer = setTimeout(() => {
      state.pendingTimers.delete(timer);
      callback();
    }, milliseconds);
    state.pendingTimers.add(timer);
    return timer;
  }

  // Cancels a timer started with startTimer.
  function clearTimer(timer) {
    clearTimeout(timer);
    state.pendingTimers.delete(timer);
  }

  // Flies the ship to `targetDistance` with the look of `tierName`. A new
  // flight while one runs first finishes the old one (the ship snaps to its
  // end). Resolves with { distance, passedStops, reachedStop }.
  function flyTo(targetDistance, tierName) {
    let toDistance = Number(targetDistance);
    if (!Number.isFinite(toDistance) || toDistance < 0) {
      toDistance = state.distance;
    }
    if (state.isDisposed) {
      return Promise.resolve({ distance: toDistance, passedStops: [], reachedStop: STOPS[stopIndexForDistance(toDistance)] });
    }
    liftVeil();
    finishFlight();
    finishEffect();
    leaveFinish();
    state.isStalled = false;
    const flightSettings = tierFlightOf(tierName);
    state.trailColour.copy(legColourOf(tierName));
    state.trailWidth = TRAIL_WIDTH * flightSettings.trailScale;
    ship.setGlow(flightSettings.hasGlow, state.trailColour);

    const fromDistance = state.distance;
    const crossed = stopsBetween(fromDistance, toDistance);
    settings.runLog.push({ fromDistance, toDistance, tier: tierName });
    // Only what this flight will show: the rest joins once the ship lands
    // (finishFlight).
    bodies.prefetch(toDistance, FLIGHT_LOOK_AHEAD);

    if (isReducedMotion || !state.isVisible || state.isPaused || state.isContextLost) {
      return cutToDistance(toDistance, crossed);
    }

    return new Promise((resolve) => {
      const flight = {
        fromDistance,
        toDistance,
        settings: flightSettings,
        tierRank: tierRankOf(tierName),
        duration: flightSettings.duration,
        startTime: performance.now(),
        stops: crossed,
        nextStopIndex: 0,
        lastTangent: null,
        resolve,
        fallbackTimer: 0,
      };
      // If animation frames stop (a hidden tab), this still ends the flight.
      flight.fallbackTimer = startTimer(() => {
        if (state.flight === flight) {
          finishFlight();
          snapToDistance();
          draw();
        }
      }, flight.duration + 250);
      state.flight = flight;
      state.frameTimes = [];
      state.hasFilledWindow = false;
      if (flightSettings.hasRing) {
        breakthroughRing.start(performance.now());
      }
      scheduleFrame();
    });
  }

  // Reduced motion (or a hidden tab): fades to dark, moves the ship and the
  // camera in one step, reports the stops passed in order, and fades back.
  function cutToDistance(toDistance, crossed) {
    bodies.prefetch(toDistance);
    return fadeCut(() => {
      state.distance = toDistance;
      reportStops(settings.onArrive, crossed);
      state.throttle = 0.35;
      state.throttleTarget = 0.35;
      snapToDistance();
      draw();
    }).then(() => {
      bodies.request(state.distance);
      return { distance: toDistance, passedStops: crossed, reachedStop: STOPS[stopIndexForDistance(toDistance)] };
    });
  }

  // Fades the dark layer in, runs `change` while the view is covered, and
  // fades back out. Resolves after the fade (CUT_FADE_MILLISECONDS in all).
  function fadeCut(change) {
    return new Promise((resolve) => {
      fadeLayer.style.opacity = "1";
      startTimer(() => {
        change();
        if (!state.isContextLost) {
          fadeLayer.style.opacity = "0";
        }
        startTimer(resolve, CUT_FADE_MILLISECONDS / 2);
      }, CUT_FADE_MILLISECONDS / 2);
    });
  }

  // Starts a short effect on the ship ("ignite", "stall" or "wobble") and
  // returns a Promise that resolves when it ends. Reduced motion skips the
  // movement and only sets the end state.
  function startEffect(kind, duration) {
    if (state.isDisposed) {
      return Promise.resolve();
    }
    finishEffect();
    if (isReducedMotion || !state.isVisible || state.isPaused || state.isContextLost) {
      if (kind === "stall") {
        state.throttle = 0;
        state.throttleTarget = 0;
        state.isStalled = true;
        if (settings.onStall !== null) {
          settings.onStall();
        }
      }
      if (kind === "ignite") {
        state.throttle = 1;
        state.throttleTarget = 1;
      }
      ship.setThrottle(state.throttle, 0, true);
      draw();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const effect = { kind, duration, startTime: performance.now(), resolve, fallbackTimer: 0 };
      effect.fallbackTimer = startTimer(() => {
        if (state.effect === effect) {
          finishEffect();
        }
      }, duration + 250);
      state.effect = effect;
      scheduleFrame();
    });
  }

  /* The finish shot. */

  // Cranes the camera up over the whole flown route, draws each flight as
  // a line in its tier's colour, and holds. First it holds on the last view
  // until the overview is ready (the stand-in planets are built and one
  // hidden draw has paid for the GPU's first look at them), so the slow
  // first overview frame never lands inside the move. With reduced motion
  // it is a fade cut to the same view.
  function showFinish(totalDistance) {
    if (state.isDisposed) {
      return Promise.resolve();
    }
    let finalDistance = Number(totalDistance);
    if (!Number.isFinite(finalDistance) || finalDistance < 0) {
      finalDistance = state.distance;
    }
    finishFlight();
    finishEffect();
    const overview = finishOverlay.build(route, colouredLegs(settings.runLog), finalDistance, camera.aspect, container.clientHeight);
    // Anything not built yet is built now, without waiting for idle time.
    bodies.prepareStandIns(isShotQuiet, true);
    if (isReducedMotion || !state.isVisible || state.isPaused || state.isContextLost) {
      return waitForStandIns().then(() => {
        if (state.isDisposed) {
          return undefined;
        }
        return fadeCut(() => {
          bodies.setOverview(true);
          placeOverview(overview, 1);
          state.isFinished = true;
          state.overview = overview;
          draw();
        });
      });
    }
    return new Promise((resolve) => {
      const finish = {
        overview,
        fromPosition: camera.position.clone(),
        fromQuaternion: camera.quaternion.clone(),
        fromFov: camera.fov,
        resolve,
        fallbackTimer: 0,
        warmTimer: 0,
        // "waiting" for the stand-ins, "settling" after the warm-up draw,
        // then "crane" (the crane and the hold after it).
        phase: "waiting",
        settledFrames: 0,
        // How far the shot has run, in milliseconds of its own clock.
        shotTime: 0,
        craneStartedAt: 0,
      };
      finish.fallbackTimer = startTimer(() => {
        if (state.finish === finish) {
          endFinish();
        }
      }, finishLimitMilliseconds());
      // Never hold on the last view longer than the warm limit.
      finish.warmTimer = startTimer(() => {
        if (state.finish === finish && finish.phase !== "crane") {
          startCrane(finish, performance.now());
        }
      }, FINISH_WARM_LIMIT_MILLISECONDS);
      state.finish = finish;
      scheduleFrame();
    });
  }

  // The most the whole finish shot can take, in milliseconds: the ready hold
  // plus the ceiling for the crane and the hold. The game waits this long.
  function finishLimitMilliseconds() {
    return FINISH_WARM_LIMIT_MILLISECONDS + FINISH_CEILING_MILLISECONDS;
  }

  // Whether the scene is resting (no flight, effect or finish shot), so the
  // stand-in planets may be built without costing a frame.
  function isShotQuiet() {
    return state.flight === null && state.effect === null && state.finish === null;
  }

  // Resolves when the stand-in planets are ready, or after the warm limit.
  function waitForStandIns() {
    return new Promise((resolve) => {
      let isDone = false;
      function finishWaiting() {
        if (!isDone) {
          isDone = true;
          resolve();
        }
      }
      bodies.standInsReady().then(finishWaiting);
      startTimer(finishWaiting, FINISH_WARM_LIMIT_MILLISECONDS);
    });
  }

  // One hidden draw of the overview, then the view the player was on again.
  // The GPU's first look at all the planets and lines is slow; paying for it
  // here, on a view that does not move, keeps it out of the crane.
  function warmOverviewDraw(finish) {
    bodies.setOverview(true);
    placeOverview(finish.overview, 1);
    renderScene();
    bodies.setOverview(false);
    finishOverlay.setVisible(false);
    camera.position.copy(finish.fromPosition);
    camera.quaternion.copy(finish.fromQuaternion);
    camera.fov = finish.fromFov;
    camera.far = SKY_RADIUS * 1.3;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    bodies.clampToPixels(camera, container.clientHeight, 0);
    bodies.update(state.distance, camera, state.elapsedSeconds, false);
    sky.follow(camera, sunCentre, false);
  }

  // Starts the crane: the shot's own clock begins at zero from this frame.
  function startCrane(finish, frameTime) {
    clearTimer(finish.warmTimer);
    finish.phase = "crane";
    finish.shotTime = 0;
    finish.craneStartedAt = frameTime;
    bodies.setOverview(true);
    state.needsDraw = true;
  }

  // One frame of the finish shot. While it waits and settles the camera
  // stays on the last view. In the crane the camera eases from there to the
  // overview, then holds until the shot's time is up.
  function updateFinish(frameTime, deltaSeconds) {
    const finish = state.finish;
    ship.setThrottle(0.35, state.elapsedSeconds, true);
    for (const trail of trails) {
      trail.update(frameTime / 1000, camera.position, state.trailColour, state.trailWidth);
    }
    if (finish.phase === "waiting") {
      if (bodies.areStandInsReady()) {
        warmOverviewDraw(finish);
        finish.phase = "settling";
        finish.settledFrames = 0;
      }
      return;
    }
    if (finish.phase === "settling") {
      finish.settledFrames = finish.settledFrames + 1;
      if (finish.settledFrames >= FINISH_SETTLE_FRAMES) {
        startCrane(finish, frameTime);
      }
      return;
    }
    // Frames after the first move the shot on by their real time, at most
    // FINISH_STEP_LIMIT_MILLISECONDS each.
    if (frameTime > finish.craneStartedAt) {
      finish.shotTime = finish.shotTime + Math.min(deltaSeconds * 1000, FINISH_STEP_LIMIT_MILLISECONDS);
    }
    const progress = easeInOutCubic(Math.min(1, finish.shotTime / FINISH_CRANE_MILLISECONDS));
    placeOverview(finish.overview, progress, finish);
    if (finish.shotTime >= FINISH_CRANE_MILLISECONDS + FINISH_HOLD_MILLISECONDS || frameTime - finish.craneStartedAt > FINISH_CEILING_MILLISECONDS) {
      endFinish();
    }
  }

  const overviewQuaternion = new THREE.Quaternion();

  // Puts the camera `progress` (0 to 1) of the way from `from` (the camera
  // at the start of the shot) to the overview, and shows the overlay.
  function placeOverview(overview, progress, from) {
    if (from === undefined) {
      camera.position.copy(overview.position);
      camera.quaternion.copy(overview.quaternion);
      camera.fov = overview.fov;
    } else {
      camera.position.lerpVectors(from.fromPosition, overview.position, progress);
      overviewQuaternion.copy(from.fromQuaternion).slerp(overview.quaternion, progress);
      camera.quaternion.copy(overviewQuaternion);
      camera.fov = lerp(from.fromFov, overview.fov, progress);
    }
    camera.far = overview.far;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    finishOverlay.show(progress, renderer.domElement.height);
    sky.follow(camera, sunCentre, true);
    bodies.update(state.distance, camera, state.elapsedSeconds, false);
    bodies.clampToPixels(camera, container.clientHeight, 6 * progress);
    const grade = route.gradeAt(state.distance);
    applyGrade(grade);
  }

  // Ends the finish shot and resolves its Promise; the view stays on the
  // overview.
  function endFinish() {
    const finish = state.finish;
    if (finish === null) {
      return;
    }
    state.finish = null;
    state.isFinished = true;
    state.overview = finish.overview;
    bodies.setOverview(true);
    placeOverview(finish.overview, 1);
    clearTimer(finish.fallbackTimer);
    clearTimer(finish.warmTimer);
    state.needsDraw = true;
    finish.resolve();
  }

  // Skips the rest of the finish shot: the view jumps to the overview and
  // the shot's Promise resolves. Nothing happens when no shot is running.
  function skipFinish() {
    if (state.finish !== null) {
      endFinish();
      draw();
    }
  }

  // Leaves the overview (a flight after the finish, in tests or a replay).
  function leaveFinish() {
    if (state.finish !== null) {
      endFinish();
    }
    if (!state.isFinished) {
      return;
    }
    state.isFinished = false;
    state.overview = null;
    finishOverlay.hide();
    bodies.setOverview(false);
    bodies.clampToPixels(camera, container.clientHeight, 0);
    camera.far = SKY_RADIUS * 1.3;
    snapToDistance();
  }

  // The colour of the contrail for a tier, and of its line in the finish shot: a hot
  // white core tinted toward the tier's colour.
  function legColourOf(tierName) {
    const flightSettings = tierFlightOf(tierName);
    let colour = flightSettings.colour;
    if (colour === "brand") {
      colour = settings.accentColor;
    }
    return new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.35);
  }

  // The flights of a run, { fromDistance, toDistance, tier } each, with the colours of
  // their lines.
  function colouredLegs(legs) {
    return legs.map((leg) => {
      return { fromDistance: leg.fromDistance, toDistance: leg.toDistance, colour: legColourOf(leg.tier) };
    });
  }

  // Shows the overview of a run that is over, from its flights alone (the
  // score page's map of the route): `legs` is a list of { fromDistance,
  // toDistance, tier } with tier "common" ... "destinillion" or "bonus", and
  // `totalDistance` is how far the run got. Then it is the same shot as at
  // the end of a run.
  function showOverview(legs, totalDistance) {
    settings.runLog.length = 0;
    for (const leg of legs) {
      settings.runLog.push({ fromDistance: Number(leg.fromDistance), toDistance: Number(leg.toDistance), tier: leg.tier });
    }
    let finalDistance = Number(totalDistance);
    if (!Number.isFinite(finalDistance) || finalDistance < 0) {
      finalDistance = 0;
    }
    state.distance = finalDistance;
    return showFinish(finalDistance);
  }

  /* Tab visibility, pausing and the WebGL context. */

  // Stops drawing and settles anything running, so the game's Promises
  // resolve and the next prompt can open.
  function settleNow() {
    cancelFrame();
    if (state.flight !== null) {
      finishFlight();
      snapToDistance();
    }
    finishEffect();
    if (state.finish !== null) {
      endFinish();
    }
  }

  // Starts drawing again after a pause or a hidden tab.
  function wakeUp() {
    state.lastFrameTime = 0;
    state.lastDrawTime = 0;
    state.needsDraw = true;
    if (!state.isVeiled) {
      draw();
    }
    scheduleFrame();
  }

  // A hidden tab stops drawing at once.
  function onVisibilityChange() {
    state.isVisible = document.visibilityState !== "hidden";
    if (!state.isVisible) {
      settleNow();
      return;
    }
    state.shownAt = performance.now();
    if (!state.isPaused) {
      wakeUp();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  // The GPU took the context away (too many tabs, a driver reset, a phone
  // under memory pressure). It is not asked for again: the pictures of the maps are
  // closed, so they could not be filled in again. Whatever is running is settled, and
  // createJourneyScene() shows the still view and tries a new one.
  function onContextLost() {
    state.isContextLost = true;
    settleNow();
    endWaits();
    if (state.isInUse) {
      making.onLost(view, state.distance, wasPageHidden());
    }
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);

  // Whether the page is hidden, or was until a moment ago.
  function wasPageHidden() {
    return !state.isVisible || performance.now() - state.shownAt < BACK_IN_VIEW_MILLISECONDS;
  }

  /* Starting up. */

  // Shows the view, which has been black until now, at the ship's place.
  function liftVeil() {
    if (!state.isVeiled || state.isDisposed || state.isContextLost) {
      return;
    }
    state.isVeiled = false;
    bodies.request(state.distance);
    snapToDistance();
    draw();
    fadeLayer.style.opacity = "0";
    state.needsDraw = true;
    scheduleFrame();
  }

  // Makes the first picture ready: the sky and the ship and, with `waitsForWorlds`, the
  // worlds round the ship (at most READY_TIMEOUT_MILLISECONDS), so that they never pop
  // from plain to mapped on screen.
  async function startUp() {
    resize();
    // The sky and the ship first: the first world would otherwise be drawn together with
    // them and wait for all their shaders in one go.
    snapToDistance();
    await compileForDrawing(scene, camera, scene).catch((error) => {
      console.warn("[journey] shader warm-up failed", error);
    });
    await orStopped(finishPrograms(scene));
    if (making.waitsForWorlds) {
      const timeout = new Promise((resolve) => {
        startTimer(resolve, READY_TIMEOUT_MILLISECONDS);
      });
      await orStopped(Promise.race([bodies.request(state.distance), timeout]));
      snapToDistance();
    }
    if (state.isDisposed || state.isContextLost) {
      throw new Error("the view is over");
    }
    if (making.waitsForWorlds) {
      liftVeil();
    }
    if (settings.isOverviewOnly) {
      warmOverlay();
      bodies.prepareStandIns(isShotQuiet, true);
    }
  }

  // Compiles the finish overlay's shaders ahead of the finish shot.
  function warmOverlay() {
    if (state.isDisposed || state.isContextLost) {
      return Promise.resolve();
    }
    return finishOverlay.warm(compileForDrawing, camera, scene).catch((error) => {
      console.warn("[journey] the finish overlay warm-up failed", error);
    });
  }

  /* Getting everything ready before the game. */

  // Whether the running prepareAll() works behind a game that is on.
  function isWorkingQuietly() {
    return state.wishes !== null && state.wishes.isQuiet;
  }

  // Whether the game leaves room for heavy work. Not while something moves, and not
  // while the player types, unless it is for a world that should be in sight already. On
  // a phone or tablet not in a hidden page either: those are closed first for the memory
  // they take, and the loading goes on when the player is back.
  function isRoomForWork() {
    if (!state.isVisible && readDeviceFacts(null).isTouch) {
      return false;
    }
    return bodies.isBuildingWanted() || performance.now() - state.typedAt >= TYPING_PAUSE_MILLISECONDS;
  }

  // Whether heavy work costs nobody a frame: while the view is veiled, or else when the
  // ship rests and the game leaves room for it.
  function isResting() {
    return state.isVeiled || (isShotQuiet() && isRoomForWork());
  }

  // Resolves when isResting() says so. Rejects when the view is over.
  function untilResting() {
    return untilTrue(isResting);
  }

  // The same for the maps and the stand-in planets, which may also be made while the
  // finish shot holds on the last view: that is what it waits for.
  function untilRestingOrHolding() {
    return untilTrue(() => {
      return isResting() || (state.finish !== null && state.finish.phase === "waiting");
    });
  }

  // Resolves when `isTrue()` says so, looking again every REST_LOOK_MILLISECONDS.
  // Rejects when the view is over.
  async function untilTrue(isTrue) {
    while (!isTrue()) {
      await orStopped(
        new Promise((resolve) => {
          setTimeout(resolve, REST_LOOK_MILLISECONDS);
        })
      );
    }
  }

  // The files prepareAll() is fetching, in the order they are needed.
  let wantedFiles = [];

  // Tells the loading screen how far it is: downloads, worlds, then the rest.
  function reportProgress() {
    if (state.wishes === null) {
      return;
    }
    const total = WORLD_BODIES.length;
    const done = state.progress.readyWorlds;
    const rest = 1 - DOWNLOAD_SHARE - WORLD_SHARE;
    const share = DOWNLOAD_SHARE * mapLoader.progress(wantedFiles) + WORLD_SHARE * (done / total) + rest * state.progress.engineShare;
    state.wishes.highestShare = Math.min(1, Math.max(share, state.wishes.highestShare));
    try {
      state.wishes.onStep({ share: state.wishes.highestShare, label: state.progress.label, done, total });
    } catch (error) {
      console.error("[journey] onStep failed", error);
    }
  }

  // Moves on to the next line of the loading screen.
  function reportStep(label) {
    state.progress.label = label;
    reportProgress();
  }

  // Where the ship rests with the best view of a world: its stop on the route.
  function viewDistanceOf(worldBody) {
    if (VIEW_DISTANCES[worldBody.key] !== undefined) {
      return VIEW_DISTANCES[worldBody.key];
    }
    const stop = route.nodes.find((node) => {
      return node.body !== null && node.body.key === worldBody.key && node.framing !== "via";
    });
    return stop.distance;
  }

  // Draws what `arrange()` sets up into one small corner of the picture that the
  // scene is really drawn into, puts everything back and waits until the graphics card has
  // done it. The first draw of a shader or a shape is slow, however few pixels it fills, so
  // it is paid for here. `arrange()` may move the camera and change the scene; `restore()`
  // undoes the latter.
  async function drawInCorner(arrange, restore) {
    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    arrange();
    camera.updateMatrixWorld();
    if (glare === null) {
      renderer.setScissor(0, 0, CORNER_PIXELS, CORNER_PIXELS);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
    } else {
      glare.target.scissor.set(0, 0, CORNER_PIXELS, CORNER_PIXELS);
      glare.target.scissorTest = true;
      renderer.setRenderTarget(glare.target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      glare.target.scissorTest = false;
    }
    restore();
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.updateMatrixWorld();
    // Without the glare pass the corner is on the screen itself, and the browser would
    // show it on black, so the real view is drawn over it before it gets the chance.
    if (glare === null && !state.isVeiled) {
      draw();
    }
    await orStopped(waitForGraphics(renderer.getContext()));
  }

  // Has Three.js look over the shaders below `root`, one material at a time, with a turn
  // for the browser between them. It does so at a shader's first use and waits for the
  // graphics card each time, which in one go would hold the page up for a whole world.
  async function finishPrograms(root) {
    const materials = new Set();
    root.traverse((object) => {
      forEachMaterial(object, (material) => {
        materials.add(material);
      });
    });
    for (const material of materials) {
      await giveTurn();
      await untilResting();
      const program = renderer.properties.get(material).currentProgram;
      if (program !== undefined) {
        program.getUniforms();
      }
    }
  }

  // Draws a world that is not in the scene yet into the corner, once whole and once half
  // faded, as seen from its stop.
  async function warmWorld(entry) {
    const centre = new THREE.Vector3().fromArray(entry.worldBody.centre);
    const distance = viewDistanceOf(entry.worldBody);
    const pose = route.poseAt(distance);
    const framing = route.framingAt(distance, pose, camera.fov, container.clientHeight);
    for (const amount of [1, 0.5]) {
      await untilResting();
      await drawInCorner(
        () => {
          scene.add(entry.holder);
          entry.holder.visible = true;
          entry.holder.updateMatrixWorld(true);
          callBody(entry.body, "setPresence", 1);
          callBody(entry.body, "setSight", 1);
          setFade(entry, amount);
          camera.position.copy(framing.camera);
          camera.lookAt(centre);
        },
        () => {
          setFade(entry, 1);
          scene.remove(entry.holder);
        }
      );
    }
  }

  // Draws the effects of rare flights into the corner. They stay hidden until such a
  // flight comes, so nothing else would have drawn them before.
  async function warmEffects() {
    await untilResting();
    const effects = [trails[0].mesh, trails[1].mesh, speedField.mesh, sparkles.points, breakthroughRing.mesh];
    const wasVisible = effects.map((effect) => {
      return effect.visible;
    });
    await drawInCorner(
      () => {
        for (const effect of effects) {
          effect.visible = true;
        }
      },
      () => {
        effects.forEach((effect, index) => {
          effect.visible = wasVisible[index];
        });
      }
    );
  }

  // Draws one whole frame and returns how long the graphics card needed, in milliseconds.
  async function timeOneFrame() {
    await orStopped(waitForGraphics(renderer.getContext()));
    const startedAt = performance.now();
    renderScene();
    await orStopped(waitForGraphics(renderer.getContext()));
    return performance.now() - startedAt;
  }

  // Whether the device cannot even keep up at half sharpness, judged by the first world. The
  // first draw at each size does not count: it pays for shaders and buffers.
  async function isTooSlowForClass() {
    if (container.clientWidth === 0 || container.clientHeight === 0) {
      return false;
    }
    bodies.request(state.distance);
    snapToDistance();
    renderScene();
    if ((await timeOneFrame()) <= TOO_SLOW_MILLISECONDS) {
      return false;
    }
    state.renderScale = MINIMUM_RENDER_SCALE;
    applyPixelRatio();
    renderScene();
    const time = await timeOneFrame();
    state.renderScale = 1;
    applyPixelRatio();
    return time > TOO_SLOW_MILLISECONDS;
  }

  // Resolves when the element has a size to draw at, or when somebody plays or the
  // wishes are withdrawn.
  async function untilSized() {
    while (!isWorkingQuietly() && !state.wishes.signal.aborted && (container.clientWidth === 0 || container.clientHeight === 0)) {
      await orStopped(
        new Promise((resolve) => {
          setTimeout(resolve, REST_LOOK_MILLISECONDS);
        })
      );
    }
  }

  // Draws one whole hidden frame at every stop, so the first real one at each is quick,
  // and then picks the sharpness the device can keep up with.
  async function lookRound() {
    await untilSized();
    const times = [];
    const stops = route.nodes.filter((node) => {
      return node.framing !== "via";
    });
    for (const stop of stops) {
      if (isWorkingQuietly() || state.wishes.signal.aborted) {
        return;
      }
      const distance = state.distance;
      const startedAt = performance.now();
      state.distance = stop.distance;
      bodies.request(stop.distance);
      snapToDistance();
      renderScene();
      state.distance = distance;
      bodies.request(distance);
      snapToDistance();
      await orStopped(waitForGraphics(renderer.getContext()));
      times.push(performance.now() - startedAt);
      state.progress.engineShare = 0.5 + (0.4 * times.length) / stops.length;
      reportProgress();
    }
    if (settings.measuresSpeed) {
      chooseSharpness(times);
    }
  }

  // Sets the sharpness for a device whose middle frame of the look round took longer
  // than a smooth flight allows: the time goes with the number of pixels.
  function chooseSharpness(times) {
    if (times.length === 0) {
      return;
    }
    const middle = medianOf(times);
    if (middle <= SLOW_FRAME_MILLISECONDS) {
      return;
    }
    const wanted = Math.sqrt(SLOW_FRAME_MILLISECONDS / middle);
    let scale = 1;
    while (scale > wanted && scale > MINIMUM_RENDER_SCALE) {
      scale = Math.max(MINIMUM_RENDER_SCALE, scale - RENDER_SCALE_STEP);
    }
    state.nextRenderScale = scale;
    applyNextRenderScale();
  }

  // Draws the finish shot of a made-up run once, hidden, and puts the view back.
  async function warmFinishShot() {
    if (isWorkingQuietly() || state.wishes.signal.aborted) {
      return;
    }
    const legs = colouredLegs([{ fromDistance: 0, toDistance: ROUTE_END, tier: "common" }]);
    const overview = finishOverlay.build(route, legs, ROUTE_END + 200, camera.aspect, container.clientHeight);
    bodies.setOverview(true);
    placeOverview(overview, 1);
    renderScene();
    bodies.setOverview(false);
    finishOverlay.hide();
    bodies.clampToPixels(camera, container.clientHeight, 0);
    camera.far = SKY_RADIUS * 1.3;
    snapToDistance();
    await orStopped(waitForGraphics(renderer.getContext()));
  }

  // Takes over whether somebody plays. The view shows as soon as somebody does.
  function setQuiet(flag) {
    mapLoader.setQuiet(flag);
    if (state.wishes !== null) {
      state.wishes.isQuiet = flag;
    }
    if (flag) {
      bodies.calmStandIns(isResting);
      liftVeil();
    }
  }

  // The work of prepareAll(): the worlds one by one, then everything else.
  async function prepareEverything(wishes, canGoLighter) {
    const order = bodies.buildOrder(wishes.order, state.distance);
    wantedFiles = Array.from(new Set(order.flatMap(bodies.filesOf)));
    reportStep("Fetching the planets");
    mapLoader.fetchAhead(wantedFiles);
    for (const key of order) {
      if (wishes.signal.aborted) {
        return "stopped";
      }
      reportStep(`Getting ${WORLD_TITLES[key]} ready`);
      await orStopped(bodies.prepare(key));
      state.progress.readyWorlds = state.progress.readyWorlds + 1;
      reportProgress();
      const isFirst = state.progress.readyWorlds === 1;
      if (isFirst && canGoLighter && !wishes.isQuiet && lighterClass(profile.className) !== "still" && (await isTooSlowForClass())) {
        return "too slow";
      }
      await giveTurn();
    }
    reportStep("Warming up the engines");
    await warmEffects();
    await warmOverlay();
    bodies.prepareStandIns(isResting, !wishes.isQuiet);
    await orStopped(bodies.standInsReady());
    state.progress.engineShare = 0.5;
    if (!wishes.isQuiet) {
      reportStep("One last look round");
      await lookRound();
      await warmFinishShot();
    }
    if (wishes.signal.aborted) {
      return "stopped";
    }
    return "done";
  }

  // Builds and draws everything once (see prepareAll in createJourneyScene). Resolves
  // with "done", "stopped" (ended, or the view is over) or "too slow" for its class.
  async function prepareAll(wishes, canGoLighter) {
    state.wishes = wishes;
    state.progress = { label: "", readyWorlds: 0, engineShare: 0 };
    mapLoader.setQuiet(wishes.isQuiet);
    if (wishes.isQuiet) {
      liftVeil();
    } else {
      settleNow();
      state.isVeiled = true;
      fadeLayer.style.opacity = "1";
    }
    let outcome = "stopped";
    try {
      outcome = await prepareEverything(wishes, canGoLighter);
    } catch (error) {
      if (!state.isDisposed && !state.isContextLost) {
        // Nothing here may stop the game: what is missing is made when it is needed.
        console.warn("[journey] getting ready broke off", error);
        outcome = "done";
      }
    }
    if (outcome === "done") {
      state.isPrepared = true;
      state.progress.engineShare = 1;
      liftVeil();
      reportStep("All set");
    }
    state.wishes = null;
    return outcome;
  }

  /* The controls. */

  // Frees everything: the frame loop, timers, listeners, GPU memory and
  // the canvas. Safe to call twice. Unsettled Promises are resolved first.
  function dispose() {
    if (state.isDisposed) {
      return;
    }
    settleNow();
    state.isDisposed = true;
    endWaits();
    making.closingSignal.removeEventListener("abort", dispose);
    for (const timer of state.pendingTimers) {
      clearTimeout(timer);
    }
    state.pendingTimers.clear();
    resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    bodies.dispose();
    mapLoader.dispose();
    finishOverlay.dispose();
    disposeObjectTree(scene);
    for (const texture of ownedTextures) {
      texture.dispose();
    }
    if (glare !== null) {
      glare.dispose();
    }
    renderer.renderLists.dispose();
    renderer.dispose();
    // Hand the context back now rather than at garbage collection: browsers
    // allow only a few live WebGL contexts, and players open and close the
    // game screen many times.
    if (!state.isContextLost) {
      renderer.forceContextLoss();
    }
    wrapper.remove();
    ledger.clear();
  }

  // The memory held as far as the page can count it, in bytes. Shapes count twice
  // until Three.js has let go of its own copy.
  function countedMemory() {
    return {
      total: ledger.total(),
      peak: ledger.peak(),
      ceiling: ledger.ceiling(),
      textures: ledger.sumOf("textures"),
      buffers: ledger.sumOf("buffers"),
      geometry: ledger.sumOf("geometry"),
    };
  }

  // Numbers for tests and a debug overlay.
  function getStats() {
    const drawingBuffer = new THREE.Vector2();
    renderer.getDrawingBufferSize(drawingBuffer);
    const sorted = state.allFrameTimes.slice().sort((first, second) => {
      return first - second;
    });
    let averageFrame = 0;
    let slowFrame = 0;
    if (sorted.length > 0) {
      averageFrame = averageOf(sorted);
      slowFrame = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    }
    return {
      isWebGl: true,
      quality: profile.quality,
      deviceClass: profile.className,
      // Whether it stayed slow even at the least sharpness.
      isTooSlow: state.slowWindowsAtFloor >= 2,
      renderScale: state.renderScale,
      pixelRatio: renderer.getPixelRatio(),
      drawingBufferWidth: drawingBuffer.x,
      drawingBufferHeight: drawingBuffer.y,
      lastWindowAverageMilliseconds: state.lastWindowAverage,
      averageFrameMilliseconds: averageFrame,
      p95FrameMilliseconds: slowFrame,
      busyFramesMeasured: sorted.length,
      framesDrawn: state.framesDrawn,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      residentBodies: bodies.residentKeys(),
      distance: state.distance,
      isReducedMotion,
      isStalled: state.isStalled,
      isContextLost: state.isContextLost,
      cameraToShip: camera.position.distanceTo(ship.group.position),
      cameraPosition: camera.position.toArray(),
      shipPosition: ship.group.position.toArray(),
    };
  }

  const view = {
    isWebGl: true,
    distance() {
      return state.distance;
    },
    // Whether this view is over.
    isGone() {
      return state.isDisposed || state.isContextLost;
    },
    prepareAll,
    setQuiet,
    // The score page's map never needs more than it loads by itself.
    isPrepared() {
      return state.isPrepared || settings.isOverviewOnly;
    },
    hasMissingMaps() {
      return mapLoader.hasMissingMaps();
    },
    // Whether the run is over: the finish shot is running or holding.
    hasFinished() {
      return state.isFinished || state.finish !== null;
    },
    noteTyping() {
      state.typedAt = performance.now();
    },
    countedMemory,
    resetRun() {
      finishFlight();
      finishEffect();
      leaveFinish();
      state.isStalled = false;
      state.throttle = 0.35;
      state.throttleTarget = 0.35;
      state.slowWindowsAtFloor = 0;
      state.distance = 0;
      bodies.request(0);
      if (!state.isVeiled) {
        snapToDistance();
      }
      state.needsDraw = true;
    },
    flyTo,
    showWrong() {
      return startEffect("wobble", WOBBLE_MILLISECONDS);
    },
    showStall() {
      finishFlight();
      return startEffect("stall", STALL_MILLISECONDS);
    },
    showFinish,
    skipFinish,
    finishLimitMilliseconds,
    showOverview,
    ignite() {
      state.isStalled = false;
      state.throttleTarget = 1;
      return startEffect("ignite", IGNITION_MILLISECONDS);
    },
    jumpTo(targetDistance) {
      let toDistance = Number(targetDistance);
      if (!Number.isFinite(toDistance) || toDistance < 0) {
        toDistance = 0;
      }
      finishFlight();
      finishEffect();
      leaveFinish();
      state.isStalled = false;
      state.distance = toDistance;
      return bodies.request(toDistance).then(() => {
        const placed = { distance: toDistance, passedStops: [], reachedStop: STOPS[stopIndexForDistance(toDistance)] };
        // The view may have moved on while the worlds were loading: to a flight, the
        // finish shot, the map of the route or another place.
        const hasMovedOn = state.flight !== null || state.finish !== null || state.isFinished || state.distance !== toDistance;
        if (state.isDisposed || state.isVeiled || hasMovedOn) {
          return placed;
        }
        snapToDistance();
        draw();
        state.needsDraw = true;
        scheduleFrame();
        return placed;
      });
    },
    setReducedMotion(flag) {
      isReducedMotion = flag;
      bodies.setReducedMotion(flag);
      if (isReducedMotion) {
        settleNow();
        snapIfIdle();
        draw();
      } else {
        wakeUp();
      }
    },
    resize,
    pause() {
      state.isPaused = true;
      settleNow();
      if (!container.isConnected) {
        // Out of the page its size is 0, which makes the drawing buffers tiny.
        resize();
      }
    },
    resume() {
      if (!state.isPaused) {
        return;
      }
      state.isPaused = false;
      if (state.isVisible) {
        wakeUp();
      }
    },
    setAccentColor(colour) {
      settings.accentColor = colour;
      ship.setAccentColor(colour);
      state.needsDraw = true;
      if (isReducedMotion) {
        draw();
      }
    },
    projectWorldPoint(point) {
      camera.updateMatrixWorld(true);
      const projected = new THREE.Vector3().fromArray(point).project(camera);
      return [projected.x, projected.y, projected.z];
    },
    projectStops() {
      return finishOverlay.projectStops(camera, container.clientWidth, container.clientHeight);
    },
    getStats,
    inspect() {
      return { THREE, scene, camera, renderer, ship: ship.group };
    },
    dispose,
  };

  making.closingSignal.addEventListener("abort", dispose);
  try {
    await startUp();
    if (making.closingSignal.aborted) {
      throw new Error("the view is over");
    }
  } catch (error) {
    error.isContextLost = state.isContextLost;
    error.wasHidden = wasPageHidden();
    dispose();
    throw error;
  }
  state.isInUse = true;
  return view;
}

// How rare a tier is, 0 (common) to 5 (One in a Destinillion); the bonus
// flies like common. Used to scale the engine burn.
function tierRankOf(tierName) {
  const order = ["common", "uncommon", "rare", "legendary", "exotic", "destinillion"];
  const rank = order.indexOf(tierName);
  if (rank < 0) {
    return 0;
  }
  return rank;
}

/* Tone mapping. */

// Squeezes the light of the scene into what a screen can show, the same way
// for every material: colours stay exactly as lit up to 0.7, and anything
// brighter rolls off softly toward white (after the Khronos "neutral" curve,
// without its dark toe). Patched into Three.js's CustomToneMapping once,
// before any material compiles. No colour grade happens here: the worlds are
// tinted in space/destiny-grades.js, the sky and the ship by PLACE_GRADES.
function patchToneMapping(THREE) {
  const chunkName = "tonemapping_pars_fragment";
  const original = THREE.ShaderChunk[chunkName];
  if (original.indexOf("destinillionTone") >= 0) {
    return;
  }
  const stub = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  const curve = `
// destinillionTone: straight up to 0.7, then a soft shoulder.
vec3 CustomToneMapping( vec3 color ) {
  color = max( color * toneMappingExposure, vec3( 0.0 ) );
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak <= 0.7 ) {
    return color;
  }
  float newPeak = 1.0 - 0.09 / ( peak - 0.4 );
  color *= newPeak / peak;
  float paleness = 1.0 - 1.0 / ( 0.15 * ( peak - newPeak ) + 1.0 );
  return mix( color, vec3( newPeak ), paleness );
}`;
  if (original.indexOf(stub) < 0) {
    return;
  }
  THREE.ShaderChunk[chunkName] = original.replace(stub, curve);
}

/* The route: where the ship rests and flies, and how each place looks. */

// Joins the route's nodes into one smooth curve and returns lookups by
// distance: the ship's pose, the camera framing and the colour grade.
function buildRoute(THREE) {
  const knownIds = new Set(BODY_IDS);
  const bodyByKey = {};
  for (const body of WORLD_BODIES) {
    let isAvailable = false;
    for (const id of body.ids) {
      if (knownIds.has(id)) {
        isAvailable = true;
      }
    }
    bodyByKey[body.key] = { key: body.key, centre: new THREE.Vector3().fromArray(body.centre), radius: body.radius, isAvailable };
  }

  // The nodes, with distances from the route module.
  const nodes = [];
  for (const layout of ROUTE_LAYOUT) {
    let distance = layout.distance;
    const stop = STOPS.find((entry) => {
      return entry.id === layout.id;
    });
    if (stop !== undefined) {
      distance = stop.distance;
    }
    let point;
    if (layout.point === "dreadnaught") {
      point = dreadnaughtPoint(THREE, bodyByKey.saturn, bodyByKey.europa);
    } else {
      point = new THREE.Vector3().fromArray(layout.point);
    }
    let body = null;
    if (layout.bodyKey !== null && layout.bodyKey !== undefined) {
      body = bodyByKey[layout.bodyKey];
    }
    let lookBody = null;
    if (layout.lookKey !== undefined && bodyByKey[layout.lookKey].isAvailable) {
      lookBody = bodyByKey[layout.lookKey];
    }
    if (layout.lookPoint !== undefined) {
      lookBody = { key: layout.bodyKey, centre: new THREE.Vector3().fromArray(layout.lookPoint), radius: body.radius, isAvailable: body.isAvailable };
    }
    // A place whose body the bodies module cannot draw is framed as open
    // space (looking along the path) rather than at an empty point.
    let framing = layout.framing;
    if (framing === "body" && (body === null || !body.isAvailable)) {
      framing = "open";
    }
    nodes.push({ id: layout.id, distance, point, framing, body, lookBody, grade: null });
  }
  for (let index = 1; index < nodes.length; index += 1) {
    if (!(nodes[index].distance > nodes[index - 1].distance)) {
      throw new Error(`[journey] route nodes out of order at ${nodes[index].id}`);
    }
  }
  const curve = new THREE.CatmullRomCurve3(
    nodes.map((node) => {
      return node.point;
    }),
    false,
    "centripetal"
  );
  const lastIndex = nodes.length - 1;

  // The length of each leg in world units, for the arrival drift.
  const legLengths = [];
  for (let index = 0; index < lastIndex; index += 1) {
    let length = 0;
    let previous = curve.getPoint(index / lastIndex);
    for (let step = 1; step <= 40; step += 1) {
      const point = curve.getPoint((index + step / 40) / lastIndex);
      length = length + point.distanceTo(previous);
      previous = point;
    }
    legLengths.push(length);
  }

  // The places that set a framing and a grade: every node but the via nodes.
  const places = nodes.filter((node) => {
    return node.framing !== "via";
  });
  for (const place of places) {
    place.grade = makeGrade(THREE, PLACE_GRADES[place.id]);
  }
  const beyondGrade = makeGrade(THREE, PLACE_GRADES.beyond);
  const endPoint = curve.getPoint(1);
  const endTangent = curve.getTangent(1).normalize();

  // The leg a distance falls in: the index of the node before it and how
  // far (0 to 1) toward the next. Past the end, `beyond` is the distance
  // past Kepler.
  function legOf(distance, list) {
    if (distance <= list[0].distance) {
      return { index: 0, fraction: 0, beyond: 0 };
    }
    for (let index = 0; index < list.length - 1; index += 1) {
      const from = list[index].distance;
      const to = list[index + 1].distance;
      if (distance < to) {
        return { index, fraction: (distance - from) / (to - from), beyond: 0 };
      }
    }
    return { index: list.length - 1, fraction: 0, beyond: distance - list[list.length - 1].distance };
  }

  // The curve parameter for a distance. Inside a stop's arrival window the
  // ship moves only a little (at most 0.6 body radii, and at most 4% of the
  // leg), so the rest framing does not slide off the planet; the rest of
  // the leg takes up the difference.
  function parameterOf(distance) {
    const leg = legOf(distance, nodes);
    if (leg.beyond > 0) {
      return { parameter: 1, beyond: leg.beyond };
    }
    const fromNode = nodes[leg.index];
    const toNode = nodes[Math.min(lastIndex, leg.index + 1)];
    let mapped = leg.fraction;
    if (fromNode.framing !== "via" && leg.index < lastIndex) {
      const span = toNode.distance - fromNode.distance;
      const windowFraction = Math.min(0.6, ARRIVE_WINDOW / span);
      let driftUnits = 1.5;
      if (fromNode.body !== null) {
        driftUnits = fromNode.body.radius * 0.6;
      }
      const driftFraction = Math.min(0.04, driftUnits / legLengths[leg.index]);
      if (leg.fraction < windowFraction) {
        mapped = (leg.fraction / windowFraction) * driftFraction;
      } else {
        mapped = driftFraction + ((leg.fraction - windowFraction) / (1 - windowFraction)) * (1 - driftFraction);
      }
    }
    return { parameter: (leg.index + mapped) / lastIndex, beyond: 0 };
  }

  // Where the ship is and which way it faces at `distance`. Past Kepler it
  // carries straight on along the final direction.
  function poseAt(distance) {
    const where = parameterOf(distance);
    if (where.beyond > 0) {
      const position = endPoint.clone().addScaledVector(endTangent, where.beyond * BEYOND_UNITS_PER_DISTANCE);
      return { position, tangent: endTangent.clone() };
    }
    const position = curve.getPoint(where.parameter);
    const tangent = curve.getTangent(Math.min(0.9995, Math.max(0.0005, where.parameter))).normalize();
    return { position, tangent };
  }

  // The camera position and look point for a ship resting at `pose`:
  // blended from the last place's rest framing (inside its arrival window),
  // a cruise framing in open space, and the next place's rest framing over
  // the last 30% of the leg.
  function framingAt(distance, pose, fov, viewHeight) {
    const leg = legOf(distance, places);
    const fromPlace = places[leg.index];
    if (leg.beyond > 0) {
      const ahead = beyondFraming(THREE, pose, leg.beyond);
      const turned = smoothStep(0, BEYOND_TURN_DISTANCE, leg.beyond);
      if (turned === 1) {
        return ahead;
      }
      const beside = restFraming(THREE, fromPlace, pose, fov, viewHeight);
      const besideOffset = beside.camera.clone().sub(pose.position);
      const aheadOffset = ahead.camera.clone().sub(pose.position);
      const turningCamera = mixOffsets(THREE, [{ offset: besideOffset, weight: 1 - turned }, { offset: aheadOffset, weight: turned }], pose.tangent).add(pose.position);
      const turningLook = beside.look.clone().lerp(ahead.look, turned);
      return { camera: turningCamera, look: keepShipInView(THREE, turningCamera, turningLook, pose.position, 0.3) };
    }
    const toPlace = places[Math.min(places.length - 1, leg.index + 1)];
    const span = toPlace.distance - fromPlace.distance;
    let restWeight = 0;
    let nextWeight = 0;
    if (span > 0) {
      const windowFraction = Math.min(0.6, ARRIVE_WINDOW / span);
      restWeight = 1 - smoothStep(windowFraction, Math.min(0.95, windowFraction + 0.2), leg.fraction);
      nextWeight = smoothStep(0.7, 1.0, leg.fraction);
    } else {
      restWeight = 1;
    }
    const total = restWeight + nextWeight;
    if (total > 1) {
      restWeight = restWeight / total;
      nextWeight = nextWeight / total;
    }
    // The framings are mixed as offsets from the ship, by direction and
    // length separately: averaging two camera points on different sides of
    // the ship would put the camera right on top of it.
    const cruise = cruiseFraming(THREE, pose, toPlace);
    const mixed = [{ framing: cruise, weight: 1 - restWeight - nextWeight }];
    if (restWeight > 0) {
      mixed.push({ framing: restFraming(THREE, fromPlace, pose, fov, viewHeight), weight: restWeight });
    }
    if (nextWeight > 0) {
      mixed.push({ framing: restFraming(THREE, toPlace, pose, fov, viewHeight), weight: nextWeight });
    }
    const lookAt = new THREE.Vector3();
    const offsets = [];
    for (const entry of mixed) {
      lookAt.addScaledVector(entry.framing.look, entry.weight);
      offsets.push({ offset: entry.framing.camera.clone().sub(pose.position), weight: entry.weight });
    }
    const cameraPoint = mixOffsets(THREE, offsets, pose.tangent).add(pose.position);
    return { camera: cameraPoint, look: keepShipInView(THREE, cameraPoint, lookAt, pose.position, 0.3) };
  }

  // The colour grade at `distance`, blended across each leg (from 30% to
  // 90% of the way) so the light changes as the new world comes into view.
  function gradeAt(distance) {
    const leg = legOf(distance, places);
    if (leg.beyond > 0) {
      return blendGrades(THREE, places[places.length - 1].grade, beyondGrade, smoothStep(0, 300, leg.beyond));
    }
    const fromGrade = places[leg.index].grade;
    if (leg.fraction === 0 || leg.index >= places.length - 1) {
      return fromGrade;
    }
    return blendGrades(THREE, fromGrade, places[leg.index + 1].grade, smoothStep(0.3, 0.9, leg.fraction));
  }

  return {
    curve,
    nodes,
    places,
    bodyByKey,
    poseAt,
    framingAt,
    gradeAt,
    // The curve's points from `fromDistance` to `toDistance`, `count` of
    // them (past Kepler they run on along the final direction).
    pointsBetween(fromDistance, toDistance, count) {
      const points = [];
      for (let index = 0; index <= count; index += 1) {
        const distance = lerp(fromDistance, toDistance, index / count);
        points.push(poseAt(distance).position);
      }
      return points;
    },
  };
}

// The Dreadnaught stop's point: in Saturn's ring plane frame, 3.4 Saturn radii out
// (past the rings' outer edge) on the side facing Europa, 8 units above
// the ring's lit face, high enough to look down into the hole in the rings. The Dreadnaught lies between this point and Saturn.
function dreadnaughtPoint(THREE, saturn, europa) {
  const ringNormal = saturnRingNormal(THREE);
  const toward = new THREE.Vector3().subVectors(europa.centre, saturn.centre).normalize();
  toward.addScaledVector(ringNormal, -toward.dot(ringNormal)).normalize();
  // The lit face is the side the Sun is on.
  const sunSide = Math.sign(new THREE.Vector3().fromArray(SUN_CENTRE).sub(saturn.centre).dot(ringNormal));
  return saturn.centre.clone().addScaledVector(toward, saturn.radius * 3.4).addScaledVector(ringNormal, 8 * sunSide);
}

// The normal of Saturn's ring plane in the world (see SATURN_TILT_DEGREES).
function saturnRingNormal(THREE) {
  const tilt = THREE.MathUtils.degToRad(SATURN_TILT_DEGREES);
  return new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt));
}

// The rest framing for a ship at `pose` beside `place`.
//   body: the camera stands back from the ship, up and to its left, far
//         enough that the body fills about 60% of the view's height (75% on
//         a short view), and looks 70% of the way from the ship to the
//         body's centre, so the ship sits in the lower right.
//   sun / field / open / rings / giant: see ROUTE_LAYOUT.
function restFraming(THREE, place, pose, fov, viewHeight) {
  if (place.framing === "body") {
    return bodyFraming(THREE, place.body, pose, fov, viewHeight, 0.7);
  }
  if (place.framing === "giant") {
    return bodyFraming(THREE, place.lookBody, pose, fov, viewHeight, 0.7);
  }
  if (place.framing === "sun") {
    return sunFraming(THREE, place.body, pose);
  }
  if (place.framing === "rings") {
    return ringFraming(THREE, place.body, pose);
  }
  // field and open: trail the ship, looking at the place's look body (or
  // along the path).
  return trailFraming(THREE, pose, place.lookBody, 6.8, 1.9, 1.6);
}

// The body framing (see restFraming). `lookShare` is how far toward the
// body's centre the camera looks.
function bodyFraming(THREE, body, pose, fov, viewHeight, lookShare) {
  const shipPosition = pose.position;
  const toBody = body.centre.clone().sub(shipPosition);
  const bodyDistance = toBody.length();
  const forward = toBody.clone().normalize();
  const worldUp = upVectorFor(THREE, forward);
  const right = forward.clone().cross(worldUp).normalize();
  const up = right.clone().cross(forward).normalize();
  let fillShare = 0.6;
  if (viewHeight > 0 && viewHeight < 220) {
    fillShare = 0.75;
  }
  const halfAngle = (fov * Math.PI) / 180 * 0.5 * fillShare;
  const wantedDistance = body.radius / Math.sin(halfAngle);
  let back = wantedDistance - bodyDistance;
  // Between 6.2 and 9 units back, the 1.6-unit ship is 18-24% of the view.
  back = Math.min(9, Math.max(6.2, back));
  const camera = shipPosition.clone().addScaledVector(forward, -back).addScaledVector(right, -back * 0.42).addScaledVector(up, back * 0.3);
  const look = shipPosition.clone().addScaledVector(toBody, lookShare);
  return { camera, look };
}

// The Sun waypoint: the camera stands on the far side of the ship from the
// Sun and looks past it, so the ship crosses the Sun's disc in silhouette
// (the short sun-dive's one big shot). The look leans 30% toward the ship
// so it sits off-centre, low in the view.
function sunFraming(THREE, sun, pose) {
  const shipPosition = pose.position;
  const toSun = sun.centre.clone().sub(shipPosition).normalize();
  const worldUp = upVectorFor(THREE, toSun);
  const side = new THREE.Vector3().crossVectors(toSun, worldUp).normalize();
  const camera = shipPosition.clone().addScaledVector(toSun, -6.5).addScaledVector(worldUp, 1.6).addScaledVector(side, 1.4);
  const look = lookBetween(THREE, camera, sun.centre, shipPosition, 0.3);
  return { camera, look };
}

// The Dreadnaught stop: the ship waits outside the rings' outer edge (3.4 radii
// out). Between it and Saturn the Dreadnaught lies in the hole it has torn in the rings (see
// TEAR in space/dreadnaught-ship.js), 2.08 radii out. The camera hangs behind the ship and
// well above the rings, so that it looks down into the hole, with the dark slab before the lit
// globe in the middle of the view and the ship below it, a little to the right.
function ringFraming(THREE, saturn, pose) {
  const ringNormal = saturnRingNormal(THREE);
  const sunSide = Math.sign(new THREE.Vector3().fromArray(SUN_CENTRE).sub(saturn.centre).dot(ringNormal));
  ringNormal.multiplyScalar(sunSide);
  const outward = pose.position.clone().sub(saturn.centre);
  outward.addScaledVector(ringNormal, -outward.dot(ringNormal)).normalize();
  const right = new THREE.Vector3().crossVectors(ringNormal, outward);
  const camera = pose.position.clone().addScaledVector(outward, 9).addScaledVector(right, -1.9).addScaledVector(ringNormal, 5.2);
  const look = saturn.centre.clone().addScaledVector(outward, saturn.radius * 2.08).addScaledVector(ringNormal, 0.5);
  return { camera, look };
}

// A look point 20 units from `camera`, in a direction `shipShare` of the
// way from `target` toward `ship` (each direction counted from the camera).
function lookBetween(THREE, camera, target, ship, shipShare) {
  const toTarget = target.clone().sub(camera).normalize();
  const toShip = ship.clone().sub(camera).normalize();
  const direction = toTarget.multiplyScalar(1 - shipShare).addScaledVector(toShip, shipShare).normalize();
  return camera.clone().addScaledVector(direction, 20);
}

// A chase-style framing: `behind` units back along the path, `above` up and
// `left` to the left, looking at `lookBody` (or ahead along the path). The
// look is held within the view so the ship never leaves the frame.
function trailFraming(THREE, pose, lookBody, behind, above, left) {
  const worldUp = upVectorFor(THREE, pose.tangent);
  const side = new THREE.Vector3().crossVectors(worldUp, pose.tangent).normalize();
  const camera = pose.position.clone().addScaledVector(pose.tangent, -behind).addScaledVector(worldUp, above).addScaledVector(side, left);
  const ahead = pose.position.clone().addScaledVector(pose.tangent, 16);
  if (lookBody === null || lookBody === undefined) {
    return { camera, look: ahead };
  }
  const toShipAhead = ahead.clone().sub(camera).normalize();
  const toBody = lookBody.centre.clone().sub(camera).normalize();
  const angle = toShipAhead.angleTo(toBody);
  const limit = 0.3;
  let blend = 1;
  if (angle > limit) {
    blend = limit / angle;
  }
  const direction = toShipAhead.clone().lerp(toBody, blend).normalize();
  const look = camera.clone().addScaledVector(direction, 20);
  // Turning toward the body must not push the ship out of the frame.
  return { camera, look: keepShipInView(THREE, camera, look, pose.position, 0.26) };
}

// The cruise framing in open space (SPEC-3D 1.4, pulled out so the
// 1.6-unit ship is about a fifth of the view): 6.5 behind, 1.9 above and
// 1.6 to the left of the ship, looking along the path toward the next
// place's body, which grows as the ship gets nearer.
function cruiseFraming(THREE, pose, nextPlace) {
  let lookBody = nextPlace.body;
  if (nextPlace.lookBody !== null) {
    lookBody = nextPlace.lookBody;
  }
  if (nextPlace.framing === "field" || nextPlace.framing === "open") {
    lookBody = null;
  }
  return trailFraming(THREE, pose, lookBody, 6.5, 1.9, 1.6);
}

// Past Kepler: the camera trails the ship as it heads into the dark, the
// Sun a bright star behind.
function beyondFraming(THREE, pose, beyondDistance) {
  const pull = Math.min(1, beyondDistance / 400);
  return trailFraming(THREE, pose, null, 6.8 + 2.5 * pull, 1.9 + 0.7 * pull, 1.6);
}

// Returns `look`, turned toward the ship just enough that the ship lies
// within `limit` radians of the middle of the view from `camera` (so no
// framing or blend of framings ever loses the ship off the edge).
function keepShipInView(THREE, camera, look, shipPosition, limit) {
  const direction = look.clone().sub(camera);
  const lookDistance = direction.length();
  if (lookDistance === 0) {
    return look;
  }
  direction.divideScalar(lookDistance);
  const toShip = shipPosition.clone().sub(camera).normalize();
  const shipAngle = direction.angleTo(toShip);
  if (shipAngle <= limit) {
    return look;
  }
  direction.lerp(toShip, (shipAngle - limit) / shipAngle).normalize();
  return camera.clone().addScaledVector(direction, lookDistance);
}

// Mixes camera offsets from the ship ({ offset, weight } entries, weights
// adding up to 1): the direction is the weighted mean of the unit
// directions and the length the weighted mean of the lengths, so a blend of
// two framings never swings the camera through the ship. Should the
// directions nearly cancel out, the camera passes over the top, behind
// `tangent`, instead.
function mixOffsets(THREE, entries, tangent) {
  const direction = new THREE.Vector3();
  let length = 0;
  for (const entry of entries) {
    const entryLength = entry.offset.length();
    if (entryLength > 0) {
      direction.addScaledVector(entry.offset, entry.weight / entryLength);
    }
    length = length + entryLength * entry.weight;
  }
  if (direction.length() < 0.3) {
    const worldUp = upVectorFor(THREE, tangent);
    direction.addScaledVector(worldUp, 0.5).addScaledVector(tangent, -0.3);
  }
  return direction.normalize().multiplyScalar(length);
}

// World up, unless `direction` points nearly straight up or down, where a
// sideways up is used instead (so cross products never vanish).
function upVectorFor(THREE, direction) {
  if (Math.abs(direction.y) > 0.97) {
    return new THREE.Vector3(1, 0, 0);
  }
  return new THREE.Vector3(0, 1, 0);
}

// Turns a place's grade settings into colours ready to use.
function makeGrade(THREE, gradeSettings) {
  let hazeSpread = 0;
  if (gradeSettings.hazeSpread !== undefined) {
    hazeSpread = gradeSettings.hazeSpread;
  }
  return {
    sun: gradeSettings.sun,
    sunColour: new THREE.Color(gradeSettings.sunColour),
    exposure: gradeSettings.exposure,
    bounce: new THREE.Color(gradeSettings.bounce),
    bounceStrength: gradeSettings.bounceStrength,
    rim: new THREE.Color(gradeSettings.rim),
    rimStrength: gradeSettings.rimStrength,
    hazeFirst: new THREE.Color(gradeSettings.haze[0]),
    hazeSecond: new THREE.Color(gradeSettings.haze[1]),
    hazeStrength: gradeSettings.hazeStrength,
    hazeSpread,
    stars: gradeSettings.stars,
  };
}

// Mixes two grades; `blend` 0 is all `first`, 1 is all `second`.
function blendGrades(THREE, first, second, blend) {
  return {
    sun: lerp(first.sun, second.sun, blend),
    sunColour: first.sunColour.clone().lerp(second.sunColour, blend),
    exposure: lerp(first.exposure, second.exposure, blend),
    bounce: first.bounce.clone().lerp(second.bounce, blend),
    bounceStrength: lerp(first.bounceStrength, second.bounceStrength, blend),
    rim: first.rim.clone().lerp(second.rim, blend),
    rimStrength: lerp(first.rimStrength, second.rimStrength, blend),
    hazeFirst: first.hazeFirst.clone().lerp(second.hazeFirst, blend),
    hazeSecond: first.hazeSecond.clone().lerp(second.hazeSecond, blend),
    hazeStrength: lerp(first.hazeStrength, second.hazeStrength, blend),
    hazeSpread: lerp(first.hazeSpread, second.hazeSpread, blend),
    stars: lerp(first.stars, second.stars, blend),
  };
}

/* The bodies: each built once, and in the scene only near the ship. */

// Keeps the planets, moons and fields from destinillion-bodies.js. Two things are
// kept apart:
//   built     every body made so far, placed at its world centre and scaled to its
//             world radius. One is made at a time, never twice, and it stays until the
//             view closes, so nothing has to be loaded during a flight
//   entries   those in the scene now: the ones whose places lie within [distance -
//             RESIDENT_BEHIND, distance + RESIDENT_AHEAD], plus their backdrops, plus the
//             Sun (SPEC-3D 8)
// Bodies far from the camera are hidden (draw distance). `tools`: the view's profile,
// level, renderer, mapLoader and ledger, startsReduced, and
//   compile(object, camera, scene)  builds shaders ahead of time
//   warm(entry)      draws a new body once, out of sight
//   finishPrograms(root)  makes the shaders that compile() has built ready for use
//   untilResting()   resolves when heavy work costs nobody a frame
//   untilRestingOrHolding()  the same, or while the finish shot waits for the stand-ins
//   onReady()        called when a body that was waited for has joined the scene
function createBodyKeeper(THREE, scene, route, settings, tools) {
  const { profile, level, renderer, mapLoader, ledger, compile } = tools;
  const knownIds = new Set(BODY_IDS);
  const entries = {};
  const built = {};
  // The bodies asked for but not built yet: key to { worldBody, promise, finish }, and
  // the order they are built in.
  const jobs = new Map();
  let queue = [];
  let isBuilding = false;
  // The body that is being built, or null.
  let buildingKey = null;
  // The keys of the bodies that should be in the scene as soon as they are built.
  let wantedNow = new Set();
  let isDisposed = false;
  let isOverview = false;
  let isReducedMotion = tools.startsReduced;
  const reefDistance = route.nodes.find((node) => {
    return node.id === "reef";
  }).distance;

  // The id the bodies module knows a world body by, or null.
  function bodyIdOf(worldBody) {
    for (const id of worldBody.ids) {
      if (knownIds.has(id)) {
        return id;
      }
    }
    return null;
  }

  // The world body for an id the bodies module uses (as backdropFor
  // returns), or null.
  function worldBodyForId(id) {
    for (const worldBody of WORLD_BODIES) {
      if (worldBody.key === id || worldBody.ids.indexOf(id) >= 0) {
        return worldBody;
      }
    }
    return null;
  }

  // The world body keys that should be in the scene for a ship at `distance`,
  // looking `ahead` along the route (RESIDENT_AHEAD unless given).
  function wantedKeys(distance, ahead) {
    const wanted = new Set();
    for (const worldBody of WORLD_BODIES) {
      if (worldBody.isAlwaysResident) {
        wanted.add(worldBody.key);
      }
    }
    if (settings.isOverviewOnly) {
      return wanted;
    }
    let lookAhead = RESIDENT_AHEAD;
    if (Number.isFinite(ahead)) {
      lookAhead = ahead;
    }
    const low = distance - RESIDENT_BEHIND;
    const high = distance + lookAhead;
    for (const node of route.nodes) {
      let isNear = node.distance >= low && node.distance <= high;
      if (node.id === "kepler" && distance >= node.distance) {
        isNear = true;
      }
      if (!isNear) {
        continue;
      }
      if (node.body !== null) {
        wanted.add(node.body.key);
      }
      if (node.lookBody !== null) {
        wanted.add(node.lookBody.key);
      }
      const extras = EXTRA_BACKDROPS[node.id];
      if (extras !== undefined) {
        for (const key of extras) {
          wanted.add(key);
        }
      }
      let backdropId = null;
      try {
        backdropId = backdropFor(node.id);
      } catch (error) {
        backdropId = null;
      }
      if (typeof backdropId === "string") {
        const backdrop = worldBodyForId(backdropId);
        if (backdrop !== null) {
          wanted.add(backdrop.key);
        }
      }
    }
    return wanted;
  }

  // Compiling needs a camera; any will do.
  const warmUpCamera = new THREE.PerspectiveCamera();

  // Whether nothing can be built any more: the view is closed or its graphics are lost.
  function isOver() {
    return isDisposed || renderer.getContext().isContextLost();
  }

  // Builds one body, places it and draws it once out of sight. Resolves when it is ready
  // to join the scene, or failed: the game never depends on a body.
  async function build(worldBody) {
    const id = bodyIdOf(worldBody);
    const entry = { worldBody, id, holder: null, body: null, isReady: false, baseScale: 1, extentScale: 1, fade: { value: 1 }, solids: [], arrivedAt: 0 };
    built[worldBody.key] = entry;
    try {
      const body = await createBody(THREE, id, { level, mapLoader, reducedMotion: isReducedMotion });
      entry.body = body;
      if (isDisposed) {
        disposeBody(body);
        return;
      }
      const holder = new THREE.Group();
      holder.name = `body-${worldBody.key}`;
      holder.position.fromArray(worldBody.centre);
      let bodyRadius = Number(body.radius);
      if (!Number.isFinite(bodyRadius) || bodyRadius <= 0) {
        bodyRadius = 1;
      }
      entry.baseScale = worldBody.radius / bodyRadius;
      if (Number.isFinite(Number(body.extent)) && Number(body.extent) > bodyRadius) {
        entry.extentScale = Number(body.extent) / bodyRadius;
      }
      holder.scale.setScalar(entry.baseScale);
      holder.add(body.group);
      entry.holder = holder;
      entry.solids = addFade(THREE, holder, entry.fade);
      faceTheRoute(THREE, holder, body, worldBody, route);
      holder.updateMatrixWorld(true);
      pointTheLights(THREE, body, holder, worldBody);
      if (worldBody.isField) {
        clearPathThroughField(THREE, holder, route, worldBody.radius);
      }
      // Shapes count twice until Three.js's own copies are dropped (dropUploadedShapes).
      const bytes = shapeBytes(holder);
      ledger.set("geometry", worldBody.key, bytes * 2);
      dropUploadedShapes(holder);
      await tools.untilResting();
      // Its shaders are built off the frame (in parallel where the browser can).
      try {
        await compile(holder, warmUpCamera, scene);
      } catch (error) {
        if (isOver()) {
          return;
        }
        console.warn(`[journey] shader warm-up for "${worldBody.key}" failed`, error);
      }
      await tools.finishPrograms(holder);
      await tools.warm(entry);
      if (isOver()) {
        return;
      }
      ledger.set("geometry", worldBody.key, bytes + shapeBytes(holder));
      // The setting may have changed meanwhile.
      callBody(body, "setReducedMotion", isReducedMotion);
      entry.isReady = true;
    } catch (error) {
      if (!isOver()) {
        console.warn(`[journey] body "${worldBody.key}" could not be built`, error);
      }
    }
  }

  // Builds the bodies in the queue, one at a time.
  async function runQueue() {
    if (isBuilding) {
      return;
    }
    isBuilding = true;
    while (queue.length > 0 && !isDisposed) {
      try {
        await tools.untilResting();
      } catch (error) {
        // Only the end of the view breaks the wait for a rest.
        break;
      }
      // Chosen after the wait: a nearer one may have been asked for meanwhile.
      const key = queue.shift();
      const job = jobs.get(key);
      buildingKey = key;
      await build(job.worldBody);
      buildingKey = null;
      jobs.delete(key);
      dropFinishedTables();
      if (!isDisposed && built[key].isReady && wantedNow.has(key)) {
        enterScene(built[key]);
        tools.onReady();
      }
      job.finish();
    }
    isBuilding = false;
  }

  // Asks for a body to be built. Returns a Promise that resolves when it is (or when
  // it failed). `isNext` puts it before the others that are waiting.
  function askFor(worldBody, isNext) {
    const key = worldBody.key;
    let job = jobs.get(key);
    if (job === undefined) {
      if (built[key] !== undefined) {
        return Promise.resolve();
      }
      job = { worldBody, promise: null, finish: null };
      job.promise = new Promise((resolve) => {
        job.finish = resolve;
      });
      jobs.set(key, job);
      queue.push(key);
    }
    if (isNext && queue.indexOf(key) > 0) {
      queue = queue.filter((waiting) => {
        return waiting !== key;
      });
      queue.unshift(key);
    }
    runQueue();
    return job.promise;
  }

  // Asks for all bodies in `keys` that are not built yet, before any others, nearest to
  // `distance` first. Resolves when they are there.
  function askForAll(keys, distance) {
    const missing = nearestFirst(distance).filter((worldBody) => {
      return keys.has(worldBody.key) && (built[worldBody.key] === undefined || jobs.has(worldBody.key));
    });
    const waits = missing.reverse().map((worldBody) => {
      return askFor(worldBody, true);
    });
    return Promise.all(waits).then(() => {
      return undefined;
    });
  }

  // The world bodies in the order a ship at `distance` comes to them, the nearest first.
  function nearestFirst(distance) {
    // How far along the route a body's nearest place is.
    function away(worldBody) {
      let nearest = Infinity;
      for (const node of route.nodes) {
        const extras = EXTRA_BACKDROPS[node.id];
        const isBackdrop = extras !== undefined && extras.indexOf(worldBody.key) >= 0;
        if (isBackdrop || (node.body !== null && node.body.key === worldBody.key)) {
          nearest = Math.min(nearest, Math.abs(node.distance - distance));
        }
      }
      return nearest;
    }
    return WORLD_BODIES.slice().sort((first, second) => {
      return away(first) - away(second);
    });
  }

  // The map files a world body loads.
  function filesOf(worldBody) {
    return mapFilesOf(bodyIdOf(worldBody), level);
  }

  // Drops the shapes of rocks that no body still to be built needs.
  function dropFinishedTables() {
    const needed = new Set();
    for (const worldBody of WORLD_BODIES) {
      if (built[worldBody.key] === undefined) {
        for (const fileName of filesOf(worldBody)) {
          needed.add(fileName);
        }
      }
    }
    mapLoader.dropTables(needed);
  }

  // The bodies on their way out: no longer in `entries`, still drawn until
  // they have faded.
  let leaving = [];

  // Puts a built body into the scene, where it fades in. One that was just fading out
  // goes on from as much as still shows of it.
  function enterScene(entry) {
    const key = entry.worldBody.key;
    if (entries[key] === entry) {
      return;
    }
    let shown = 0;
    if (leaving.indexOf(entry) >= 0) {
      shown = entry.fade.value;
      leaving = leaving.filter((other) => {
        return other !== entry;
      });
    }
    entry.arrivedAt = performance.now() - shown * ARRIVAL_MILLISECONDS;
    entries[key] = entry;
    scene.add(entry.holder);
    entry.holder.updateMatrixWorld(true);
  }

  // Takes a body out of the scene, fading it out first if it can be seen.
  function letGo(entry) {
    delete entries[entry.worldBody.key];
    if (isReducedMotion || !entry.holder.visible || entry.fade.value <= 0) {
      scene.remove(entry.holder);
      return;
    }
    entry.leftAt = performance.now();
    entry.shownWhenLeft = entry.fade.value;
    leaving.push(entry);
  }

  // Moves on the fades of the bodies on their way out and takes those that are
  // done out of the scene. With `isMoving` false nothing is drawn often enough to fade.
  function updateLeaving(isMoving) {
    if (leaving.length === 0) {
      return;
    }
    const now = performance.now();
    const staying = [];
    for (const entry of leaving) {
      const share = (now - entry.leftAt) / ARRIVAL_MILLISECONDS;
      if (!isMoving || share >= 1) {
        scene.remove(entry.holder);
      } else {
        setFade(entry, entry.shownWhenLeft * (1 - share));
        staying.push(entry);
      }
    }
    leaving = staying;
  }

  // Every body that is built and ready, in the scene or not.
  function readyBodies() {
    return Object.values(built).filter((entry) => {
      return entry.isReady;
    });
  }

  // Calls the body's own dispose, which frees its geometry and materials. The maps
  // belong to the map loader.
  function disposeBody(body) {
    try {
      body.dispose();
    } catch (error) {
      console.warn("[journey] a body's dispose failed", error);
    }
  }

  /* The stand-in planets of the finish shot (see STAND_INS). */

  const standIns = {
    group: new THREE.Group(),
    meshes: [],
    geometry: null,
    isDone: false,
    tried: new Set(),
    isQuiet: null,
    isHurried: false,
    handle: 0,
    isIdleHandle: false,
    waiters: [],
  };
  standIns.group.name = "stand-ins";

  // Marks the stand-ins as finished (all built, or given up) and wakes
  // everything waiting for them.
  function finishStandIns() {
    standIns.isDone = true;
    for (const canvas of smallPictures.values()) {
      freeCanvas(canvas);
    }
    smallPictures.clear();
    const waiters = standIns.waiters;
    standIns.waiters = [];
    for (const wake of waiters) {
      wake();
    }
  }

  // The small pictures of the maps the stand-ins use, by file name: canvases of the
  // stand-ins' size, the right way up.
  const smallPictures = new Map();

  // The files of the stand-ins: the colour map of each planet that has one, and the two
  // strips of Saturn's rings.
  const ringFiles = [sizedMap("saturn-rings-lit", level), sizedMap("saturn-rings-opacity", level)];
  const standInFiles = new Set(ringFiles);
  for (const look of Object.values(STAND_INS)) {
    if (look.map !== "") {
      standInFiles.add(sizedMap(`${look.map}-colour`, level));
    }
  }

  // Keeps a small copy of a map for the stand-ins while its picture is open, upside
  // down. That saves opening the large file a second time.
  function keepSmallPicture(fileName, picture) {
    if (!standInFiles.has(fileName) || standIns.isDone) {
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = STAND_IN_MAP_WIDTH;
    canvas.height = STAND_IN_MAP_HEIGHT;
    const canvasContext = canvas.getContext("2d");
    canvasContext.imageSmoothingQuality = "medium";
    canvasContext.translate(0, STAND_IN_MAP_HEIGHT);
    canvasContext.scale(1, -1);
    canvasContext.drawImage(picture, 0, 0, STAND_IN_MAP_WIDTH, STAND_IN_MAP_HEIGHT);
    smallPictures.set(fileName, canvas);
  }

  // The small copy of a map, from the file itself where the planet has not been built.
  // Resolves with the canvas, or with null when the file cannot be had (the sphere keeps
  // its colour). Whoever takes it frees it.
  async function takeSmallPicture(fileName) {
    if (!smallPictures.has(fileName)) {
      await mapLoader.readSmall(fileName, STAND_IN_MAP_WIDTH, STAND_IN_MAP_HEIGHT, (picture) => {
        keepSmallPicture(fileName, picture);
      });
    }
    const canvas = smallPictures.get(fileName);
    if (canvas === undefined) {
      return null;
    }
    smallPictures.delete(fileName);
    return canvas;
  }

  // Hands a texture drawn on a canvas to the graphics card and frees the canvas.
  function uploadCanvas(texture, name) {
    renderer.initTexture(texture);
    ledger.set("textures", name, textureBytes(texture.image.width, texture.image.height, 4));
    freeCanvas(texture.image);
  }

  // Frees a canvas now rather than when the browser gets round to it.
  function freeCanvas(canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }

  // Draws Saturn's rings from above on a small canvas, from the same strips of
  // brightness and thickness the real ones use (space/saturn.js). Resolves with
  // the texture, or with null when a strip does not load.
  async function drawRingTexture() {
    const strips = [];
    for (const fileName of ringFiles) {
      const strip = await takeSmallPicture(fileName);
      if (strip === null) {
        return null;
      }
      strips.push(strip.getContext("2d").getImageData(0, 0, STAND_IN_MAP_WIDTH, 1).data);
      freeCanvas(strip);
    }
    const size = STAND_IN_MAP_WIDTH * 2;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const canvasContext = canvas.getContext("2d");
    const picture = canvasContext.createImageData(size, size);
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const away = Math.hypot(column + 0.5 - size / 2, row + 0.5 - size / 2) / (size / 2);
        const across = THREE.MathUtils.clamp((away * STAND_IN_RING_OUTER - STAND_IN_RING_INNER) / (STAND_IN_RING_OUTER - STAND_IN_RING_INNER), 0, 1);
        const source = Math.round(across * (STAND_IN_MAP_WIDTH - 1)) * 4;
        const target = (row * size + column) * 4;
        for (let channel = 0; channel < 3; channel += 1) {
          picture.data[target + channel] = strips[0][source + channel];
        }
        picture.data[target + 3] = strips[1][source];
      }
    }
    canvasContext.putImageData(picture, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  // Builds one stand-in sphere (with Saturn's rings where they belong),
  // compiles its shader and uploads its map, and keeps it for the finish
  // shot. It is not in the scene until the finish shot asks (setOverview).
  async function buildStandIn(worldBody, look) {
    if (standIns.geometry === null) {
      standIns.geometry = new THREE.SphereGeometry(1, 24, 16);
    }
    const material = new THREE.MeshStandardMaterial({ color: look.colour, roughness: 1, metalness: 0, emissive: look.colour, emissiveIntensity: STAND_IN_GLOW });
    // The world's Destiny tint, which the real body has in its shader.
    const tint = standInTint(THREE, worldBody.ids[0]);
    let texture = null;
    if (look.map !== "") {
      const canvas = await takeSmallPicture(sizedMap(`${look.map}-colour`, level));
      if (canvas !== null) {
        texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
        material.emissiveMap = texture;
        material.color.set("#ffffff");
        material.emissive.set("#ffffff");
      }
    }
    material.color.multiply(tint);
    material.emissive.multiply(tint);
    let ringTexture = null;
    if (worldBody.hasRings) {
      ringTexture = await drawRingTexture();
    }
    // The player may have left while the pictures loaded.
    if (isDisposed) {
      material.dispose();
      for (const loaded of [texture, ringTexture]) {
        if (loaded !== null) {
          loaded.dispose();
        }
      }
      return;
    }
    const mesh = new THREE.Mesh(standIns.geometry, material);
    mesh.name = `stand-in-${worldBody.key}`;
    mesh.position.fromArray(worldBody.centre);
    mesh.userData.worldBody = worldBody;
    mesh.userData.baseScale = worldBody.radius * look.size;
    mesh.userData.texture = texture;
    mesh.scale.setScalar(mesh.userData.baseScale);
    if (worldBody.hasRings) {
      const ringMaterial = new THREE.MeshStandardMaterial({ color: "#a89c88", roughness: 1, metalness: 0, emissive: "#a89c88", emissiveIntensity: STAND_IN_GLOW, side: THREE.DoubleSide });
      if (ringTexture !== null) {
        ringMaterial.map = ringTexture;
        ringMaterial.emissiveMap = ringTexture;
        ringMaterial.color.set("#ffffff");
        ringMaterial.emissive.set("#ffffff");
        ringMaterial.transparent = true;
        ringMaterial.depthWrite = false;
        mesh.userData.ringTexture = ringTexture;
      }
      ringMaterial.color.multiply(tint);
      ringMaterial.emissive.multiply(tint);
      const ring = new THREE.Mesh(new THREE.RingGeometry(STAND_IN_RING_INNER, STAND_IN_RING_OUTER, 64), ringMaterial);
      ring.rotation.x = -Math.PI / 2 + THREE.MathUtils.degToRad(SATURN_TILT_DEGREES);
      mesh.add(ring);
    }
    standIns.meshes.push(mesh);
    try {
      await tools.untilRestingOrHolding();
      await compile(mesh, warmUpCamera, scene);
    } catch (error) {
      if (!isDisposed) {
        console.warn(`[journey] shader warm-up for the "${worldBody.key}" stand-in failed`, error);
      }
    }
    if (isDisposed) {
      return;
    }
    if (texture !== null) {
      uploadCanvas(texture, mesh.name);
    }
    if (ringTexture !== null) {
      uploadCanvas(ringTexture, mesh.name + " rings");
    }
    // Only now, so that a finish shot that stopped waiting never draws it half made.
    standIns.group.add(mesh);
  }

  // Builds the stand-ins one at a time. Each step waits for the ship to rest
  // (and for idle time) unless the finish shot is already asking for them.
  function runStandInStep() {
    standIns.handle = 0;
    if (isDisposed) {
      return;
    }
    if (!standIns.isHurried && !standIns.isQuiet()) {
      // The ship is flying: look again a little later.
      standIns.isIdleHandle = false;
      standIns.handle = setTimeout(runStandInStep, STAND_IN_STEP_MILLISECONDS);
      return;
    }
    let nextBody = null;
    for (const worldBody of WORLD_BODIES) {
      if (STAND_INS[worldBody.key] !== undefined && !standIns.tried.has(worldBody.key)) {
        nextBody = worldBody;
        break;
      }
    }
    if (nextBody === null) {
      finishStandIns();
      return;
    }
    standIns.tried.add(nextBody.key);
    buildStandIn(nextBody, STAND_INS[nextBody.key]).then(
      () => {
        if (isOverview && !isDisposed) {
          // The overview is up already: this one joins it.
          tools.onReady();
        }
        scheduleStandInStep();
      },
      (error) => {
        console.warn(`[journey] the "${nextBody.key}" stand-in could not be built`, error);
        scheduleStandInStep();
      }
    );
  }

  // Asks for the next step: at once when hurried, else in idle time.
  function scheduleStandInStep() {
    if (isDisposed || standIns.isDone) {
      return;
    }
    if (standIns.handle !== 0) {
      return;
    }
    if (standIns.isHurried) {
      standIns.isIdleHandle = false;
      standIns.handle = setTimeout(runStandInStep, 0);
      return;
    }
    if (typeof requestIdleCallback === "function") {
      standIns.isIdleHandle = true;
      standIns.handle = requestIdleCallback(runStandInStep, { timeout: 3000 });
      return;
    }
    standIns.isIdleHandle = false;
    standIns.handle = setTimeout(runStandInStep, STAND_IN_STEP_MILLISECONDS);
  }

  // Cancels the step that is waiting, if any.
  function cancelStandInStep() {
    if (standIns.handle === 0) {
      return;
    }
    if (standIns.isIdleHandle) {
      cancelIdleCallback(standIns.handle);
    } else {
      clearTimeout(standIns.handle);
    }
    standIns.handle = 0;
  }

  // Shows or hides the stand-ins in the scene. A stand-in is hidden where the
  // real body is.
  function placeStandIns() {
    for (const mesh of standIns.meshes) {
      mesh.visible = entries[mesh.userData.worldBody.key] === undefined;
    }
  }

  // Puts every wanted body that is built into the scene.
  function showWanted() {
    for (const worldBody of WORLD_BODIES) {
      const entry = built[worldBody.key];
      if (wantedNow.has(worldBody.key) && entry !== undefined && entry.isReady) {
        enterScene(entry);
      }
    }
  }

  // The scale that makes a body at least `minimumPixels` tall on screen, or
  // its own scale when it is big enough (or `minimumPixels` is 0).
  function scaleForPixels(position, radius, baseScale, camera, viewHeight, minimumPixels) {
    if (minimumPixels <= 0) {
      return baseScale;
    }
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const away = Math.max(1, camera.position.distanceTo(position));
    const pixelsPerUnit = viewHeight / (2 * away * Math.tan(halfFov));
    const pixels = 2 * radius * pixelsPerUnit;
    if (pixels < minimumPixels) {
      return baseScale * (minimumPixels / pixels);
    }
    return baseScale;
  }

  return {
    keepSmallPicture,
    // Whether the body being built, or else the next one, should be in the scene already.
    isBuildingWanted() {
      if (buildingKey !== null) {
        return wantedNow.has(buildingKey);
      }
      return queue.length > 0 && wantedNow.has(queue[0]);
    },
    // The keys of all bodies in the order to build them: those in `wishes` first, then
    // the nearest to a ship at `distance`.
    buildOrder(wishes, distance) {
      const keys = nearestFirst(distance).map((worldBody) => {
        return worldBody.key;
      });
      const known = wishes.filter((key) => {
        return keys.indexOf(key) >= 0;
      });
      return Array.from(new Set(known.concat(keys)));
    },
    // The map files of the body with this key.
    filesOf(key) {
      return filesOf(worldBodyForId(key));
    },
    // Builds the body with this key, if it is not there yet. Resolves when it is.
    prepare(key) {
      return askFor(worldBodyForId(key), false);
    },
    // Puts the bodies wanted at `distance` (looking `ahead`, optional) into the scene
    // without taking any out: the current place stays drawn until the next
    // request. Those not built yet are built next.
    prefetch(distance, ahead) {
      if (isDisposed) {
        return;
      }
      const wanted = wantedKeys(distance, ahead);
      for (const key of wanted) {
        wantedNow.add(key);
      }
      showWanted();
      askForAll(wanted, distance);
    },
    // Puts the bodies wanted at `distance` into the scene and takes the others out.
    // Resolves when the wanted ones are there (or failed).
    request(distance) {
      if (isDisposed) {
        return Promise.resolve();
      }
      const wanted = wantedKeys(distance);
      if (isOverview) {
        for (const key of Object.keys(entries)) {
          wanted.add(key);
        }
      }
      wantedNow = wanted;
      showWanted();
      for (const entry of Object.values(entries)) {
        if (!wanted.has(entry.worldBody.key)) {
          letGo(entry);
        }
      }
      return askForAll(wanted, distance);
    },
    // Moves the bodies on (spin, drifting clouds), fades in the ones that
    // have just joined, fades the sky layers and haze that belong to one
    // stretch of the route, and hides bodies too far from the camera to
    // matter.
    update(distance, camera, elapsedSeconds, isMoving) {
      updateLeaving(isMoving);
      for (const entry of Object.values(entries)) {
        const reefSight = 1 - smoothStep(REEF_SIGHT[0], REEF_SIGHT[1], Math.abs(distance - reefDistance));
        let presence = presenceAt(entry.worldBody.key, distance);
        let sight = 1;
        if (entry.worldBody.key === "reef") {
          presence = reefSight;
          sight = reefSight;
        }
        if (isOverview) {
          sight = 1;
          presence = 0;
        }
        callBody(entry.body, "setPresence", presence);
        callBody(entry.body, "setSight", sight);
        const away = camera.position.distanceTo(entry.holder.position) - entry.worldBody.radius * entry.extentScale;
        let limit = DRAW_DISTANCE;
        if (entry.worldBody.isGiant) {
          limit = GIANT_DRAW_DISTANCE;
        }
        if (entry.worldBody.key === "sun" || isOverview) {
          limit = Infinity;
        }
        let shown = 1;
        if (isMoving) {
          shown = Math.min(1, (performance.now() - entry.arrivedAt) / ARRIVAL_MILLISECONDS);
        }
        if (WORLDS_BEHIND_REEF.has(entry.worldBody.key) && !isOverview) {
          shown = shown * (1 - smoothStep(0, 0.25, reefSight));
        }
        setFade(entry, shown);
        entry.holder.visible = away < limit && shown > 0 && sight > 0;
        if (isMoving && entry.holder.visible && typeof entry.body.update === "function") {
          entry.body.update(elapsedSeconds);
        }
      }
      if (isOverview) {
        placeStandIns();
      }
    },
    // The finish shot keeps every body in the scene and draws them at any range,
    // and adds a stand-in sphere for each planet that is not there.
    setOverview(flag) {
      isOverview = flag;
      if (flag && standIns.group.parent === null) {
        scene.add(standIns.group);
        placeStandIns();
      } else if (!flag && standIns.group.parent !== null) {
        scene.remove(standIns.group);
      }
    },
    // Starts building the stand-ins, one per idle moment while `isQuiet()`
    // says the ship is resting. `isHurried` builds them without waiting.
    prepareStandIns(isQuiet, isHurried) {
      if (isDisposed || standIns.isDone) {
        return;
      }
      standIns.isQuiet = isQuiet;
      if (isHurried && !standIns.isHurried) {
        standIns.isHurried = true;
        cancelStandInStep();
      }
      scheduleStandInStep();
    },
    // Somebody has begun to play: stand-ins that were being built without waiting go on
    // one per idle moment, while `isQuiet()` says so.
    calmStandIns(isQuiet) {
      standIns.isQuiet = isQuiet;
      standIns.isHurried = false;
    },
    // Whether every stand-in is built (or given up on).
    areStandInsReady() {
      return standIns.isDone;
    },
    // A Promise that resolves when every stand-in is built (or given up on).
    standInsReady() {
      if (standIns.isDone || isDisposed) {
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        standIns.waiters.push(resolve);
      });
    },
    // Freezes (true) or releases every body's own animation.
    setReducedMotion(flag) {
      isReducedMotion = flag;
      for (const entry of readyBodies()) {
        callBody(entry.body, "setReducedMotion", flag);
      }
    },
    // Scales bodies up so each is at least `minimumPixels` tall on screen
    // (the finish shot: far planets stay visible). 0 restores them.
    clampToPixels(camera, viewHeight, minimumPixels) {
      for (const entry of readyBodies()) {
        let scale = entry.baseScale;
        if (!entry.worldBody.isField && entry.worldBody.key !== "edge") {
          scale = scaleForPixels(entry.holder.position, entry.worldBody.radius, entry.baseScale, camera, viewHeight, minimumPixels);
        }
        entry.holder.scale.setScalar(scale);
      }
      for (const mesh of standIns.meshes) {
        const worldBody = mesh.userData.worldBody;
        let scale = mesh.userData.baseScale;
        if (!worldBody.isField) {
          scale = scaleForPixels(mesh.position, worldBody.radius, mesh.userData.baseScale, camera, viewHeight, minimumPixels);
        }
        mesh.scale.setScalar(scale);
      }
    },
    residentKeys() {
      return Object.keys(entries);
    },
    dispose() {
      isDisposed = true;
      cancelStandInStep();
      scene.remove(standIns.group);
      for (const mesh of standIns.meshes) {
        mesh.traverse((object) => {
          if (object !== mesh && object.geometry !== undefined) {
            object.geometry.dispose();
          }
          if (object.material !== undefined) {
            object.material.dispose();
          }
        });
        if (mesh.userData.texture !== null) {
          mesh.userData.texture.dispose();
        }
        if (mesh.userData.ringTexture !== undefined) {
          mesh.userData.ringTexture.dispose();
        }
      }
      standIns.meshes = [];
      if (standIns.geometry !== null) {
        standIns.geometry.dispose();
      }
      finishStandIns();
      updateLeaving(false);
      for (const entry of Object.values(built)) {
        if (entry.holder !== null) {
          scene.remove(entry.holder);
        }
        if (entry.body !== null) {
          disposeBody(entry.body);
        }
      }
      // Whoever still waits for a body waits no longer.
      for (const job of jobs.values()) {
        job.finish();
      }
    },
  };
}

// Lets a whole body fade: hooks `fade` (a shader input, 0 to 1) onto the end
// of every shader below `root`. Returns the materials of its solid things, which
// setFade makes see-through while they fade, so that they never stand as black
// shapes before another world.
function addFade(THREE, root, fade) {
  const seen = new Set();
  root.traverse((object) => {
    forEachMaterial(object, (material) => {
      const ending = "#include <colorspace_fragment>";
      if (seen.has(material) || material.isShaderMaterial !== true || material.fragmentShader.indexOf(ending) < 0) {
        return;
      }
      seen.add(material);
      material.uniforms.arrival = fade;
      let line = "gl_FragColor.a *= arrival;";
      if (material.premultipliedAlpha || material.blending !== THREE.NormalBlending) {
        line = "gl_FragColor *= arrival;";
      }
      material.fragmentShader = "uniform float arrival;\n" + material.fragmentShader.replace(ending, `${ending}\n${line}`);
    });
  });
  return Array.from(seen).filter((material) => {
    return !material.transparent;
  });
}

// Sets how much of a body shows, 0 to 1. `entry` is its entry in the body keeper.
function setFade(entry, amount) {
  entry.fade.value = amount;
  for (const material of entry.solids) {
    material.transparent = amount < 1;
  }
}

// How present a body's sky layers and haze are at `distance`, 0 to 1
// (see PRESENCE_WINDOWS).
function presenceAt(key, distance) {
  const stretch = PRESENCE_WINDOWS[key];
  if (stretch === undefined) {
    return 1;
  }
  const fadeIn = smoothStep(stretch[0] - 250, stretch[0], distance);
  let fadeOut = 1;
  if (Number.isFinite(stretch[1])) {
    fadeOut = 1 - smoothStep(stretch[1], stretch[1] + 250, distance);
  }
  return fadeIn * fadeOut;
}

// Calls an optional method of a body (the bodies module may not offer every
// one), never letting it stop the scene.
function callBody(body, methodName, value) {
  if (typeof body[methodName] !== "function") {
    return;
  }
  try {
    body[methodName](value);
  } catch (error) {
    console.warn(`[journey] body ${methodName} failed`, error);
  }
}

// Turns a body so its front (its local +z, the side the bodies module
// designs to face the camera) faces where the ship rests beside it, or, for
// a backdrop, the stops it stands behind. Saturn is also turned so its rings
// lie in the plane the route was planned for (saturnRingNormal), whatever
// tilt it was drawn with.
function faceTheRoute(THREE, holder, body, worldBody, route) {
  const centre = new THREE.Vector3().fromArray(worldBody.centre);
  const toward = new THREE.Vector3();
  let count = 0;
  for (const node of route.nodes) {
    let isUsed = node.body !== null && node.body.key === worldBody.key;
    const extras = EXTRA_BACKDROPS[node.id];
    if (extras !== undefined && extras.indexOf(worldBody.key) >= 0) {
      isUsed = true;
    }
    if (isUsed) {
      toward.add(new THREE.Vector3().subVectors(node.point, centre).normalize());
      count = count + 1;
    }
  }
  if (count === 0 || toward.lengthSq() < 0.0001) {
    return;
  }
  toward.normalize();
  if (!worldBody.hasRings || body.tilt === undefined || body.tilt === null) {
    holder.rotation.y = Math.atan2(toward.x, toward.z);
    return;
  }
  // The ring plane's normal as the body drew it (its tilt group's up).
  body.group.updateMatrixWorld(true);
  const drawnNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(body.tilt.getWorldQuaternion(new THREE.Quaternion())).normalize();
  const wantedNormal = saturnRingNormal(THREE);
  const level = new THREE.Quaternion().setFromUnitVectors(drawnNormal, wantedNormal);
  // Then spin about the ring normal so the front faces `toward` as nearly
  // as the ring plane allows.
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(level);
  front.addScaledVector(wantedNormal, -front.dot(wantedNormal)).normalize();
  const wantedFront = toward.clone().addScaledVector(wantedNormal, -toward.dot(wantedNormal)).normalize();
  let angle = front.angleTo(wantedFront);
  if (new THREE.Vector3().crossVectors(front, wantedFront).dot(wantedNormal) < 0) {
    angle = -angle;
  }
  const spin = new THREE.Quaternion().setFromAxisAngle(wantedNormal, angle);
  holder.quaternion.copy(spin.multiply(level));
}

// Points a body's light at the real Sun (a world direction from its
// centre) and its faint bounce light at the bright neighbour that gives it
// (FILL_SOURCES), if it has one.
function pointTheLights(THREE, body, holder, worldBody) {
  const centre = new THREE.Vector3().fromArray(worldBody.centre);
  const toSun = new THREE.Vector3().fromArray(SUN_CENTRE).sub(centre).normalize();
  callBody(body, "setSunDirection", toSun);
  const sourceKey = FILL_SOURCES[worldBody.key];
  if (sourceKey === undefined) {
    return;
  }
  const source = WORLD_BODIES.find((entry) => {
    return entry.key === sourceKey;
  });
  const toSource = new THREE.Vector3().fromArray(source.centre).sub(centre).normalize();
  callBody(body, "setFillDirection", toSource);
}

// Clears a 3.5-unit corridor along the path through a rock field (the Reef,
// the Kuiper belt), so no rock ever cuts through the ship (SPEC-3D P4).
// Rocks in the way are shrunk to nothing.
function clearPathThroughField(THREE, holder, route, fieldRadius) {
  const corridor = 3.5;
  const fieldCentre = holder.position.clone();
  const reach = fieldRadius * 2.5 + 12;
  const samples = [];
  const count = 1600;
  for (let index = 0; index <= count; index += 1) {
    const point = route.curve.getPoint(index / count);
    if (point.distanceTo(fieldCentre) < reach) {
      samples.push(point);
    }
  }
  if (samples.length === 0) {
    return;
  }
  const instanceMatrix = new THREE.Matrix4();
  const worldMatrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const empty = new THREE.Matrix4().makeScale(0, 0, 0);
  holder.updateMatrixWorld(true);

  // The closest the path comes to `point`.
  function pathDistance(point) {
    let closest = Infinity;
    for (const sample of samples) {
      const away = sample.distanceTo(point);
      if (away < closest) {
        closest = away;
      }
    }
    return closest;
  }

  holder.traverse((object) => {
    if (object.isInstancedMesh === true) {
      if (object.geometry.boundingSphere === null) {
        object.geometry.computeBoundingSphere();
      }
      const shapeRadius = object.geometry.boundingSphere.radius;
      let changed = false;
      for (let index = 0; index < object.count; index += 1) {
        object.getMatrixAt(index, instanceMatrix);
        worldMatrix.multiplyMatrices(object.matrixWorld, instanceMatrix);
        worldMatrix.decompose(position, rotation, scale);
        const rockRadius = shapeRadius * Math.max(scale.x, scale.y, scale.z);
        if (pathDistance(position) < corridor + rockRadius) {
          object.setMatrixAt(index, empty);
          changed = true;
        }
      }
      if (changed) {
        object.instanceMatrix.needsUpdate = true;
        if (typeof object.computeBoundingSphere === "function") {
          object.computeBoundingSphere();
        }
      }
    } else if (object.isMesh === true && object !== holder) {
      if (object.geometry.boundingSphere === null) {
        object.geometry.computeBoundingSphere();
      }
      object.getWorldPosition(position);
      object.getWorldScale(scale);
      const rockRadius = object.geometry.boundingSphere.radius * Math.max(scale.x, scale.y, scale.z);
      // Only rocks: big shells (haze, dust bands) are left alone.
      if (rockRadius < 6 && pathDistance(position) < corridor + rockRadius) {
        object.visible = false;
      }
    }
  });
}

/* The contrail: a glowing ribbon that always faces the camera. */

// Builds one contrail ribbon. It keeps the engine's recent positions with
// their times; each frame the ribbon is rebuilt from them: TRAIL_WIDTH at
// the nozzle, tapering to nothing, at most TRAIL_PEAK_ALPHA bright, fading
// out within 1.5 to 6 units of the camera (so a chase view is never filled
// with ribbon) and never longer than TRAIL_LENGTH_LIMIT.
function buildTrail(THREE) {
  const vertexCount = TRAIL_POINT_LIMIT * 2;
  const positions = new Float32Array(vertexCount * 3);
  const fades = new Float32Array(vertexCount);
  const indices = [];
  for (let index = 0; index < TRAIL_POINT_LIMIT - 1; index += 1) {
    const first = index * 2;
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  const fadeAttribute = new THREE.BufferAttribute(fades, 1);
  fadeAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("fade", fadeAttribute);
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { trailColor: { value: new THREE.Color() }, peak: { value: TRAIL_PEAK_ALPHA } },
    vertexShader: `
      attribute float fade;
      varying float strength;
      void main() {
        strength = fade;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 trailColor;
      uniform float peak;
      varying float strength;
      void main() {
        gl_FragColor = vec4(trailColor * strength * peak, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  const points = [];
  const along = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const across = new THREE.Vector3();

  return {
    mesh,
    // Adds the engine's position at `nowSeconds`, unless it has hardly moved.
    addPoint(position, nowSeconds) {
      const newest = points[points.length - 1];
      if (newest !== undefined && newest.position.distanceToSquared(position) < 0.0004) {
        newest.time = nowSeconds;
        return;
      }
      points.push({ position: position.clone(), time: nowSeconds });
      if (points.length > TRAIL_POINT_LIMIT) {
        points.shift();
      }
    },
    clear() {
      points.length = 0;
      geometry.setDrawRange(0, 0);
    },
    // Drops old points and rebuilds the ribbon, each pair of edges set
    // across the line of sight so it never shows edge-on.
    update(nowSeconds, cameraPosition, colour, width) {
      while (points.length > 0 && nowSeconds - points[0].time > TRAIL_SECONDS) {
        points.shift();
      }
      material.uniforms.trailColor.value.copy(colour);
      if (points.length < 2) {
        geometry.setDrawRange(0, 0);
        return;
      }
      // Walk back from the engine to where the length limit cuts in.
      let lengthSoFar = 0;
      let firstKept = 0;
      for (let index = points.length - 1; index > 0; index -= 1) {
        lengthSoFar = lengthSoFar + points[index].position.distanceTo(points[index - 1].position);
        if (lengthSoFar > TRAIL_LENGTH_LIMIT) {
          firstKept = index;
          break;
        }
      }
      if (firstKept > 0) {
        points.splice(0, firstKept);
      }
      if (points.length < 2) {
        geometry.setDrawRange(0, 0);
        return;
      }
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index];
        const neighbour = points[index + 1];
        if (neighbour === undefined) {
          along.subVectors(point.position, points[index - 1].position);
        } else {
          along.subVectors(neighbour.position, point.position);
        }
        along.normalize();
        toCamera.subVectors(cameraPosition, point.position).normalize();
        across.crossVectors(along, toCamera).normalize();
        // Toward the nozzle (index near the end) the ribbon is widest.
        const towardNozzle = index / (points.length - 1);
        const age = Math.max(0, 1 - (nowSeconds - point.time) / TRAIL_SECONDS);
        const cameraFade = smoothStep(1.5, 6, point.position.distanceTo(cameraPosition));
        const life = age * towardNozzle * cameraFade;
        const halfWidth = width * 0.5 * towardNozzle;
        positions[index * 6] = point.position.x + across.x * halfWidth;
        positions[index * 6 + 1] = point.position.y + across.y * halfWidth;
        positions[index * 6 + 2] = point.position.z + across.z * halfWidth;
        positions[index * 6 + 3] = point.position.x - across.x * halfWidth;
        positions[index * 6 + 4] = point.position.y - across.y * halfWidth;
        positions[index * 6 + 5] = point.position.z - across.z * halfWidth;
        fades[index * 2] = life;
        fades[index * 2 + 1] = life;
      }
      positionAttribute.needsUpdate = true;
      fadeAttribute.needsUpdate = true;
      geometry.setDrawRange(0, (points.length - 1) * 6);
    },
  };
}

/* Speed: space dust and tier streaks. */

// Short faint lines of space dust around the camera that stream past during
// a flight, so speed reads even in empty space. Legendary and rarer answers
// add 12 streaks in the tier's colour. All fade with speed, and fade out
// near the camera, so nothing pops at the lens.
function buildSpeedField(THREE, dustCount) {
  const streakCount = 12;
  const total = dustCount + streakCount;
  const positions = new Float32Array(total * 2 * 3);
  const colours = new Float32Array(total * 2 * 3);
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  const colourAttribute = new THREE.BufferAttribute(colours, 3);
  colourAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("color", colourAttribute);
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const random = seededRandom(91);
  const particles = [];
  for (let index = 0; index < total; index += 1) {
    particles.push({ offset: new THREE.Vector3(), isStreak: index >= dustCount, isPlaced: false });
  }
  const forward = new THREE.Vector3();
  const head = new THREE.Vector3();
  const tail = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const dustColour = new THREE.Color(0.75, 0.8, 0.9);
  let travelled = 0;

  // Puts a particle somewhere ahead of the camera, off the line of sight.
  function place(particle, isAnywhere) {
    const angle = random() * Math.PI * 2;
    let radius = 1.2 + random() * 6;
    if (particle.isStreak) {
      radius = 1.6 + random() * 4;
    }
    let depth = 40 * random();
    if (!isAnywhere) {
      depth = 25 + random() * 15;
    }
    particle.offset.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.7, depth);
    particle.isPlaced = true;
  }

  return {
    mesh,
    // Moves the particles toward the camera by the ship's speed. `speed`
    // is 0 to 1; `streakColour` is null for tiers without streaks.
    update(camera, tangent, speed, streakColour, deltaSeconds) {
      if (speed <= 0.01) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      forward.copy(tangent).normalize();
      side.crossVectors(forward, camera.up).normalize();
      up.crossVectors(side, forward).normalize();
      const step = speed * 90 * deltaSeconds;
      travelled = travelled + step;
      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        if (!particle.isPlaced) {
          place(particle, true);
        }
        particle.offset.z = particle.offset.z - step;
        if (particle.offset.z < -3) {
          place(particle, false);
        }
        head.copy(camera.position).addScaledVector(side, particle.offset.x).addScaledVector(up, particle.offset.y).addScaledVector(forward, particle.offset.z);
        let length = 0.4 + 2.2 * speed;
        if (particle.isStreak) {
          length = 1.5 + 4 * speed;
        }
        tail.copy(head).addScaledVector(forward, -length);
        // Fade near the camera and far away.
        const nearFade = smoothStep(0, 6, particle.offset.z);
        const farFade = 1 - smoothStep(28, 40, particle.offset.z);
        let brightness = speed * nearFade * farFade;
        let colour = dustColour;
        if (particle.isStreak) {
          if (streakColour === null) {
            brightness = 0;
          } else {
            colour = streakColour;
            brightness = brightness * 0.8;
          }
        } else {
          brightness = brightness * 0.35;
        }
        const base = index * 6;
        positions[base] = head.x;
        positions[base + 1] = head.y;
        positions[base + 2] = head.z;
        positions[base + 3] = tail.x;
        positions[base + 4] = tail.y;
        positions[base + 5] = tail.z;
        colours[base] = colour.r * brightness;
        colours[base + 1] = colour.g * brightness;
        colours[base + 2] = colour.b * brightness;
        colours[base + 3] = 0;
        colours[base + 4] = 0;
        colours[base + 5] = 0;
      }
      positionAttribute.needsUpdate = true;
      colourAttribute.needsUpdate = true;
    },
  };
}

// Exotic and One in a Destinillion: small gold sparks shed from the
// nozzles, each living 0.8 s. At most 60 at once.
function buildSparkles(THREE) {
  const limit = 60;
  const positions = new Float32Array(limit * 3);
  const sizes = new Float32Array(limit);
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  const sizeAttribute = new THREE.BufferAttribute(sizes, 1);
  sizeAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("size", sizeAttribute);
  const material = new THREE.ShaderMaterial({
    uniforms: { sparkColour: { value: new THREE.Color("#ffe39a") } },
    vertexShader: `
      attribute float size;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewPosition;
        gl_PointSize = size * 60.0 / max(1.0, -viewPosition.z);
      }`,
    fragmentShader: `
      uniform vec3 sparkColour;
      void main() {
        float glow = smoothstep(0.5, 0.0, length(gl_PointCoord - vec2(0.5)));
        gl_FragColor = vec4(sparkColour * glow, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const random = seededRandom(17);
  const sparks = [];
  for (let index = 0; index < limit; index += 1) {
    sparks.push({ position: new THREE.Vector3(), velocity: new THREE.Vector3(), born: -10 });
  }
  let nextSpark = 0;
  let lastSpawn = 0;
  let liveCount = 0;

  return {
    points,
    isActive() {
      return liveCount > 0;
    },
    // Sheds new sparks while `isShedding` and ages the old ones.
    update(nowSeconds, leftNozzle, rightNozzle, isShedding, deltaSeconds) {
      if (isShedding && nowSeconds - lastSpawn > 0.035) {
        lastSpawn = nowSeconds;
        for (const nozzle of [leftNozzle, rightNozzle]) {
          const spark = sparks[nextSpark];
          nextSpark = (nextSpark + 1) % limit;
          spark.position.copy(nozzle);
          spark.velocity.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.2);
          spark.born = nowSeconds;
        }
      }
      liveCount = 0;
      for (let index = 0; index < limit; index += 1) {
        const spark = sparks[index];
        const age = (nowSeconds - spark.born) / 0.8;
        if (age >= 1 || age < 0) {
          sizes[index] = 0;
          continue;
        }
        liveCount = liveCount + 1;
        spark.position.addScaledVector(spark.velocity, deltaSeconds);
        positions[index * 3] = spark.position.x;
        positions[index * 3 + 1] = spark.position.y;
        positions[index * 3 + 2] = spark.position.z;
        sizes[index] = 0.5 * (1 - age);
      }
      positionAttribute.needsUpdate = true;
      sizeAttribute.needsUpdate = true;
    },
  };
}

/* The breakthrough ring for One in a Destinillion. */

// One soft prismatic ring that grows from the ship and fades, once, over
// 600 ms, never above 0.6 opacity. It never flashes or repeats (WCAG 2.3.1).
function buildBreakthroughRing(THREE) {
  const material = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 } },
    vertexShader: `
      varying vec2 flat2;
      void main() {
        flat2 = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float opacity;
      varying vec2 flat2;
      vec3 hueColour(float hue) {
        vec3 channel = abs(fract(vec3(hue) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0;
        return clamp(channel, 0.0, 1.0);
      }
      void main() {
        float angle = atan(flat2.y, flat2.x) / 6.28318 + 0.5;
        vec3 colour = mix(vec3(1.0), hueColour(angle), 0.55);
        gl_FragColor = vec4(colour * opacity, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 96), material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  const ring = {
    mesh,
    isActive: false,
    startTime: 0,
    start(nowMilliseconds) {
      ring.isActive = true;
      ring.startTime = nowMilliseconds;
      mesh.visible = true;
    },
    update(nowMilliseconds, centre, camera) {
      if (!ring.isActive) {
        return;
      }
      const progress = (nowMilliseconds - ring.startTime) / 600;
      if (progress >= 1) {
        ring.isActive = false;
        mesh.visible = false;
        return;
      }
      mesh.position.copy(centre);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(0.5 + 4 * easeOutCubic(progress));
      material.uniforms.opacity.value = 0.6 * (1 - progress);
    },
  };
  return ring;
}

/* The finish shot's overlay: the flown route in tier colours. */

// How far the margin around the route is, as a share of the view's half
// width: the route fills about this much of the width, leaving room for the
// route gauge and the cards drawn over the canvas.
const OVERVIEW_WIDTH_MARGIN = 0.78;
// The faint line for the whole route is this opaque once the crane is done.
const FAINT_ROUTE_OPACITY = 0.18;
// How wide the ship's marker and the dot of an open place are, as shares of the view's height.
const SHIP_MARKER_SIZE = 0.05;
const PLACE_DOT_SIZE = 0.022;

// Builds the overlay drawn over the overview at the end of a run: each
// flight's leg as a tube in its tier's colour, a faint line for the rest of
// the route, a small glowing dot at every place with no world of its own to
// see, and a larger one on the ship. Labels and the numbered markers
// are HTML, placed by the play module with projectStops().
// `isLinear` says that the scene is drawn as linear light and turned into screen
// colours afterwards (the glare pass): half-clear things then come out
// much brighter, so they are drawn clearer to look the same.
function buildFinishOverlay(THREE, isLinear) {
  const group = new THREE.Group();
  group.visible = false;
  let overviewPlaces = [];
  const projected = new THREE.Vector3();
  // What the last build() fitted the overview camera to, so refit() can fit
  // it again when the view's shape changes.
  let fitPoints = [];
  // A tiny tube and dot kept only so their shader programs stay compiled
  // from the warm-up until the overlay is freed.
  let warmGroup = null;

  // The material of a route tube.
  function makeTubeMaterial(colour, opacity) {
    return new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, toneMapped: false });
  }

  // How opaque to draw something that should look `opacity` opaque on the screen.
  function drawnOpacity(opacity) {
    if (isLinear) {
      return Math.pow(opacity, 2.2);
    }
    return opacity;
  }

  // Glowing dots, all in one draw call: `dots` lists { point, size, opacity }.
  // The glow is worked out for every pixel, so it fades to nothing smoothly.
  function makeDots(dots) {
    const positions = new Float32Array(dots.length * 3);
    const looks = new Float32Array(dots.length * 2);
    for (let index = 0; index < dots.length; index += 1) {
      dots[index].point.toArray(positions, index * 3);
      looks[index * 2] = dots[index].size;
      looks[index * 2 + 1] = dots[index].opacity;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("look", new THREE.BufferAttribute(looks, 2));
    let curve = 1;
    if (isLinear) {
      curve = 2.2;
    }
    const material = new THREE.ShaderMaterial({
      uniforms: { shown: { value: 0 }, viewHeight: { value: 1 }, curve: { value: curve } },
      vertexShader: `
        attribute vec2 look;
        uniform float viewHeight;
        varying float vOpacity;
        void main() {
          vOpacity = look.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = look.x * viewHeight;
        }`,
      fragmentShader: `
        uniform float shown;
        uniform float curve;
        varying float vOpacity;
        void main() {
          float away = min(length(gl_PointCoord - vec2(0.5)) * 2.0, 1.0);
          float glow = (1.0 - smoothstep(0.16, 0.26, away)) + 0.4 * (1.0 - away) * (1.0 - away);
          gl_FragColor = vec4(vec3(1.0), pow(min(glow, 1.0) * vOpacity * shown, curve));
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.renderOrder = SHIP_GLOW_ORDER;
    cloud.userData.isDots = true;
    return cloud;
  }

  // Frees the overlay's current tubes and dots.
  function clear() {
    for (const child of group.children.slice()) {
      group.remove(child);
      if (child.geometry !== undefined) {
        child.geometry.dispose();
      }
      if (child.material !== undefined) {
        child.material.dispose();
      }
    }
  }

  // Works out the overview camera: fitted to `points`, pitched 55 degrees
  // down, field of view 50. `away` is how far it stands from the route.
  function fitCamera(points, aspect) {
    const box = new THREE.Box3().setFromPoints(points);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const fov = 50;
    const pitch = THREE.MathUtils.degToRad(55);
    const spanAcross = Math.max(size.x, 20);
    const spanDeep = Math.max(size.z, 20);
    const verticalHalf = THREE.MathUtils.degToRad(fov / 2);
    const horizontalHalf = Math.atan(Math.tan(verticalHalf) * aspect);
    const distanceForWidth = (spanAcross * OVERVIEW_WIDTH_MARGIN) / Math.tan(horizontalHalf);
    const distanceForDepth = (spanDeep * 0.55 * Math.sin(pitch) + size.y * 0.5) / Math.tan(verticalHalf);
    const away = Math.max(distanceForWidth, distanceForDepth, 30);
    const position = centre.clone().add(new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(away));
    const lookMatrix = new THREE.Matrix4().lookAt(position, centre, new THREE.Vector3(0, 1, 0));
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(lookMatrix);
    return { position, quaternion, fov, far: away * 3 + SKY_RADIUS * 1.3, away };
  }

  return {
    group,
    // Builds the overlay for a run that ended at `finalDistance` and works
    // out the overview camera: fitted to the flown route plus the next
    // place (see fitCamera).
    build(route, flightLog, finalDistance, aspect, viewHeight) {
      clear();
      const points = route.pointsBetween(0, finalDistance, 120);
      let nextDistance = ROUTE_END;
      for (const node of route.places) {
        if (node.distance > finalDistance) {
          nextDistance = node.distance;
          break;
        }
      }
      if (finalDistance < ROUTE_END) {
        for (const point of route.pointsBetween(finalDistance, nextDistance, 20)) {
          points.push(point);
        }
      }
      fitPoints = points;
      const fit = fitCamera(points, aspect);
      const verticalHalf = THREE.MathUtils.degToRad(fit.fov / 2);
      // Tubes at least about 2 px wide at the overview's distance.
      const pixelsPerUnit = Math.max(1, viewHeight) / (2 * fit.away * Math.tan(verticalHalf));
      const tubeRadius = Math.max(0.3, 1.4 / pixelsPerUnit);
      // The whole route, faint, so the way on is visible.
      const fullPoints = route.pointsBetween(0, ROUTE_END, 400);
      const fullCurve = new THREE.CatmullRomCurve3(fullPoints);
      const faint = new THREE.Mesh(new THREE.TubeGeometry(fullCurve, 400, tubeRadius * 0.45, 6, false), makeTubeMaterial(0xffffff, 0));
      faint.userData.isFaint = true;
      group.add(faint);
      for (const flight of flightLog) {
        if (flight.toDistance <= flight.fromDistance) {
          continue;
        }
        const legPoints = route.pointsBetween(flight.fromDistance, flight.toDistance, 40);
        const legCurve = new THREE.CatmullRomCurve3(legPoints);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 40, tubeRadius, 8, false), makeTubeMaterial(flight.colour, 0));
        tube.userData.isLeg = true;
        group.add(tube);
      }
      overviewPlaces = [];
      const dots = [];
      for (const node of route.places) {
        let where = node.point;
        if (node.body !== null && node.framing === "body") {
          where = node.body.centre;
        }
        // A place whose world has a stand-in shows by itself; the others (beside the
        // Sun, over Saturn's rings) need a dot. Places not reached yet are dimmer.
        if (node.framing === "rings" || STAND_INS[node.body.key] === undefined) {
          let opacity = 0.8;
          if (node.distance > finalDistance) {
            opacity = 0.4;
          }
          dots.push({ point: where, size: PLACE_DOT_SIZE, opacity });
        }
        const stop = STOPS.find((entry) => {
          return entry.id === node.id;
        });
        if (stop !== undefined) {
          overviewPlaces.push({ id: stop.id, title: stop.title, point: where.clone() });
        }
      }
      dots.push({ point: route.poseAt(finalDistance).position, size: SHIP_MARKER_SIZE, opacity: 1 });
      group.add(makeDots(dots));
      return { position: fit.position, quaternion: fit.quaternion, fov: fit.fov, far: fit.far };
    },
    // Fits the overview camera again for a view of another shape (the
    // phone turned, the keyboard closed). Returns the new camera numbers.
    refit(aspect) {
      const fit = fitCamera(fitPoints, aspect);
      return { position: fit.position, quaternion: fit.quaternion, fov: fit.fov, far: fit.far };
    },
    // Compiles the overlay's two shaders ahead of time, with a tiny tube and
    // dot that are kept until dispose().
    async warm(compile, camera, targetScene) {
      if (warmGroup !== null) {
        return;
      }
      warmGroup = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1)]);
      warmGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 2, 0.1, 3, false), makeTubeMaterial(0xffffff, 0)));
      warmGroup.add(makeDots([{ point: new THREE.Vector3(), size: PLACE_DOT_SIZE, opacity: 0 }]));
      await compile(warmGroup, camera, targetScene);
    },
    // Fades the overlay in with the crane (`progress` 0 to 1), its dots sized for a
    // picture `viewHeight` pixels high. The faint
    // line for the rest of the route fades in with it too, so it never
    // shows as a wide grey band at the start.
    show(progress, viewHeight) {
      group.visible = true;
      for (const child of group.children) {
        if (child.userData.isLeg === true) {
          child.material.opacity = drawnOpacity(progress);
        } else if (child.userData.isFaint === true) {
          child.material.opacity = drawnOpacity(FAINT_ROUTE_OPACITY * progress);
        } else if (child.userData.isDots === true) {
          child.material.uniforms.shown.value = progress;
          child.material.uniforms.viewHeight.value = viewHeight;
        }
      }
    },
    // Shows or hides the overlay without freeing it.
    setVisible(isVisible) {
      group.visible = isVisible;
    },
    hide() {
      group.visible = false;
      clear();
      overviewPlaces = [];
    },
    // Frees the warm-up objects (the rest is freed with the scene).
    dispose() {
      if (warmGroup === null) {
        return;
      }
      warmGroup.traverse((object) => {
        if (object.geometry !== undefined) {
          object.geometry.dispose();
        }
        if (object.material !== undefined) {
          object.material.dispose();
        }
      });
      warmGroup = null;
    },
    // Where each place is on screen, in CSS pixels.
    projectStops(camera, width, height) {
      const placed = [];
      for (const place of overviewPlaces) {
        projected.copy(place.point).project(camera);
        const isOnScreen = projected.z < 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
        placed.push({ id: place.id, title: place.title, x: (projected.x + 1) * 0.5 * width, y: (1 - projected.y) * 0.5 * height, isOnScreen });
      }
      return placed;
    },
  };
}

/* Small helpers. */

// Calls `visit(material)` for each material of `object`.
function forEachMaterial(object, visit) {
  if (object.material === undefined || object.material === null) {
    return;
  }
  if (Array.isArray(object.material)) {
    for (const material of object.material) {
      visit(material);
    }
    return;
  }
  visit(object.material);
}

// Calls `visit(texture)` for each texture a material of `object` uses,
// including textures in shader uniforms.
function forEachTexture(object, visit) {
  forEachMaterial(object, (material) => {
    for (const key of Object.keys(material)) {
      const value = material[key];
      if (value !== null && value !== undefined && value.isTexture === true) {
        visit(value);
      }
    }
    if (material.uniforms !== undefined && material.uniforms !== null) {
      for (const key of Object.keys(material.uniforms)) {
        const value = material.uniforms[key].value;
        if (value !== null && value !== undefined && value.isTexture === true) {
          visit(value);
        }
      }
    }
  });
}

// The bytes of all shapes below `root`: their points, their triangles and the places of
// copies drawn together. A shape used twice counts once, and lists that
// dropUploadedShapes() has let go of do not count.
function shapeBytes(root) {
  const seen = new Set();
  let total = 0;

  // Counts one list of numbers.
  function count(attribute) {
    if (attribute !== null && attribute !== undefined && attribute.array !== null && !seen.has(attribute)) {
      seen.add(attribute);
      total = total + attribute.array.byteLength;
    }
  }

  root.traverse((object) => {
    if (object.geometry !== undefined) {
      count(object.geometry.index);
      for (const attribute of Object.values(object.geometry.attributes)) {
        count(attribute);
      }
    }
    count(object.instanceMatrix);
  });
  return total;
}

// Has Three.js let go of its own copy of every shape below `root` once the graphics card
// has it: nothing reads the numbers after that, and a view whose graphics are lost is
// made anew. What Three.js works out from the numbers later is worked out now. Sprites are
// left alone, because all of them share one shape.
function dropUploadedShapes(root) {
  // Lets go of one list of numbers when it has been handed over. Three.js calls this
  // with the list as `this`.
  function letGoOfNumbers() {
    this.array = null;
  }

  // Asks for that, for one list.
  function dropAfterUpload(attribute) {
    if (attribute !== null && attribute !== undefined && typeof attribute.onUpload === "function") {
      attribute.onUpload(letGoOfNumbers);
    }
  }

  root.traverse((object) => {
    if (object.geometry === undefined || object.isSprite === true) {
      return;
    }
    if (object.geometry.boundingSphere === null) {
      object.geometry.computeBoundingSphere();
    }
    if (object.isInstancedMesh === true) {
      object.computeBoundingSphere();
    }
    dropAfterUpload(object.geometry.index);
    for (const attribute of Object.values(object.geometry.attributes)) {
      dropAfterUpload(attribute);
    }
    dropAfterUpload(object.instanceMatrix);
  });
}

// Frees the GPU side of every mesh, sprite and point cloud under `root`:
// geometries, materials and the textures they use.
function disposeObjectTree(root) {
  root.traverse((object) => {
    if (object.geometry !== undefined && object.geometry !== null) {
      object.geometry.dispose();
    }
    forEachTexture(object, (texture) => {
      texture.dispose();
    });
    forEachMaterial(object, (material) => {
      material.dispose();
    });
  });
}

// A small repeatable random number source (mulberry32), so the stars and
// dust are the same on every visit.
function seededRandom(seed) {
  let current = seed >>> 0;
  return function nextRandom() {
    current = (current + 0x6d2b79f5) >>> 0;
    let mixedValue = current;
    mixedValue = Math.imul(mixedValue ^ (mixedValue >>> 15), mixedValue | 1);
    mixedValue = mixedValue ^ (mixedValue + Math.imul(mixedValue ^ (mixedValue >>> 7), mixedValue | 61));
    return ((mixedValue ^ (mixedValue >>> 14)) >>> 0) / 4294967296;
  };
}

// Straight-line mix of two numbers; `blend` 0 is `from`, 1 is `to`.
function lerp(from, to, blend) {
  return from + (to - from) * blend;
}

// 0 below `edgeLow`, 1 above `edgeHigh`, a smooth S-curve between.
function smoothStep(edgeLow, edgeHigh, value) {
  let fraction = (value - edgeLow) / (edgeHigh - edgeLow);
  if (fraction < 0) {
    fraction = 0;
  }
  if (fraction > 1) {
    fraction = 1;
  }
  return fraction * fraction * (3 - 2 * fraction);
}

// Eases out: quick start, slow finish.
function easeOutCubic(progress) {
  return 1 - Math.pow(1 - progress, 3);
}

// Eases in and out: slow start, quick middle, slow finish.
function easeInOutCubic(progress) {
  if (progress < 0.5) {
    return 4 * progress * progress * progress;
  }
  return 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

// The middle one of `values` by size.
function medianOf(values) {
  const sorted = values.slice().sort((first, second) => {
    return first - second;
  });
  return sorted[Math.floor(sorted.length / 2)];
}

// The mean of a list of numbers.
function averageOf(values) {
  let total = 0;
  for (const value of values) {
    total = total + value;
  }
  return total / values.length;
}

// CSS-style cubic-bezier easing (x1, y1, x2, y2), solved for `progress`
// with a few Newton steps. The flight curve is (.45, 0, .2, 1).
function cubicBezierEase(THREE, progress, firstX, firstY, secondX, secondY) {
  if (progress <= 0) {
    return 0;
  }
  if (progress >= 1) {
    return 1;
  }
  let guess = progress;
  for (let step = 0; step < 8; step += 1) {
    const currentX = bezierAxis(guess, firstX, secondX) - progress;
    const slope = bezierSlope(guess, firstX, secondX);
    if (Math.abs(slope) < 1e-6) {
      break;
    }
    guess = THREE.MathUtils.clamp(guess - currentX / slope, 0, 1);
  }
  return bezierAxis(guess, firstY, secondY);
}

// One axis of a cubic bezier from (0,0) to (1,1) at `parameter`.
function bezierAxis(parameter, firstControl, secondControl) {
  const inverse = 1 - parameter;
  return 3 * inverse * inverse * parameter * firstControl + 3 * inverse * parameter * parameter * secondControl + parameter * parameter * parameter;
}

// The slope of bezierAxis at `parameter`.
function bezierSlope(parameter, firstControl, secondControl) {
  const inverse = 1 - parameter;
  return 3 * inverse * inverse * firstControl + 6 * inverse * parameter * (secondControl - firstControl) + 3 * parameter * parameter * (1 - secondControl);
}

// A critically damped spring: moves `current` toward `target`, settling in
// about `smoothTime` seconds without overshooting. `velocity` is kept
// between calls. (Game Programming Gems 4, 1.10.)
function springTowards(THREE, current, velocity, target, smoothTime, deltaSeconds) {
  const omega = 2 / smoothTime;
  const step = omega * deltaSeconds;
  const decay = 1 / (1 + step + 0.48 * step * step + 0.235 * step * step * step);
  const change = new THREE.Vector3().subVectors(current, target);
  const temporary = new THREE.Vector3().copy(velocity).addScaledVector(change, omega).multiplyScalar(deltaSeconds);
  velocity.addScaledVector(temporary, -omega).multiplyScalar(decay);
  current.copy(target).add(change.add(temporary).multiplyScalar(decay));
}

// The horizontal field of view for a vertical one at `aspect`.
function horizontalFovOf(THREE, verticalFovDegrees, aspect) {
  const verticalRadians = THREE.MathUtils.degToRad(verticalFovDegrees);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(verticalRadians / 2) * aspect));
}

// The vertical field of view for a horizontal one at `aspect`.
function verticalFovOf(THREE, horizontalFovDegrees, aspect) {
  const horizontalRadians = THREE.MathUtils.degToRad(horizontalFovDegrees);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontalRadians / 2) / aspect));
}
