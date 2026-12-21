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
// - Only quality scales down on slow devices ("3D always"). The plain still
//   view is used only when WebGL 2 is missing, Three.js cannot be loaded, or a
//   lost WebGL context does not come back within 3 seconds.
// - The canvas is aria-hidden. Everything a player must read (name cards, the
//   distance meter, toasts) is HTML drawn by the play module.
//
// Art and IP: the planets come from destinillion-bodies.js (public-domain
// NASA maps graded per stop, or our own shaders). The ship is our own design
// built from simple shapes. Destiny screenshots were only a guide to colour,
// light and haze. The Traveler, the Dreadnaught, the Leviathan and every other
// Bungie ship or structure are NOT modelled: those stops are open space with
// natural scenery, and the play module's name card carries the place.

import { STOPS, ROUTE_END, distanceText, stopIndexForDistance } from "../games/destinillion-route.js";
import { createBody, BODY_IDS, backdropFor, mapFilesFor } from "./destinillion-bodies.js";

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

// The resident window: bodies whose stops lie in [distance - behind,
// distance + ahead] are built and kept on the GPU; others are freed. The
// longest single flight is 1,000 (plus a 300 bonus), so the target of any
// flight is always built before the ship gets there.
const RESIDENT_BEHIND = 400;
const RESIDENT_AHEAD = 1200;
// While a flight runs, only places up to this far past its end are built.
const FLIGHT_LOOK_AHEAD = 300;

// Bodies further than this from the camera are not drawn (giants further).
const DRAW_DISTANCE = 700;
const GIANT_DRAW_DISTANCE = 1000;

// The game never waits for planet maps longer than this at start.
const READY_TIMEOUT_MILLISECONDS = 4000;

// A lost WebGL context that is not back after this long is replaced by the
// still view (some mobile browsers never restore it).
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;

// Contrails: points live this long, the ribbon never grows longer than this
// many world units, and it is this wide at the nozzle.
const TRAIL_SECONDS = 1.1;
const TRAIL_POINT_LIMIT = 72;
const TRAIL_LENGTH_LIMIT = 8;
const TRAIL_WIDTH = 0.06;
const TRAIL_PEAK_ALPHA = 0.55;

// While nothing moves the scene draws at most this often, to save battery.
const IDLE_FRAME_MILLISECONDS = 1000 / 30;

// Quality presets (SPEC-3D section 8). Fixed at creation except the pixel
// ratio, which adaptive resolution scales.
const QUALITY_PRESETS = {
  high: { pixelRatioCap: 2, starCount: 3200, nebulaOctaves: 4, isAntialiased: true, anisotropy: 8, dustCount: 90 },
  medium: { pixelRatioCap: 1.5, starCount: 2200, nebulaOctaves: 3, isAntialiased: true, anisotropy: 4, dustCount: 70 },
  low: { pixelRatioCap: 1, starCount: 1300, nebulaOctaves: 2, isAntialiased: false, anisotropy: 2, dustCount: 45 },
};

// Adaptive resolution: busy frames are timed in windows of FRAME_WINDOW. A
// window slower than SLOW_FRAME_MILLISECONDS drops the render scale one
// step; four quick windows in a row raise it again.
const SLOW_FRAME_MILLISECONDS = 22.2;
const FAST_FRAME_MILLISECONDS = 17.2;
const FRAME_WINDOW = 40;
const MINIMUM_RENDER_SCALE = 0.5;
const RENDER_SCALE_STEP = 0.15;

// The Sun is a real body in the scene (SPEC-3D 1.1). World units are not to
// scale. Its light is a point light at its centre, so every planet is lit
// from the true direction of the Sun, including through the sun-dive.
const SUN_CENTRE = [-360, 0, -20];
const SUN_RADIUS = 36;
// LOOK.md's sun ladder runs 1.0 (Earth) down to 0.15 (the edge); the engine
// multiplies it by this to get the light's intensity.
const SUN_INTENSITY_SCALE = 3.2;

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

// The stand-in planets of the finish shot: a plain lit sphere per world body
// (a small copy of its map where it has one), so the overview shows every
// planet of the route even though the real bodies are freed once the ship is
// far past them. `colour` is the sphere's colour (and the fallback when a map
// does not load); `map` is the name of the planet's map ("" for none; the file
// is the one this quality already loads, see standInFileFor); `size` scales the
// radius (rock fields are shown smaller, as a hint rather than a ball). The
// Sun is always a real body and the edge is too far to matter.
const STAND_INS = {
  earth: { colour: "#3d6fb0", map: "earth", size: 1 },
  moon: { colour: "#b5b2ac", map: "moon", size: 1 },
  venus: { colour: "#d9c89a", map: "", size: 1 },
  mercury: { colour: "#9a8f86", map: "", size: 1 },
  mars: { colour: "#b5603f", map: "mars", size: 1 },
  reef: { colour: "#7a5aa8", map: "", size: 0.5 },
  jupiter: { colour: "#c9a37a", map: "jupiter", size: 1 },
  io: { colour: "#d9c26a", map: "io", size: 1 },
  europa: { colour: "#cdbfa8", map: "europa", size: 1 },
  saturn: { colour: "#d8c690", map: "saturn", size: 1 },
  titan: { colour: "#c99a54", map: "titan", size: 1 },
  leviathan: { colour: "#a88a4a", map: "", size: 0.5 },
  nessus: { colour: "#c46a4a", map: "", size: 1 },
  neptune: { colour: "#4a72d0", map: "neptune", size: 1 },
  kuiper: { colour: "#8a96a8", map: "", size: 0.5 },
  heliopause: { colour: "#4a7ab0", map: "", size: 0.5 },
  kepler: { colour: "#8fb0d8", map: "", size: 1 },
};
// A stand-in's map is drawn this size, however big the file is.
const STAND_IN_MAP_WIDTH = 256;
const STAND_IN_MAP_HEIGHT = 128;
// Stand-ins are built a little after the scene starts, one at a time, and
// only while the ship is resting.
const STAND_IN_DELAY_MILLISECONDS = 2500;
const STAND_IN_STEP_MILLISECONDS = 400;

// Bodies whose sky layers, haze or motes belong to one stretch of the route
// (the bodies module fades them with setPresence): [first, last] distance
// where they are fully present. They fade in over the 250 before and out
// over the 250 after. Any body not listed stays fully present.
const PRESENCE_WINDOWS = {
  reef: [1750, 2300],
  saturn: [3050, 3400],
  leviathan: [3850, 4350],
  nessus: [4250, 4600],
  kuiper: [5550, 6100],
  heliopause: [6150, 6700],
  edge: [6750, Infinity],
};

// The route: one node per stop and waypoint (distance from the route
// module), plus two "via" nodes that bend the path round the Sun without a
// card. Points are the rest points of SPEC-3D 1.3, worked out there from each
// body's centre, its sun direction and the lit fraction wanted, and checked
// for clearance (the path keeps 1.5 radii from every body).
// framing: how the camera frames a ship resting there.
//   body   the body fills about 60% of the view, the ship lower right
//   sun    the Sun off to one side, the ship heading on
//   field  inside a rock field, looking along the path
//   rings  skimming Saturn's ring plane toward its lit limb
//   open   open space, looking at the body named by lookKey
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
  { id: "leviathan", point: [600, 14, -225], framing: "open", bodyKey: "leviathan" },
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

