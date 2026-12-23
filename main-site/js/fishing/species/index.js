// Fishing: the looks of our own fish, the ones that aren't in Destiny 2. Each
// file here holds a few body shapes ("families") and the recipe of every fish
// that uses them; this file joins them for fish-models.js.
//
// A family is one of these, keyed by its name:
//   { spec }              a lofted body, by the same table as FAMILY_SPECS in
//                         fish-models.js (profile, eye, fins, paired, tail,
//                         barbels), painted from the recipe's colours and patterns
//   { spec, addParts }    the same, and addParts(THREE, kit, parts) adds what
//                         the table can't say, to parts.groups.front or .rear
//   { build }             build(THREE, kit, parts) makes the whole animal
// and may also have
//   isFlat                true for one that lies belly down (a ray, a crab)
//   restTilt, restHeight  how it lies on the bank, when the usual pose doesn't
//                         suit it: its turn about its length (0 is upright,
//                         0.5 leans its back to the viewer) and how high its
//                         middle is, in fish lengths (0.06 if left out)
//   flop(groups, seconds, amount)   its own way to flop, for the rear group;
//                         groups.isTippedBack is true when it lies on its other
//                         side, with +z up instead of -z
// parts is { recipe, spec, palette, groups: { front, rear }, seed }, and kit
// the builders of fish-models.js (SPECIES_KIT there). In build(), a mesh with
// userData.hasRim = true gets the rarity's glow round it, and the rear group
// swings about its own place, so its parts sit relative to that.
//
// A recipe is the same as in FISH_RECIPES (family, colours, patterns, and any
// overrides). The rarity comes from fish-data.js.

import * as flatGroup from "./flat.js";
import * as longGroup from "./long.js";
import * as classicGroup from "./classic.js";
import * as swiftGroup from "./swift.js";
import * as armouredGroup from "./armoured.js";
import * as shellGroup from "./shell.js";
import * as deepGroup from "./deep.js";
import * as riverGroup from "./river.js";
import * as oceanGroup from "./ocean.js";
import * as slimGroup from "./slim.js";
import * as seabedGroup from "./seabed.js";
import * as shellsGroup from "./shells.js";
import * as gardenGroup from "./garden.js";
import * as poolsGroup from "./pools.js";

const GROUPS = [flatGroup, longGroup, classicGroup, swiftGroup, armouredGroup, shellGroup, deepGroup, riverGroup, oceanGroup, slimGroup, seabedGroup, shellsGroup, gardenGroup, poolsGroup];

// Every family and every recipe of the groups, each in one table.
export const SPECIES_FAMILIES = {};
export const SPECIES_RECIPES = {};
for (const group of GROUPS) {
  Object.assign(SPECIES_FAMILIES, group.families);
  Object.assign(SPECIES_RECIPES, group.recipes);
}
