// The quality levels of Destinillion's worlds: how much detail each level
// draws. Every world module in this folder is handed one of these levels and picks its
// files and shader steps from it, so nothing about quality is decided anywhere
// else. Which size of each map is loaded is settled in space/map-plan.js.

// Per level:
//   segments        slices round a sphere's hull (the edge itself is worked out
//                   per pixel, so it is round at every level)
//   octaves         layers in the big noise function, fbm()
//   fineOctaves     layers of fine relief added close up, 0 for none
//   airSteps        samples along a line of sight through an atmosphere
//   shadowSteps     samples toward the Sun for relief shadows, 0 for none
const QUALITY_LEVELS = {
  ultra: { segments: 96, octaves: 6, fineOctaves: 5, airSteps: 12, shadowSteps: 10 },
  high: { segments: 80, octaves: 5, fineOctaves: 4, airSteps: 8, shadowSteps: 6 },
  medium: { segments: 64, octaves: 4, fineOctaves: 2, airSteps: 5, shadowSteps: 0 },
  low: { segments: 48, octaves: 3, fineOctaves: 0, airSteps: 3, shadowSteps: 0 },
};

// The settings for a quality name (an unknown one counts as medium), with the name
// itself as `quality` and the map plan (space/map-plan.js) as `plan`.
export function levelFor(quality, plan) {
  let name = quality;
  if (QUALITY_LEVELS[name] === undefined) {
    name = "medium";
  }
  return Object.assign({ quality: name, plan }, QUALITY_LEVELS[name]);
}

// The file name of a map at a level, in the width the plan chose for this device.
// sizedMap("earth-colour", level) gives "earth-colour_2048.webp", for example. Null for
// a map the plan leaves out.
export function sizedMap(name, level) {
  const width = level.plan.widthOf(name);
  if (width === 0) {
    return null;
  }
  return name + "_" + width + ".webp";
}