// Each place's light and colour grade (SPEC-3D section 2, from LOOK.md).
// sun: LOOK.md's sun ladder (times SUN_INTENSITY_SCALE). fillSky / fillGround
// / fill: the hemisphere light that keeps night sides from pure black. rim
// (and rimSecond): the coloured edge light on the ship, from roughly
// opposite the Sun, where Destiny's look lives. nebula: the two colours and
// strength of the sky haze. Each grade blends in over the second half of the
// leg toward it.
const PLACE_GRADES = {
  tower: { sun: 1.0, sunColour: "#fff0d8", exposure: 1.05, fillSky: "#4f7fb0", fillGround: "#10203a", fill: 0.3, rim: "#8ec5ff", rimStrength: 0.4, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#123a6e", "#3a1d5e"], nebulaStrength: 0.9 },
  cosmodrome: { sun: 1.0, sunColour: "#ffe8c8", exposure: 1.05, fillSky: "#4f7fb0", fillGround: "#1e140c", fill: 0.3, rim: "#8ec5ff", rimStrength: 0.4, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#123a6e", "#3a1d5e"], nebulaStrength: 0.9 },
  moon: { sun: 1.0, sunColour: "#f4f6ff", exposure: 0.95, fillSky: "#1c2232", fillGround: "#05060a", fill: 0.06, rim: "#7fa8d8", rimStrength: 0.25, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#0e1d36", "#1d1a33"], nebulaStrength: 0.5 },
  venus: { sun: 0.95, sunColour: "#fff3d0", exposure: 1.0, fillSky: "#7a8246", fillGround: "#2a2a18", fill: 0.3, rim: "#d9e08a", rimStrength: 0.35, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#3a3212", "#173a33"], nebulaStrength: 0.7 },
  mercury: { sun: 1.3, sunColour: "#fff1c8", exposure: 0.85, fillSky: "#80704f", fillGround: "#1a140c", fill: 0.25, rim: "#ffe0a0", rimStrength: 0.6, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#3a2a12", "#1a1208"], nebulaStrength: 0.5 },
  sun: { sun: 0.3, sunColour: "#fff1c8", exposure: 0.8, fillSky: "#80704f", fillGround: "#1a140c", fill: 0.05, rim: "#ffd08a", rimStrength: 1.0, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#3a2a12", "#1a1208"], nebulaStrength: 0.45 },
  mars: { sun: 0.85, sunColour: "#ffd2a8", exposure: 1.1, fillSky: "#a8705a", fillGround: "#3b1e18", fill: 0.3, rim: "#e09a7a", rimStrength: 0.35, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#3a1a10", "#2a1a3a"], nebulaStrength: 0.8 },
  reef: { sun: 0.7, sunColour: "#f2e8ff", exposure: 1.15, fillSky: "#6a4aa8", fillGround: "#1a1030", fill: 0.5, rim: "#46e0e0", rimStrength: 0.6, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#4b2a7a", "#b04fa8"], nebulaStrength: 1.0 },
  io: { sun: 0.6, sunColour: "#fff0d0", exposure: 1.15, fillSky: "#b8906a", fillGround: "#3a2a1e", fill: 0.4, rim: "#ffd27a", rimStrength: 0.5, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#2a1a30", "#3a2a12"], nebulaStrength: 0.7 },
  europa: { sun: 0.6, sunColour: "#eef4ff", exposure: 1.1, fillSky: "#7f9fb6", fillGround: "#1f3550", fill: 0.35, rim: "#bdebff", rimStrength: 0.5, rimSecond: "#e8c49a", rimSecondStrength: 0.2, nebula: ["#0f2240", "#1f3550"], nebulaStrength: 0.6 },
  dreadnaught: { sun: 0.4, sunColour: "#f6f2dc", exposure: 0.85, fillSky: "#6f9a58", fillGround: "#2c3a2a", fill: 0.3, rim: "#9fe07a", rimStrength: 0.35, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#16200f", "#2a2a14"], nebulaStrength: 0.6 },
  titan: { sun: 0.5, sunColour: "#fff0dc", exposure: 0.95, fillSky: "#7d958e", fillGround: "#1a2a2e", fill: 0.45, rim: "#bfe3da", rimStrength: 0.3, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#1a2a2e", "#2e4a4c"], nebulaStrength: 0.6 },
  leviathan: { sun: 0.5, sunColour: "#fff2d6", exposure: 1.0, fillSky: "#8a6b2a", fillGround: "#1e160a", fill: 0.3, rim: "#e2c46a", rimStrength: 0.4, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#2a2210", "#120e06"], nebulaStrength: 0.4 },
  nessus: { sun: 0.6, sunColour: "#ffd2a0", exposure: 1.05, fillSky: "#3e7c74", fillGround: "#141c1a", fill: 0.4, rim: "#ff8a7a", rimStrength: 0.45, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#2f6e6a", "#e89a4a"], nebulaStrength: 0.8 },
  neomuna: { sun: 0.35, sunColour: "#e8f0ff", exposure: 1.25, fillSky: "#2f5fd0", fillGround: "#0a0f2a", fill: 0.45, rim: "#5fe0ff", rimStrength: 0.7, rimSecond: "#b46cff", rimSecondStrength: 0.4, nebula: ["#0d1b4c", "#3a1060"], nebulaStrength: 0.9 },
  kuiper: { sun: 0.25, sunColour: "#fff6e0", exposure: 1.15, fillSky: "#2a3550", fillGround: "#05070f", fill: 0.3, rim: "#9fb3c8", rimStrength: 0.35, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#0b1430", "#1a2a48"], nebulaStrength: 0.5 },
  heliopause: { sun: 0.2, sunColour: "#fff6e0", exposure: 1.15, fillSky: "#1d3a5e", fillGround: "#04060c", fill: 0.3, rim: "#7ac6ff", rimStrength: 0.4, rimSecond: "#000000", rimSecondStrength: 0, nebula: ["#0b1430", "#1d3a5e"], nebulaStrength: 0.5 },
  kepler: { sun: 0.15, sunColour: "#fff6e0", exposure: 1.2, fillSky: "#2a2458", fillGround: "#0a0918", fill: 0.35, rim: "#7fffd4", rimStrength: 0.3, rimSecond: "#9b7bff", rimSecondStrength: 0.2, nebula: ["#0b1430", "#2a1d5e"], nebulaStrength: 0.5 },
  beyond: { sun: 0.15, sunColour: "#fff6e0", exposure: 1.1, fillSky: "#1a1f3a", fillGround: "#020308", fill: 0.3, rim: "#7fffd4", rimStrength: 0.3, rimSecond: "#9b7bff", rimSecondStrength: 0.25, nebula: ["#0b1430", "#20164a"], nebulaStrength: 0.4 },
};

/* The public entry point. */

// Where the files live unless the options say otherwise: the vendored
// Three.js build (vendor/three/README.md) and the planet maps.
const DEFAULT_THREE_URL = "/vendor/three/three.journey.r187.min.js";
const DEFAULT_TEXTURE_BASE = "/images/destinillion/space/";

// The site paths of the files a scene with the default options loads on
// this device: the Three.js build, and the planet maps of the quality it
// would start at (guessQuality). js/offline-warm.js asks the service worker
// to keep exactly these for offline play.
export function offlineFiles() {
  const files = [DEFAULT_THREE_URL];
  for (const fileName of mapFilesFor(guessQuality())) {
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
//   quality        "high", "medium" or "low"; guessed from the device if left out
//   textureBase    URL folder of the planet maps (ending in "/")
//   threeUrl       URL of the vendored Three.js build (three.journey.r187.min.js)
//   accentColor    optional CSS colour for the canopy (default: the
//                  container's --brand)
//   startDistance  optional distance the ship starts at (a resumed run)
//   onArrive(stop) called for each stop or waypoint the ship reaches, in
//                  order, with the STOPS entry from destinillion-route.js
//   onStall()      called when the stall animation has played
// The controls: flyTo(distance, tierName), showWrong(), showStall(),
// showFinish(totalDistance), skipFinish(), finishLimitMilliseconds(),
// showOverview(legs, totalDistance), setReducedMotion(flag), resize(), pause(),
// resume(), dispose(), getStats(), and the extras ignite(), jumpTo(distance),
// setAccentColor(colour), projectWorldPoint(point), projectStops() and isWebGl().
export async function createJourneyScene(container, options) {
  const settings = readOptions(container, options);
  const motion = watchMotionPreference(settings.reducedMotion);
  let active = null;
  let isDisposed = false;

  // Swaps the 3D view for the still view, at the distance the ship had
  // reached. Used when a lost WebGL context never comes back.
  function swapToStill(distance) {
    if (isDisposed) {
      return;
    }
    if (active !== null) {
      active.dispose();
    }
    settings.startDistance = distance;
    active = createStillView(container, settings);
  }

  if (!canUseWebGl2()) {
    active = createStillView(container, settings);
  } else {
    try {
      const THREE = await import(settings.threeUrl);
      active = await createWebGlView(THREE, container, settings, motion.isReduced(), swapToStill);
    } catch (error) {
      console.warn("[journey] the 3D scene could not start; showing the still view", error);
      for (const leftover of container.querySelectorAll(".dn-journey-scene")) {
        leftover.remove();
      }
      active = createStillView(container, settings);
    }
  }

  motion.onChange((isReduced) => {
    if (active !== null) {
      active.setReducedMotion(isReduced);
    }
  });

  return {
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
    // at. Meant for a scene made with overviewOnly: true. Resolves when the
    // view is up.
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
      active.pause();
    },
    resume() {
      active.resume();
    },
    // Frees everything: loop, timers, listeners, GPU memory, the canvas.
    // Settles any open Promise first. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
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
  if (QUALITY_PRESETS[quality] === undefined) {
    quality = guessQuality();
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
  return {
    reducedMotion: given.reducedMotion === true,
    isOverviewOnly: given.overviewOnly === true,
    quality,
    textureBase,
    threeUrl,
    accentColor,
    startDistance,
    onArrive,
    onStall,
  };
}

// Picks a starting quality from what the browser says about the device.
// Adaptive resolution adjusts from there.
function guessQuality() {
  let memory = navigator.deviceMemory;
  if (memory === undefined) {
    memory = 4;
  }
  let cores = navigator.hardwareConcurrency;
  if (cores === undefined) {
    cores = 4;
  }
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  if (memory <= 2 || cores <= 4) {
    return "low";
  }
  if (isCoarsePointer || memory <= 4) {
    return "medium";
  }
  return "high";
}

// Whether this browser can open a WebGL 2 context at all (Three.js needs it).
// The test context is handed back at once.
function canUseWebGl2() {
  try {
    const testCanvas = document.createElement("canvas");
    const context = testCanvas.getContext("webgl2");
    if (context === null) {
      return false;
    }
    const loseExtension = context.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
    return true;
  } catch (error) {
    return false;
  }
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
// at once.
function createStillView(container, settings) {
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
    flyTo(targetDistance) {
      const fromDistance = distance;
      distance = Math.max(0, Number(targetDistance));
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

// Builds the renderer, the world and the controls (see createJourneyScene).
// `onGiveUp(distance)` is called if a lost context never comes back.
async function createWebGlView(THREE, container, settings, startsReduced, onGiveUp) {
  patchToneMapping(THREE);
  const quality = QUALITY_PRESETS[settings.quality];
  let isReducedMotion = startsReduced;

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
  fadeLayer.style.background = "#03050a";
  fadeLayer.style.opacity = "1";
  fadeLayer.style.pointerEvents = "none";
  fadeLayer.style.transition = `opacity ${CUT_FADE_MILLISECONDS / 2}ms linear`;
  // A soft vignette: the cheap half of Destiny's lens look.
  const vignette = document.createElement("div");
  vignette.style.position = "absolute";
  vignette.style.inset = "0";
  vignette.style.pointerEvents = "none";
  vignette.style.background = "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.38) 100%)";

  const renderer = new THREE.WebGLRenderer({
    antialias: quality.isAntialiased,
    powerPreference: "default",
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false,
    failIfMajorPerformanceCaveat: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x03050a, 1);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.setAttribute("aria-hidden", "true");
  wrapper.appendChild(renderer.domElement);
  wrapper.appendChild(vignette);
  wrapper.appendChild(fadeLayer);
  container.appendChild(wrapper);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.15, SKY_RADIUS * 1.3);
  let baseFov = 48;

  // Lights: the Sun as a point light at its real centre (no fall-off, so
  // the ladder in PLACE_GRADES sets how bright it is), and a hemisphere fill
  // so night sides are deep but not pure black, as in Destiny's orbit shots.
  const sunCentre = new THREE.Vector3().fromArray(SUN_CENTRE);
  const sunLight = new THREE.PointLight(0xfff0d8, SUN_INTENSITY_SCALE, 0, 0);
  sunLight.position.copy(sunCentre);
  scene.add(sunLight);
  const fillLight = new THREE.HemisphereLight(0x4f7fb0, 0x10203a, 0.3);
  scene.add(fillLight);

  // Canvas-drawn textures this view made, for dispose() and context restore.
  const ownedTextures = [];

  const sky = buildSky(THREE, quality, ownedTextures);
  scene.add(sky.group);

  const route = buildRoute(THREE);

  const ship = buildShip(THREE, settings.accentColor, ownedTextures);
  scene.add(ship.group);

  const trails = [buildTrail(THREE), buildTrail(THREE)];
  for (const trail of trails) {
    scene.add(trail.mesh);
  }

  const speedField = buildSpeedField(THREE, quality.dustCount);
  scene.add(speedField.mesh);
  const sparkles = buildSparkles(THREE, ownedTextures);
  scene.add(sparkles.points);
  const breakthroughRing = buildBreakthroughRing(THREE);
  scene.add(breakthroughRing.mesh);
  const finishOverlay = buildFinishOverlay(THREE, ownedTextures);
  scene.add(finishOverlay.group);

  // When a body finishes building, draw it in (reduced motion has no
  // frame loop to pick it up).
  const bodies = createBodyKeeper(THREE, scene, route, settings, quality, renderer, isReducedMotion, () => {
    state.needsDraw = true;
    if (isReducedMotion || state.animationFrame === 0) {
      if (state.flight === null && state.finish === null && !state.isFinished) {
        bodies.update(state.distance, camera, state.elapsedSeconds, false);
      }
      draw();
    }
  });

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
    overview: null,
    animationFrame: 0,
    lastFrameTime: 0,
    lastDrawTime: 0,
    frameTimes: [],
    allFrameTimes: [],
    framesDrawn: 0,
    lastWindowAverage: 0,
    renderScale: 1,
    isDetailLowered: false,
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
    giveUpTimer: 0,
    flightLog: [],
  };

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
    applyPixelRatio();
    renderer.setSize(width, height, false);
    state.needsDraw = true;
    refitOverview();
    if (isReducedMotion || state.animationFrame === 0) {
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

  // The drawing buffer's pixel ratio: the device's, capped by the quality
  // preset, times the adaptive render scale.
  function applyPixelRatio() {
    const deviceRatio = Math.min(window.devicePixelRatio, quality.pixelRatioCap);
    renderer.setPixelRatio(Math.max(0.5, deviceRatio * state.renderScale));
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
    sky.follow(camera, sunCentre, 0);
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

  const sunToShip = new THREE.Vector3();

  // Sets the light, exposure and sky haze for the place the ship is at.
  function applyGrade(grade) {
    let exposure = grade.exposure;
    // Keep the screen's brightness steady as the Sun grows in view: one
    // smooth dip in exposure through the sun-dive, never a flicker.
    const sunFraction = sky.sunScreenFraction(camera, sunCentre, SUN_RADIUS);
    exposure = exposure / (1 + 0.6 * sunFraction);
    renderer.toneMappingExposure = exposure;
    sunLight.color.copy(grade.sunColour);
    sunLight.intensity = grade.sun * SUN_INTENSITY_SCALE;
    fillLight.color.copy(grade.fillSky);
    fillLight.groundColor.copy(grade.fillGround);
    fillLight.intensity = grade.fill;
    sky.setNebula(grade.nebulaFirst, grade.nebulaSecond, grade.nebulaStrength);
    // The ship's rim light comes from roughly opposite the Sun, a little
    // from above, so its edges glow against the planet.
    sunToShip.subVectors(ship.group.position, sunCentre).normalize();
    sunToShip.y = sunToShip.y + 0.35;
    sunToShip.normalize();
    ship.setRim(grade.rim, grade.rimStrength, grade.rimSecond, grade.rimSecondStrength, sunToShip, camera);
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
  // nothing may animate (reduced motion, hidden, paused, lost, disposed).
  function scheduleFrame() {
    if (state.animationFrame !== 0) {
      return;
    }
    if (isReducedMotion || !state.isVisible || state.isPaused || state.isContextLost || state.isDisposed) {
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
    if (state.isDisposed || state.isContextLost || !state.isVisible || state.isPaused || isReducedMotion) {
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
    sky.follow(camera, sunCentre, state.elapsedSeconds);
    if (isStill || isReducedMotion) {
      sky.setTwinkle(0);
    } else {
      sky.setTwinkle(1);
    }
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
    renderer.render(scene, camera);
    state.framesDrawn = state.framesDrawn + 1;
  }

  // Records a busy frame's time and, once a window is full, makes the
  // drawing buffer smaller (slow) or larger again (quick for a while).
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
    if (state.slowWindows >= 1 && state.renderScale > MINIMUM_RENDER_SCALE) {
      state.renderScale = Math.max(MINIMUM_RENDER_SCALE, state.renderScale - RENDER_SCALE_STEP);
      state.slowWindows = 0;
      applyPixelRatio();
    }
    // Already at the smallest drawing buffer and still slow: from now on the
    // bodies not yet built are made at low detail (fewer noise octaves and
    // rocks), so a weak phone is not stuck at its slowest on the heavy stops.
    if (state.slowWindows >= 1 && state.renderScale <= MINIMUM_RENDER_SCALE && !state.isDetailLowered) {
      state.slowWindowsAtFloor = state.slowWindowsAtFloor + 1;
      state.slowWindows = 0;
      if (state.slowWindowsAtFloor >= 2) {
        state.isDetailLowered = true;
        bodies.lowerDetail();
      }
    }
    if (state.fastWindows >= 4 && state.renderScale < 1) {
      state.renderScale = Math.min(1, state.renderScale + RENDER_SCALE_STEP);
      state.fastWindows = 0;
      applyPixelRatio();
    }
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
    finishFlight();
    finishEffect();
    leaveFinish();
    state.isStalled = false;
    const flightSettings = tierFlightOf(tierName);
    let colour = flightSettings.colour;
    if (colour === "brand") {
      colour = settings.accentColor;
    }
    // The contrail is a hot white core tinted toward the tier's colour.
    state.trailColour.set(colour).lerp(new THREE.Color(0xffffff), 0.35);
    state.trailWidth = TRAIL_WIDTH * flightSettings.trailScale;
    ship.setGlow(flightSettings.hasGlow, state.trailColour);

    const fromDistance = state.distance;
    const crossed = stopsBetween(fromDistance, toDistance);
    state.flightLog.push({ fromDistance, toDistance, colour: state.trailColour.clone() });
    // Only what this flight will show: the rest of the look-ahead is built
    // once the ship lands (finishFlight), so building never stalls a flight.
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
      if (flightSettings.hasRing) {
        breakthroughRing.start(performance.now());
      }
      scheduleFrame();
    });
  }

  // Reduced motion (or a hidden tab): fades to dark, moves the ship and the
  // camera in one step, reports the stops passed in order, and fades back.
  function cutToDistance(toDistance, crossed) {
    // Start loading the new place's bodies now, so most are ready by the cut.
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
    const overview = finishOverlay.build(route, state.flightLog, finalDistance, camera.aspect, container.clientHeight);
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
    renderer.render(scene, camera);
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
    sky.follow(camera, sunCentre, state.elapsedSeconds);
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
    finishOverlay.show(progress, camera, container.clientHeight);
    sky.follow(camera, sunCentre, state.elapsedSeconds);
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

  // The colour of a flight's line for a tier, as the contrail had it: the
  // tier's colour mixed toward white.
  function legColourOf(tierName) {
    const flightSettings = tierFlightOf(tierName);
    let colour = flightSettings.colour;
    if (colour === "brand") {
      colour = settings.accentColor;
    }
    return new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.35);
  }

  // Shows the overview of a run that is over, from its flights alone (the
  // score page's map of the route): `legs` is a list of { fromDistance,
  // toDistance, tier } with tier "common" ... "destinillion" or "bonus", and
  // `totalDistance` is how far the run got. Then it is the same shot as at
  // the end of a run.
  function showOverview(legs, totalDistance) {
    state.flightLog = [];
    for (const leg of legs) {
      state.flightLog.push({ fromDistance: Number(leg.fromDistance), toDistance: Number(leg.toDistance), colour: legColourOf(leg.tier) });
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

  // Starts drawing again after a pause, a hidden tab or a restored context.
  function wakeUp() {
    state.lastFrameTime = 0;
    state.lastDrawTime = 0;
    state.needsDraw = true;
    draw();
    scheduleFrame();
  }

  // A hidden tab stops drawing at once.
  function onVisibilityChange() {
    state.isVisible = document.visibilityState !== "hidden";
    if (!state.isVisible) {
      settleNow();
      return;
    }
    if (!state.isPaused) {
      wakeUp();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  // The GPU took the context away (too many tabs, a driver reset, a phone
  // under memory pressure). preventDefault asks the browser to give it back;
  // until then nothing is drawn and flights finish without animation. If it
  // is not back in 3 seconds, the still view takes over.
  function onContextLost(event) {
    event.preventDefault();
    state.isContextLost = true;
    settleNow();
    fadeLayer.style.opacity = "1";
    state.giveUpTimer = startTimer(() => {
      if (state.isContextLost && !state.isDisposed) {
        onGiveUp(state.distance);
      }
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }

  // The context is back. Three.js uploads geometry and image textures again
  // by itself; canvas-drawn textures are flagged to upload again.
  function onContextRestored() {
    state.isContextLost = false;
    clearTimer(state.giveUpTimer);
    for (const texture of ownedTextures) {
      texture.needsUpdate = true;
    }
    bodies.markTexturesForUpload();
    snapToDistance();
    fadeLayer.style.opacity = "0";
    wakeUp();
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

  /* Starting up. */

  resize();
  state.distance = settings.startDistance;
  const firstBodies = bodies.request(state.distance);
  // Planet maps are waited for (at most READY_TIMEOUT_MILLISECONDS) and
  // shaders compiled before the first frame shows, so planets never pop
  // from plain to mapped on screen and the first flight does not stutter.
  await Promise.race([
    firstBodies,
    new Promise((resolve) => {
      startTimer(resolve, READY_TIMEOUT_MILLISECONDS);
    }),
  ]);
  if (!state.isDisposed) {
    snapToDistance();
    keepAdditiveLayersUnlifted(THREE, scene);
    try {
      await renderer.compileAsync(scene, camera);
    } catch (error) {
      console.warn("[journey] shader warm-up failed", error);
    }
  }
  if (!state.isDisposed) {
    snapToDistance();
    draw();
    fadeLayer.style.opacity = "0";
    scheduleFrame();
    if (settings.isOverviewOnly) {
      warmOverlay();
      bodies.prepareStandIns(isShotQuiet, true);
    } else {
      prefetchRouteMaps();
      // A little later, when the first prompt is being read, the finish
      // shot's shaders are compiled and its stand-in planets start to be
      // built, one at a time while the ship rests.
      startTimer(() => {
        warmOverlay();
        bodies.prepareStandIns(isShotQuiet, false);
      }, STAND_IN_DELAY_MILLISECONDS);
    }
  }

  // Compiles the finish overlay's shaders ahead of the finish shot.
  function warmOverlay() {
    if (state.isDisposed || state.isContextLost) {
      return;
    }
    finishOverlay.warm(renderer, camera, scene).catch((error) => {
      console.warn("[journey] the finish overlay warm-up failed", error);
    });
  }

  /* The controls. */

  // Once the first stop is up, quietly fetches the rest of the route's map
  // files one at a time while the browser is idle, so they are in the
  // browser's cache (and the service worker's) for the later stops, and a
  // second game works offline. A failed fetch is ignored.
  function prefetchRouteMaps() {
    const files = mapFilesFor(settings.quality);
    let nextIndex = 0;
    function fetchNext() {
      if (state.isDisposed || nextIndex >= files.length || typeof fetch !== "function") {
        return;
      }
      const url = settings.textureBase + files[nextIndex];
      nextIndex = nextIndex + 1;
      fetch(url).then(waitForNext, waitForNext);
    }
    function waitForNext() {
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(fetchNext, { timeout: 4000 });
      } else {
        startTimer(fetchNext, 1500);
      }
    }
    waitForNext();
  }

  // Frees everything: the frame loop, timers, listeners, GPU memory and
  // the canvas. Safe to call twice. Unsettled Promises are resolved first.
  function dispose() {
    if (state.isDisposed) {
      return;
    }
    settleNow();
    state.isDisposed = true;
    for (const timer of state.pendingTimers) {
      clearTimeout(timer);
    }
    state.pendingTimers.clear();
    resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
    bodies.dispose();
    finishOverlay.dispose();
    disposeObjectTree(scene);
    for (const texture of ownedTextures) {
      texture.dispose();
    }
    renderer.renderLists.dispose();
    renderer.dispose();
    // Hand the context back now rather than at garbage collection: browsers
    // allow only a few live WebGL contexts, and players open and close the
    // game screen many times.
    renderer.forceContextLoss();
    wrapper.remove();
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
      quality: settings.quality,
      isDetailLowered: state.isDetailLowered,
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

  return {
    isWebGl: true,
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
        if (state.isDisposed) {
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

/* The shared colour grade. */

// Gives every material the same filmic "Destiny" grade with no extra render
// pass (SPEC-3D 2.3): ACES filmic, then lifted blacks (+0.02) and a split
// tone (shadows toward teal, highlights toward warm gold, crossing at
// luminance 0.35). Patched into Three.js's CustomToneMapping once, before any
// material compiles.
function patchToneMapping(THREE) {
  const chunkName = "tonemapping_pars_fragment";
  const original = THREE.ShaderChunk[chunkName];
  if (original.indexOf("destinillionGrade") >= 0) {
    return;
  }
  const stub = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  const graded = `
// destinillionGrade: ACES, lifted blacks, teal shadows and warm highlights.
vec3 CustomToneMapping( vec3 color ) {
  vec3 mapped = ACESFilmicToneMapping( color );
  float luminance = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
  float highlight = smoothstep( 0.2, 0.5, luminance );
  vec3 shadowTone = mix( mapped, mapped * vec3( 0.55, 1.12, 1.18 ), 0.12 );
  vec3 highlightTone = mix( mapped, mapped * vec3( 1.08, 1.0, 0.86 ), 0.10 );
  mapped = mix( shadowTone, highlightTone, highlight );
  // Additive layers (glows, haze, atmosphere shells) skip the lift, or each
  // one would add a flat grey wherever it covers the screen.
  #ifndef DESTINILLION_NO_LIFT
  mapped = mapped * ( 1.0 - 0.02 ) + vec3( 0.02, 0.0215, 0.022 );
  #endif
  return saturate( mapped );
}`;
  if (original.indexOf(stub) < 0) {
    return;
  }
  THREE.ShaderChunk[chunkName] = original.replace(stub, graded);
}

/* The sky: stars, nebula haze and the far Sun's glow. */

// Builds the sky dome that travels with the camera: a shell of stars, a
// faint coloured haze like Destiny's space backdrops (two colours per place),
// a faint Milky Way band, and a glow toward the Sun that is drawn when the
// Sun body is far (out there it is a bright star).
function buildSky(THREE, quality, ownedTextures) {
  const group = new THREE.Group();

  // Stars: random points on a sphere, mostly white, some blue, a few warm.
  const starCount = quality.starCount;
  const positions = new Float32Array(starCount * 3);
  const colours = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);
  const random = seededRandom(7);
  const starColour = new THREE.Color();
  for (let index = 0; index < starCount; index += 1) {
    const height = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - height * height);
    positions[index * 3] = Math.cos(angle) * ring * SKY_RADIUS * 0.9;
    positions[index * 3 + 1] = height * SKY_RADIUS * 0.9;
    positions[index * 3 + 2] = Math.sin(angle) * ring * SKY_RADIUS * 0.9;
    const pick = random();
    if (pick < 0.62) {
      starColour.setHSL(0.6, 0.1, 0.92);
    } else if (pick < 0.9) {
      starColour.setHSL(0.6, 0.6, 0.82);
    } else {
      starColour.setHSL(0.09, 0.7, 0.8);
    }
    colours[index * 3] = starColour.r;
    colours[index * 3 + 1] = starColour.g;
    colours[index * 3 + 2] = starColour.b;
    sizes[index] = 0.6 + Math.pow(random(), 6) * 3.4;
    phases[index] = random() * 100;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  starGeometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  starGeometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
  starGeometry.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
  const starMaterial = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      twinkle: { value: 1 },
    },
    vertexShader: `
      attribute float size;
      attribute float phase;
      uniform float time;
      uniform float twinkle;
      varying vec3 starColor;
      varying float brightness;
      void main() {
        starColor = color;
        brightness = 1.0 - twinkle * 0.3 * (0.5 + 0.5 * sin(time * 1.3 + phase));
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewPosition;
        gl_PointSize = size * 2.0;
      }`,
    fragmentShader: `
      varying vec3 starColor;
      varying float brightness;
      void main() {
        vec2 offset = gl_PointCoord - vec2(0.5);
        float glow = smoothstep(0.5, 0.0, length(offset));
        gl_FragColor = vec4(starColor * brightness * glow * 1.5, 1.0);
      }`,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  stars.renderOrder = -9;

  // The haze: a sphere seen from inside, shaded with a few layers of noise
  // in the two colours each place chooses, plus a faint Milky Way band.
  const nebulaMaterial = new THREE.ShaderMaterial({
    uniforms: {
      firstTint: { value: new THREE.Color("#123a6e") },
      secondTint: { value: new THREE.Color("#3a1d5e") },
      strength: { value: 0.8 },
    },
    defines: { OCTAVES: quality.nebulaOctaves },
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 firstTint;
      uniform vec3 secondTint;
      uniform float strength;
      varying vec3 skyDirection;
      float hash(vec3 point) {
        point = fract(point * 0.3183099 + 0.1);
        point *= 17.0;
        return fract(point.x * point.y * point.z * (point.x + point.y + point.z));
      }
      float noise(vec3 point) {
        vec3 cell = floor(point);
        vec3 inside = fract(point);
        inside = inside * inside * (3.0 - 2.0 * inside);
        return mix(
          mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), inside.x),
              mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), inside.x), inside.y),
          mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), inside.x),
              mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), inside.x), inside.y),
          inside.z);
      }
      float layered(vec3 point) {
        float total = 0.0;
        float amplitude = 0.5;
        for (int octave = 0; octave < OCTAVES; octave += 1) {
          total += amplitude * noise(point);
          point *= 2.03;
          amplitude *= 0.5;
        }
        return total;
      }
      void main() {
        vec3 direction = normalize(skyDirection);
        float band = exp(-pow(direction.y * 2.2 + 0.35 * direction.x, 2.0));
        float clouds = layered(direction * 2.6 + vec3(3.1, 0.0, 1.7));
        float detail = layered(direction * 6.0 + vec3(clouds * 1.5));
        float density = smoothstep(0.35, 0.85, clouds * 0.7 + detail * 0.5) * (0.35 + 0.65 * band);
        vec3 colour = mix(firstTint, secondTint, smoothstep(0.3, 0.7, detail));
        float milkyWay = exp(-pow(direction.y * 5.5 - 0.6 * direction.z, 2.0)) * (0.5 + 0.5 * detail);
        vec3 milkyColour = vec3(0.10, 0.11, 0.14) * milkyWay;
        gl_FragColor = vec4(colour * density * strength + milkyColour * 0.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const nebula = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), nebulaMaterial);
  nebula.renderOrder = -10;
  nebula.frustumCulled = false;

  // The far Sun's glow: an additive sprite on the sky in the Sun's
  // direction. Near the Sun the body itself (and its corona) takes over.
  const sunTexture = makeGlowTexture(THREE, [
    [0, "rgba(255,250,236,1)"],
    [0.06, "rgba(255,236,190,0.9)"],
    [0.2, "rgba(255,196,120,0.3)"],
    [0.55, "rgba(255,150,80,0.06)"],
    [1, "rgba(255,140,70,0)"],
  ]);
  ownedTextures.push(sunTexture);
  const sunGlowMaterial = new THREE.SpriteMaterial({ map: sunTexture, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false });
  const sunGlow = new THREE.Sprite(sunGlowMaterial);
  sunGlow.renderOrder = -8;
  sunGlow.frustumCulled = false;

  group.add(nebula);
  group.add(stars);
  group.add(sunGlow);

  const toSun = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const cameraForward = new THREE.Vector3();

  return {
    group,
    // Keeps the dome centred on the camera and the Sun's glow in the right
    // direction and size: about 12 times the Sun's apparent size, fading in
    // only once the Sun is far enough to look like a star.
    follow(camera, sunCentre, elapsedSeconds) {
      group.position.copy(camera.position);
      toSun.subVectors(sunCentre, camera.position);
      const sunDistance = toSun.length();
      toSun.normalize();
      sunGlow.position.copy(toSun).multiplyScalar(SKY_RADIUS * 0.8);
      const apparent = SUN_RADIUS / Math.max(sunDistance, 1);
      const glowSize = SKY_RADIUS * 0.8 * Math.min(0.5, Math.max(0.02, apparent * 10));
      sunGlow.scale.setScalar(glowSize);
      sunGlowMaterial.opacity = smoothStep(260, 520, sunDistance) * 0.9;
      starMaterial.uniforms.time.value = elapsedSeconds;
      group.updateMatrixWorld(true);
    },
    setNebula(first, second, strength) {
      nebulaMaterial.uniforms.firstTint.value.copy(first);
      nebulaMaterial.uniforms.secondTint.value.copy(second);
      nebulaMaterial.uniforms.strength.value = strength;
    },
    setTwinkle(amount) {
      starMaterial.uniforms.twinkle.value = amount;
    },
    // How much of the view the Sun's disc and inner corona cover, 0 to
    // about 1. Drives the exposure dip through the sun-dive.
    sunScreenFraction(camera, sunCentre, sunRadius) {
      toSun.subVectors(sunCentre, camera.position);
      const sunDistance = Math.max(toSun.length(), sunRadius * 1.01);
      camera.getWorldDirection(cameraForward);
      const facing = toSun.normalize().dot(cameraForward);
      if (facing < -0.2) {
        return 0;
      }
      const angularRadius = Math.asin(Math.min(1, (sunRadius * 1.8) / sunDistance));
      const viewHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      let fraction = Math.min(1, (angularRadius / viewHalf) * (angularRadius / viewHalf));
      // Fade the effect as the Sun leaves the frame.
      projected.copy(sunCentre).project(camera);
      const edge = Math.max(Math.abs(projected.x), Math.abs(projected.y));
      fraction = fraction * (1 - smoothStep(1 + angularRadius / viewHalf * 0.5, 1.6 + angularRadius / viewHalf, edge));
      if (facing < 0) {
        fraction = fraction * (1 + facing * 5);
      }
      return Math.max(0, fraction);
    },
  };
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
      return beyondFraming(THREE, pose, leg.beyond);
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

// The Dreadnaught stop's point: in Saturn's ring plane frame, at ring
// radius 2.05 Saturn radii (over the A ring) on the side facing Europa, 2.5
// units above the ring's lit face (SPEC-3D 1.3). No hull or structure is
// drawn there: only the rings, Saturn and a haze.
function dreadnaughtPoint(THREE, saturn, europa) {
  const ringNormal = saturnRingNormal(THREE);
  const toward = new THREE.Vector3().subVectors(europa.centre, saturn.centre).normalize();
  toward.addScaledVector(ringNormal, -toward.dot(ringNormal)).normalize();
  // The lit face is the side the Sun is on.
  const sunSide = Math.sign(new THREE.Vector3().fromArray(SUN_CENTRE).sub(saturn.centre).dot(ringNormal));
  return saturn.centre.clone().addScaledVector(toward, saturn.radius * 3.4).addScaledVector(ringNormal, 2.5 * sunSide);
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
//   sun / field / open / rings: see ROUTE_LAYOUT.
function restFraming(THREE, place, pose, fov, viewHeight) {
  if (place.framing === "body") {
    return bodyFraming(THREE, place.body, pose, fov, viewHeight, 0.7);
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

// The Dreadnaught stop: the ship waits just outside the rings' outer edge
// (3.4 radii out) and the camera hangs about 5 units over the ring plane on
// its lit side, looking toward Saturn's lit limb and a little down at the
// ship, so the globe takes about two thirds of the view with the rings
// sweeping across it.
function ringFraming(THREE, saturn, pose) {
  const ringNormal = saturnRingNormal(THREE);
  const sunSide = Math.sign(new THREE.Vector3().fromArray(SUN_CENTRE).sub(saturn.centre).dot(ringNormal));
  ringNormal.multiplyScalar(sunSide);
  const sunDirection = new THREE.Vector3().fromArray(SUN_CENTRE).sub(saturn.centre).normalize();
  const limb = saturn.centre.clone().addScaledVector(sunDirection, saturn.radius * 0.55);
  const forward = limb.clone().sub(pose.position).normalize();
  const right = forward.clone().cross(ringNormal).normalize();
  const camera = pose.position.clone().addScaledVector(forward, -9).addScaledVector(right, -2.2);
  // Hold the camera about 5 units above the ring plane.
  const cameraHeight = camera.clone().sub(saturn.centre).dot(ringNormal);
  camera.addScaledVector(ringNormal, 5 - cameraHeight);
  const look = lookBetween(THREE, camera, saturn.centre.clone().lerp(limb, 0.5), pose.position, 0.3);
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
  return {
    sun: gradeSettings.sun,
    sunColour: new THREE.Color(gradeSettings.sunColour),
    exposure: gradeSettings.exposure,
    fillSky: new THREE.Color(gradeSettings.fillSky),
    fillGround: new THREE.Color(gradeSettings.fillGround),
    fill: gradeSettings.fill,
    rim: new THREE.Color(gradeSettings.rim),
    rimStrength: gradeSettings.rimStrength,
    rimSecond: new THREE.Color(gradeSettings.rimSecond),
    rimSecondStrength: gradeSettings.rimSecondStrength,
    nebulaFirst: new THREE.Color(gradeSettings.nebula[0]),
    nebulaSecond: new THREE.Color(gradeSettings.nebula[1]),
    nebulaStrength: gradeSettings.nebulaStrength,
  };
}

// Mixes two grades; `blend` 0 is all `first`, 1 is all `second`.
function blendGrades(THREE, first, second, blend) {
  return {
    sun: lerp(first.sun, second.sun, blend),
    sunColour: first.sunColour.clone().lerp(second.sunColour, blend),
    exposure: lerp(first.exposure, second.exposure, blend),
    fillSky: first.fillSky.clone().lerp(second.fillSky, blend),
    fillGround: first.fillGround.clone().lerp(second.fillGround, blend),
    fill: lerp(first.fill, second.fill, blend),
    rim: first.rim.clone().lerp(second.rim, blend),
    rimStrength: lerp(first.rimStrength, second.rimStrength, blend),
    rimSecond: first.rimSecond.clone().lerp(second.rimSecond, blend),
    rimSecondStrength: lerp(first.rimSecondStrength, second.rimSecondStrength, blend),
    nebulaFirst: first.nebulaFirst.clone().lerp(second.nebulaFirst, blend),
    nebulaSecond: first.nebulaSecond.clone().lerp(second.nebulaSecond, blend),
    nebulaStrength: lerp(first.nebulaStrength, second.nebulaStrength, blend),
  };
}

/* The bodies: built near the ship, freed far behind or far ahead. */

// Keeps the planets, moons and fields from destinillion-bodies.js in the
// scene, but only those near the ship (SPEC-3D 8, texture residency): bodies
// whose places lie within [distance - RESIDENT_BEHIND, distance +
// RESIDENT_AHEAD], plus their backdrops, plus the Sun. Each is placed at its
// world centre and scaled to its world radius. Bodies far from the camera
// are hidden (draw distance).
function createBodyKeeper(THREE, scene, route, settings, quality, renderer, startsReduced, onReady) {
  const knownIds = new Set(BODY_IDS);
  const entries = {};
  let isDisposed = false;
  let isOverview = false;
  let isReducedMotion = startsReduced;
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  let anisotropy = quality.anisotropy;
  if (anisotropy > maxAnisotropy) {
    anisotropy = maxAnisotropy;
  }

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

  // The world body keys that should be built for a ship at `distance`,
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

  // Set when the frame rate stays low at the smallest drawing buffer: bodies
  // built from then on use low detail.
  let isDetailLowered = false;

  // compileAsync needs a camera; any will do for compiling.
  const warmUpCamera = new THREE.PerspectiveCamera();

  // Builds one body and places it. Resolves when it is in the scene (or
  // failed: the game never depends on a body).
  async function build(worldBody) {
    const id = bodyIdOf(worldBody);
    const entry = { worldBody, id, holder: null, body: null, isReady: false, isFailed: false, promise: null, baseScale: 1, extentScale: 1 };
    entries[worldBody.key] = entry;
    if (id === null) {
      entry.isFailed = true;
      return entry;
    }
    try {
      let bodyQuality = settings.quality;
      if (isDetailLowered) {
        bodyQuality = "low";
      }
      const body = await createBody(THREE, id, { quality: bodyQuality, textureBase: settings.textureBase, anisotropy, reducedMotion: isReducedMotion });
      if (isDisposed || entries[worldBody.key] !== entry) {
        disposeBody(body);
        return entry;
      }
      const holder = new THREE.Group();
      holder.name = `body-${worldBody.key}`;
      holder.position.fromArray(worldBody.centre);
      let bodyRadius = Number(body.radius);
      if (!Number.isFinite(bodyRadius) || bodyRadius <= 0) {
        bodyRadius = 1;
      }
      entry.baseScale = worldBody.radius / bodyRadius;
      entry.extentScale = 1;
      if (Number.isFinite(Number(body.extent)) && Number(body.extent) > bodyRadius) {
        entry.extentScale = Number(body.extent) / bodyRadius;
      }
      holder.scale.setScalar(entry.baseScale);
      holder.add(body.group);
      keepAdditiveLayersUnlifted(THREE, body.group);
      faceTheRoute(THREE, holder, body, worldBody, route);
      // Compile its shaders off the frame (in parallel where the browser
      // can), so a body joining the scene mid-flight never stalls a frame.
      try {
        await renderer.compileAsync(holder, warmUpCamera, scene);
      } catch (error) {
        console.warn(`[journey] shader warm-up for "${worldBody.key}" failed`, error);
      }
      if (isDisposed || entries[worldBody.key] !== entry) {
        disposeBody(body);
        return entry;
      }
      // Upload its maps now too, rather than on the frame it comes into view.
      holder.traverse((object) => {
        forEachTexture(object, (texture) => {
          renderer.initTexture(texture);
        });
      });
      scene.add(holder);
      holder.updateMatrixWorld(true);
      pointTheLights(THREE, body, holder, worldBody);
      callBody(body, "setReducedMotion", isReducedMotion);
      if (worldBody.isField) {
        clearPathThroughField(THREE, holder, route, worldBody.radius);
      }
      entry.holder = holder;
      entry.body = body;
      entry.isReady = true;
      onReady();
    } catch (error) {
      console.warn(`[journey] body "${worldBody.key}" could not be built`, error);
      entry.isFailed = true;
    }
    return entry;
  }

  // Frees a body's GPU memory and removes it.
  function release(entry) {
    delete entries[entry.worldBody.key];
    if (entry.holder !== null) {
      scene.remove(entry.holder);
    }
    if (entry.body !== null) {
      disposeBody(entry.body);
    }
  }

  // Calls the body's own dispose (it frees its geometry, materials and its
  // share of the cached maps; other bodies may still use the same maps, so
  // nothing more is freed here).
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
    const waiters = standIns.waiters;
    standIns.waiters = [];
    for (const wake of waiters) {
      wake();
    }
  }

  // The file name of a planet's map at this quality (the same file the real
  // body loads, so it is already in the browser's cache), or "" if none.
  function standInFileFor(name) {
    for (const fileName of mapFilesFor(settings.quality)) {
      if (fileName.startsWith(`${name}_`) && /^[0-9]/.test(fileName.slice(name.length + 1))) {
        return fileName;
      }
    }
    return "";
  }

  // Loads a map file and draws it small on a canvas. Resolves with the canvas,
  // or with null when the picture does not load (the sphere keeps its colour).
  function loadStandInCanvas(fileName) {
    return new Promise((resolve) => {
      const image = new Image();
      const giveUpTimer = setTimeout(() => {
        image.onload = null;
        image.onerror = null;
        resolve(null);
      }, READY_TIMEOUT_MILLISECONDS);
      image.onload = () => {
        clearTimeout(giveUpTimer);
        try {
          const canvas = document.createElement("canvas");
          canvas.width = STAND_IN_MAP_WIDTH;
          canvas.height = STAND_IN_MAP_HEIGHT;
          canvas.getContext("2d").drawImage(image, 0, 0, STAND_IN_MAP_WIDTH, STAND_IN_MAP_HEIGHT);
          resolve(canvas);
        } catch (error) {
          resolve(null);
        }
      };
      image.onerror = () => {
        clearTimeout(giveUpTimer);
        resolve(null);
      };
      image.src = settings.textureBase + fileName;
    });
  }

  // Builds one stand-in sphere (with Saturn's rings where they belong),
  // compiles its shader and uploads its map, and keeps it for the finish
  // shot. It is not in the scene until the finish shot asks (setOverview).
  async function buildStandIn(worldBody, look) {
    if (standIns.geometry === null) {
      standIns.geometry = new THREE.SphereGeometry(1, 24, 16);
    }
    const material = new THREE.MeshStandardMaterial({ color: look.colour, roughness: 1, metalness: 0, emissive: look.colour, emissiveIntensity: 0.3 });
    let texture = null;
    const mapFile = standInFileFor(look.map);
    if (mapFile !== "") {
      const canvas = await loadStandInCanvas(mapFile);
      if (canvas !== null) {
        texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
        material.emissiveMap = texture;
        material.color.set("#ffffff");
        material.emissive.set("#ffffff");
      }
    }
    if (isDisposed) {
      material.dispose();
      if (texture !== null) {
        texture.dispose();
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
      const ringMaterial = new THREE.MeshStandardMaterial({ color: "#cbb98a", roughness: 1, metalness: 0, emissive: "#cbb98a", emissiveIntensity: 0.3, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.2, 48), ringMaterial);
      ring.rotation.x = -Math.PI / 2 + THREE.MathUtils.degToRad(SATURN_TILT_DEGREES);
      mesh.add(ring);
    }
    standIns.group.add(mesh);
    standIns.meshes.push(mesh);
    try {
      await renderer.compileAsync(mesh, warmUpCamera, scene);
    } catch (error) {
      console.warn(`[journey] shader warm-up for the "${worldBody.key}" stand-in failed`, error);
    }
    if (!isDisposed && texture !== null) {
      renderer.initTexture(texture);
    }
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
  // real body is built.
  function placeStandIns() {
    for (const mesh of standIns.meshes) {
      const entry = entries[mesh.userData.worldBody.key];
      let hasRealBody = false;
      if (entry !== undefined && entry.isReady) {
        hasRealBody = true;
      }
      mesh.visible = !hasRealBody;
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
    // Makes every body built from now on use low detail.
    lowerDetail() {
      isDetailLowered = true;
    },
    // Builds the bodies wanted at `distance` and frees the ones no longer
    // wanted. Resolves when the wanted ones are ready (or failed).
    // Starts building the bodies wanted at `distance` (looking `ahead`,
    // optional) without letting go of any: the current place stays drawn
    // until the next request.
    prefetch(distance, ahead) {
      if (isDisposed) {
        return;
      }
      const wanted = wantedKeys(distance, ahead);
      for (const worldBody of WORLD_BODIES) {
        if (wanted.has(worldBody.key) && entries[worldBody.key] === undefined) {
          const promise = build(worldBody);
          entries[worldBody.key].promise = promise;
        }
      }
    },
    request(distance) {
      if (isDisposed) {
        return Promise.resolve();
      }
      const wanted = wantedKeys(distance);
      if (isOverview) {
        for (const worldBody of WORLD_BODIES) {
          if (entries[worldBody.key] !== undefined) {
            wanted.add(worldBody.key);
          }
        }
      }
      const waits = [];
      for (const worldBody of WORLD_BODIES) {
        const entry = entries[worldBody.key];
        if (wanted.has(worldBody.key)) {
          if (entry === undefined) {
            const promise = build(worldBody);
            entries[worldBody.key].promise = promise;
            waits.push(promise);
          } else if (entry.promise !== null) {
            waits.push(entry.promise);
          }
        } else if (entry !== undefined && (entry.isReady || entry.isFailed)) {
          release(entry);
        }
      }
      return Promise.all(waits).then(() => {
        return undefined;
      });
    },
    // Moves the bodies on (spin, drifting clouds), fades the sky layers
    // and haze that belong to one stretch of the route, and hides bodies
    // too far from the camera to matter.
    update(distance, camera, elapsedSeconds, isMoving) {
      for (const key of Object.keys(entries)) {
        const entry = entries[key];
        if (!entry.isReady) {
          continue;
        }
        let presence = presenceAt(entry.worldBody.key, distance);
        if (isOverview) {
          presence = 0;
        }
        callBody(entry.body, "setPresence", presence);
        if (entry.worldBody.key === "titan") {
          // Titan's haze turns from the real amber to Destiny's teal-grey
          // overcast as the ship arrives.
          callBody(entry.body, "setApproach", 1 - smoothStep(120, 420, Math.abs(distance - 3500)));
        }
        const away = camera.position.distanceTo(entry.holder.position) - entry.worldBody.radius * entry.extentScale;
        let limit = DRAW_DISTANCE;
        if (entry.worldBody.isGiant) {
          limit = GIANT_DRAW_DISTANCE;
        }
        if (entry.worldBody.key === "sun" || isOverview) {
          limit = Infinity;
        }
        entry.holder.visible = away < limit;
        if (isMoving && entry.holder.visible && typeof entry.body.update === "function") {
          entry.body.update(elapsedSeconds);
        }
      }
      if (isOverview) {
        placeStandIns();
      }
    },
    // The finish shot keeps every built body and draws them at any range,
    // and adds a stand-in sphere for each planet that is no longer built.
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
      for (const key of Object.keys(entries)) {
        if (entries[key].isReady) {
          callBody(entries[key].body, "setReducedMotion", flag);
        }
      }
    },
    // Scales bodies up so each is at least `minimumPixels` tall on screen
    // (the finish shot: far planets stay visible). 0 restores them.
    clampToPixels(camera, viewHeight, minimumPixels) {
      for (const key of Object.keys(entries)) {
        const entry = entries[key];
        if (!entry.isReady) {
          continue;
        }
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
    // After a context restore: images upload again by themselves, but
    // canvas or data textures inside bodies need a nudge.
    markTexturesForUpload() {
      for (const mesh of standIns.meshes) {
        if (mesh.userData.texture !== null) {
          mesh.userData.texture.needsUpdate = true;
        }
      }
      for (const key of Object.keys(entries)) {
        const entry = entries[key];
        if (entry.holder === null) {
          continue;
        }
        entry.holder.traverse((object) => {
          forEachTexture(object, (texture) => {
            if (texture.isCanvasTexture || texture.isDataTexture) {
              texture.needsUpdate = true;
            }
          });
        });
      }
    },
    residentKeys() {
      return Object.keys(entries).filter((key) => {
        return entries[key].isReady;
      });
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
      }
      standIns.meshes = [];
      if (standIns.geometry !== null) {
        standIns.geometry.dispose();
      }
      finishStandIns();
      for (const key of Object.keys(entries)) {
        release(entries[key]);
      }
    },
  };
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
// centre) and, at Io and Europa, its warm bounce light at Jupiter.
function pointTheLights(THREE, body, holder, worldBody) {
  const centre = new THREE.Vector3().fromArray(worldBody.centre);
  const toSun = new THREE.Vector3().fromArray(SUN_CENTRE).sub(centre).normalize();
  callBody(body, "setSunDirection", toSun);
  if (worldBody.key === "io" || worldBody.key === "europa") {
    const jupiter = WORLD_BODIES.find((entry) => {
      return entry.key === "jupiter";
    });
    const toJupiter = new THREE.Vector3().fromArray(jupiter.centre).sub(centre).normalize();
    callBody(body, "setFillDirection", toJupiter);
  }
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

/* The ship: our own small courier, built from simple shapes. */

// Builds the player's ship, about 1.6 units long, nose along +z. It is an
// original design (a blunt arrowhead hull pressed into a low wedge, a raised
// canopy, short swept-back delta wings and two engine pods), not a copy of
// any ship in Destiny: no forward-swept split wings, no outrigger booms, no
// ring hull. Returns the group, the two nozzle points for the contrails and
// controls for the flame, glow, accent colour and rim light.
function buildShip(THREE, accentColor, ownedTextures) {
  const group = new THREE.Group();
  group.name = "ship";

  // The coloured rim light lives in the ship's materials (not a scene
  // light), so it lights the ship's edges without lighting planets' night
  // sides. Shared by every lit part of the ship.
  const rimUniforms = {
    rimColour: { value: new THREE.Color("#8ec5ff") },
    rimStrength: { value: 0.4 },
    rimDirection: { value: new THREE.Vector3(0, 1, 0) },
    rimSecondColour: { value: new THREE.Color("#000000") },
    rimSecondStrength: { value: 0 },
  };
  // Adds the rim term to a standard material's emissive light: brightest
  // where the surface turns away from the camera and faces the rim
  // direction (in view space).
  function addRim(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.rimColour = rimUniforms.rimColour;
      shader.uniforms.rimStrength = rimUniforms.rimStrength;
      shader.uniforms.rimDirection = rimUniforms.rimDirection;
      shader.uniforms.rimSecondColour = rimUniforms.rimSecondColour;
      shader.uniforms.rimSecondStrength = rimUniforms.rimSecondStrength;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 rimColour;\nuniform float rimStrength;\nuniform vec3 rimDirection;\nuniform vec3 rimSecondColour;\nuniform float rimSecondStrength;"
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float rimEdge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.2);
          float rimFacing = 0.3 + 0.7 * saturate(dot(normal, rimDirection));
          float rimTop = 0.4 + 0.6 * saturate(normal.y);
          totalEmissiveRadiance += rimColour * rimStrength * rimEdge * rimFacing * 1.6;
          totalEmissiveRadiance += rimSecondColour * rimSecondStrength * rimEdge * rimTop * 1.4;`
        );
    };
    material.customProgramCacheKey = () => {
      return "destinillion-ship-rim";
    };
    return material;
  }

  const hullMaterial = addRim(new THREE.MeshStandardMaterial({ color: 0xd5dcea, metalness: 0.3, roughness: 0.42 }));
  const darkMaterial = addRim(new THREE.MeshStandardMaterial({ color: 0x4a5468, metalness: 0.35, roughness: 0.55 }));
  const rimEdgeMaterial = new THREE.MeshStandardMaterial({ color: 0x1a2030, metalness: 0.2, roughness: 0.6 });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.55,
    metalness: 0.2,
    roughness: 0.25,
  });

  // The hull: a four-sided cone turned so its sides are flat, laid nose
  // forward (+z) and pressed into a low wedge.
  const hullGeometry = new THREE.ConeGeometry(0.34, 1.6, 4, 1);
  hullGeometry.rotateY(Math.PI / 4);
  hullGeometry.rotateX(Math.PI / 2);
  hullGeometry.scale(1, 0.42, 1);
  hullGeometry.computeVertexNormals();
  group.add(new THREE.Mesh(hullGeometry, hullMaterial));

  // A raised spine behind the canopy, in the dark trim.
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.6), darkMaterial);
  spine.position.set(0, 0.08, -0.4);
  group.add(spine);

  // The canopy: a squashed half-sphere in the accent colour, set forward,
  // with a dark rim so even a white accent reads against the hull and stars.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), accentMaterial);
  canopy.scale.set(0.75, 0.65, 1.8);
  canopy.position.set(0, 0.035, 0.02);
  group.add(canopy);
  const canopyRimGeometry = new THREE.TorusGeometry(0.16, 0.014, 6, 28);
  canopyRimGeometry.rotateX(Math.PI / 2);
  const canopyRim = new THREE.Mesh(canopyRimGeometry, rimEdgeMaterial);
  canopyRim.scale.set(0.75, 1, 1.8);
  canopyRim.position.set(0, 0.038, 0.02);
  group.add(canopyRim);

  // The wings: thin swept-back deltas whose roots sit inside the hull, so
  // they never float free of it, with an accent stripe near each tip and a
  // fairing at the root.
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.1, 0.12);
  wingShape.lineTo(0.82, -0.5);
  wingShape.lineTo(0.82, -0.68);
  wingShape.lineTo(0.1, -0.62);
  wingShape.lineTo(0.1, 0.12);
  const wingGeometry = new THREE.ExtrudeGeometry(wingShape, { depth: 0.035, bevelEnabled: false });
  // The shape is drawn in (x, forward); turn it so forward is +z and the
  // thickness is vertical, centred on y = -0.04.
  wingGeometry.rotateX(Math.PI / 2);
  wingGeometry.translate(0, -0.04 + 0.0175, 0);
  wingGeometry.computeVertexNormals();
  for (const sideSign of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeometry, hullMaterial);
    wing.scale.set(sideSign, 1, 1);
    group.add(wing);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.2), accentMaterial);
    stripe.position.set(sideSign * 0.74, -0.04, -0.56);
    group.add(stripe);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.5), hullMaterial);
    fairing.position.set(sideSign * 0.14, -0.03, -0.3);
    group.add(fairing);
  }

  // The engine pods: short cylinders at the wing roots, with a glowing
  // nozzle disc, a round flame glow and an open-cone plume behind each.
  const flameTexture = makeGlowTexture(THREE, [
    [0, "rgba(255,255,255,1)"],
    [0.15, "rgba(255,230,170,0.95)"],
    [0.4, "rgba(255,140,70,0.45)"],
    [1, "rgba(255,90,40,0)"],
  ]);
  ownedTextures.push(flameTexture);
  const nozzleMaterial = new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false });
  // The plume: an open cone pointing back from each nozzle, hot at the
  // nozzle and fading along its length. Its length follows the throttle.
  const plumeGeometry = new THREE.CylinderGeometry(0.075, 0.01, 1, 12, 1, true);
  plumeGeometry.translate(0, -0.5, 0);
  plumeGeometry.rotateX(Math.PI / 2);
  const plumeMaterial = new THREE.ShaderMaterial({
    uniforms: { heat: { value: 1 } },
    vertexShader: `
      varying float along;
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      void main() {
        along = clamp(-position.z, 0.0, 1.0);
        viewNormal = normalize(normalMatrix * normal);
        vec4 placed = modelViewMatrix * vec4(position, 1.0);
        viewPosition = placed.xyz;
        gl_Position = projectionMatrix * placed;
      }`,
    fragmentShader: `
      uniform float heat;
      varying float along;
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      void main() {
        float facing = abs(dot(normalize(viewNormal), normalize(-viewPosition)));
        float core = pow(facing, 1.5);
        float fade = pow(1.0 - along, 1.6);
        vec3 hot = mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.95, 0.85), core * (1.0 - along));
        gl_FragColor = vec4(hot * fade * core * heat * 1.2, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const flameMaterial = new THREE.SpriteMaterial({ map: flameTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  // The tier glow: a soft coloured halo at the nozzles for uncommon and up.
  const glowMaterial = new THREE.SpriteMaterial({ map: flameTexture, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false });
  const plumes = [];
  const flames = [];
  const nozzles = [];
  const glows = [];
  for (const sideSign of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.62, 12), darkMaterial);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sideSign * 0.25, -0.01, -0.5);
    group.add(pod);
    const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), nozzleMaterial);
    nozzle.position.set(sideSign * 0.25, -0.01, -0.815);
    nozzle.rotation.y = Math.PI;
    group.add(nozzle);
    nozzles.push(nozzle);
    const flame = new THREE.Sprite(flameMaterial);
    flame.position.set(sideSign * 0.25, -0.01, -0.86);
    group.add(flame);
    flames.push(flame);
    const plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
    plume.position.set(sideSign * 0.25, -0.01, -0.82);
    group.add(plume);
    plumes.push(plume);
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.set(sideSign * 0.25, -0.01, -0.95);
    glow.scale.setScalar(0.7);
    group.add(glow);
    glows.push(glow);
  }

  // A small tail fin on top, in the dark trim.
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.32), darkMaterial);
  fin.position.set(0, 0.13, -0.5);
  fin.rotation.x = -0.35;
  group.add(fin);

  let glowTarget = 0;
  const viewDirection = new THREE.Vector3();

  return {
    group,
    leftNozzle: nozzles[0],
    rightNozzle: nozzles[1],
    // Sizes the flames for `throttle` (0 off, 0.35 idle, 1 and up full
    // burn). The flicker is a smooth wobble, never a flash, and is off when
    // `isSteady`.
    setThrottle(throttle, elapsedSeconds, isSteady) {
      let flicker = 1;
      if (!isSteady) {
        flicker = 1 + 0.07 * Math.sin(elapsedSeconds * 31) + 0.04 * Math.sin(elapsedSeconds * 47);
      }
      const burn = Math.min(1.6, throttle);
      const size = (0.1 + 0.28 * burn) * flicker;
      for (const flame of flames) {
        flame.scale.setScalar(size);
        flame.visible = throttle > 0.01;
      }
      flameMaterial.opacity = Math.min(1, throttle * 1.6);
      for (const plume of plumes) {
        plume.scale.set(1, 1, Math.max(0.01, (0.15 + 0.75 * burn) * flicker));
        plume.visible = throttle > 0.01;
      }
      plumeMaterial.uniforms.heat.value = Math.min(1, 0.3 + throttle);
      const heat = Math.min(1, throttle);
      nozzleMaterial.color.setRGB(0.3 + 0.7 * heat, 0.26 + 0.6 * heat, 0.22 + 0.42 * heat);
      glowMaterial.opacity = glowTarget * Math.min(1, Math.max(0, throttle - 0.4)) * 0.6;
      for (const glow of glows) {
        glow.visible = glowMaterial.opacity > 0.01;
      }
    },
    // The tier glow at the nozzles (uncommon and up), in `colour`.
    setGlow(isOn, colour) {
      if (isOn) {
        glowTarget = 1;
      } else {
        glowTarget = 0;
      }
      glowMaterial.color.copy(colour);
    },
    setAccentColor(colour) {
      accentMaterial.color.set(colour);
      accentMaterial.emissive.set(colour);
    },
    // The coloured rim light, from `worldDirection`, turned into the
    // camera's view space for the shader.
    setRim(colour, strength, secondColour, secondStrength, worldDirection, camera) {
      rimUniforms.rimColour.value.copy(colour);
      rimUniforms.rimStrength.value = strength;
      rimUniforms.rimSecondColour.value.copy(secondColour);
      rimUniforms.rimSecondStrength.value = secondStrength;
      viewDirection.copy(worldDirection).transformDirection(camera.matrixWorldInverse);
      rimUniforms.rimDirection.value.copy(viewDirection);
    },
  };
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
function buildSparkles(THREE, ownedTextures) {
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

// Builds the overlay drawn over the overview at the end of a run: each
// flight's leg as a tube in its tier's colour, a faint line for the rest of
// the route, a glowing dot at every place (so far worlds stay findable),
// and a brand-colour marker on the ship. Labels and the numbered markers
// are HTML, placed by the play module with projectStops().
function buildFinishOverlay(THREE, ownedTextures) {
  const group = new THREE.Group();
  group.visible = false;
  const dotTexture = makeGlowTexture(THREE, [
    [0, "rgba(255,255,255,1)"],
    [0.3, "rgba(255,255,255,0.7)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  ownedTextures.push(dotTexture);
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

  // The material of a glowing dot.
  function makeDotMaterial() {
    return new THREE.SpriteMaterial({ map: dotTexture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false });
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
      for (const node of route.places) {
        let where = node.point;
        if (node.body !== null && node.framing === "body") {
          where = node.body.centre;
        }
        const dot = new THREE.Sprite(makeDotMaterial());
        dot.position.copy(where);
        // About 7 px across in the phone band; places not reached yet dimmer.
        dot.scale.setScalar(0.05);
        dot.userData.isDot = true;
        dot.userData.peakOpacity = 0.9;
        if (node.distance > finalDistance) {
          dot.userData.peakOpacity = 0.35;
        }
        group.add(dot);
        const stop = STOPS.find((entry) => {
          return entry.id === node.id;
        });
        if (stop !== undefined) {
          overviewPlaces.push({ id: stop.id, title: stop.title, point: where.clone() });
        }
      }
      const shipMarker = new THREE.Sprite(makeDotMaterial());
      shipMarker.position.copy(route.poseAt(finalDistance).position);
      shipMarker.scale.setScalar(0.09);
      shipMarker.userData.isDot = true;
      shipMarker.userData.peakOpacity = 1;
      group.add(shipMarker);
      return { position: fit.position, quaternion: fit.quaternion, fov: fit.fov, far: fit.far };
    },
    // Fits the overview camera again for a view of another shape (the
    // phone turned, the keyboard closed). Returns the new camera numbers.
    refit(aspect) {
      const fit = fitCamera(fitPoints, aspect);
      return { position: fit.position, quaternion: fit.quaternion, fov: fit.fov, far: fit.far };
    },
    // Compiles the overlay's two shaders and uploads the dot picture ahead
    // of time, with a tiny tube and dot that are kept until dispose().
    async warm(renderer, camera, targetScene) {
      if (warmGroup !== null) {
        return;
      }
      warmGroup = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1)]);
      warmGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 2, 0.1, 3, false), makeTubeMaterial(0xffffff, 0)));
      warmGroup.add(new THREE.Sprite(makeDotMaterial()));
      await renderer.compileAsync(warmGroup, camera, targetScene);
      renderer.initTexture(dotTexture);
    },
    // Fades the overlay in with the crane (`progress` 0 to 1). The faint
    // line for the rest of the route fades in with it too, so it never
    // shows as a wide grey band at the start.
    show(progress) {
      group.visible = true;
      for (const child of group.children) {
        if (child.userData.isLeg === true) {
          child.material.opacity = progress;
        } else if (child.userData.isFaint === true) {
          child.material.opacity = FAINT_ROUTE_OPACITY * progress;
        } else if (child.userData.isDot === true) {
          child.material.opacity = child.userData.peakOpacity * progress;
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

// A soft round glow drawn on a small canvas, for the Sun, flames and dots.
// `stops` is a list of [position 0-1, CSS colour] from the centre out.
function makeGlowTexture(THREE, stops) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const stop of stops) {
    gradient.addColorStop(stop[0], stop[1]);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Marks every additive material under `root` so the grade's black lift
// skips it (see patchToneMapping): an additive layer that is nearly black
// must add nearly nothing, not a flat grey.
function keepAdditiveLayersUnlifted(THREE, root) {
  root.traverse((object) => {
    forEachMaterial(object, (material) => {
      let isAdditive = material.blending === THREE.AdditiveBlending;
      if (material.blending === THREE.CustomBlending && material.blendDst === THREE.OneFactor) {
        isAdditive = true;
      }
      if (!isAdditive) {
        return;
      }
      if (material.defines === undefined || material.defines === null) {
        material.defines = {};
      }
      if (material.defines.DESTINILLION_NO_LIFT === undefined) {
        material.defines.DESTINILLION_NO_LIFT = "";
        material.needsUpdate = true;
      }
    });
  });
}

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
