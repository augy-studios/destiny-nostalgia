// Explore: the plan of the Sinking Docks on Titan: where each rig stands and how high
// its deck lies, read off pictures of the real place. Metres; the middle of the deck
// you arrive on is at 0, 0, with -z ahead (north) and +x to the right.

// The whole place stands this far up the pond's own z, so that all its water lies
// where scene-water.js counts waves.
export const SHIFT = -340;
export const SEA_LEVEL = -0.2;

// The decks of the rigs.
export const HOME_DECK = 22;
export const KEMPHAAN_DECK = 24;
export const POELRUITER_DECK = 26;
export const ORANGE_DECK = 25;
export const TEAL_DECK = 21;
export const DOCK_DECK = 20;
export const PUMP_DECK = 19;

// The great swells: heading, metres from crest to crest, metres high. Rain and storms
// make them higher (uWaterWaveScale in js/fishing/scene-water.js).
export const SWELLS = [[0.86, 0.5, 66, 1.3], [0.42, 0.91, 37, 0.6], [-0.5, 0.86, 19, 0.22]];

// Which box the shade map and the tops of the solid things cover.
export const BOX = { fromX: -290, toX: 200, fromZ: -240, toZ: 210 };

// The way to the light: high in the west, behind torn cloud.
export const SUN_WAY = [-0.52, 0.72, 0.46];

// The rounded box between two corners, as an outline of [x, z] corners.
export function roundedBox(fromX, fromZ, toX, toZ, radius, steps) {
  const outline = [];
  const middles = [[toX - radius, fromZ + radius, -90], [toX - radius, toZ - radius, 0], [fromX + radius, toZ - radius, 90], [fromX + radius, fromZ + radius, 180]];
  for (const [x, z, start] of middles) {
    for (let step = 0; step <= steps; step += 1) {
      const angle = ((start + (step / steps) * 90) * Math.PI) / 180;
      outline.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
    }
  }
  return outline;
}

// The box between two corners as an outline.
export function plainBox(fromX, fromZ, toX, toZ) {
  return [[fromX, fromZ], [toX, fromZ], [toX, toZ], [fromX, toZ]];
}

// The part of the map a place is in: what stands apart is drawn apart.
export function partOf(x, z) {
  if (Math.abs(x) > 330 || z < -270 || z > 240) {
    return "far";
  }
  if (x > 110) {
    return "east";
  }
  if (z > 42) {
    return "anchor";
  }
  if (x < -200) {
    return "west";
  }
  if (x < -45) {
    if (z < -135) {
      return "orange";
    }
    return "teal";
  }
  if (z < -140) {
    return "poelruiter";
  }
  if (z < -52) {
    return "kemphaan";
  }
  return "home";
}
