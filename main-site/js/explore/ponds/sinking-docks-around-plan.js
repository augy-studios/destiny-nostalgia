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
export const POELRUITER_DECK = 27;
export const DEVERLOPER_DECK = 39;
export const ORANGE_DECK = 25;
export const TEAL_DECK = 21;
export const PUMP_DECK = 19;
// The dark hall you come through, and the open deck of loose plates you arrive on.
export const PARKING_DECK = 25.5;
export const START_DECK = 27.2;

// Where the rigs that stand aslant have their middles, and how far round they are
// turned (radians, from +x toward +z).
export const START_RIG = { x: 8, z: 59, turn: 0.5 };
export const DEVERLOPER_RIG = { x: 30, z: -67, turn: 0.518 };
export const POELRUITER_RIG = { x: -4, z: -196, turn: 0.4 };

// The cross pipes hang above the highest calm crest.
export const PIPE_HEIGHT = 9.1;

// The great swells: heading, metres from crest to crest, metres above the middle.
// Rain and storms make them higher, but only by as much as MOST_WAVE_SCALE allows.
export const SWELLS = [[0.86, 0.5, 92, 3], [0.36, 0.93, 51, 1.15], [-0.5, 0.86, 24, 0.4]];
export const MOST_WAVE_SCALE = 1.3;

// Which box the shade map and the tops of the solid things cover.
export const BOX = { fromX: -250, toX: 230, fromZ: -330, toZ: 150 };

// The way to the light: high in the south-east, behind torn cloud.
export const SUN_WAY = [0.45, 0.72, 0.53];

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

// The part of the map a place is in, for what isn't put into the part of a rig: what
// stands apart is drawn apart.
export function partOf(x, z) {
  if (z < -205) {
    return "north";
  }
  return "home";
}
