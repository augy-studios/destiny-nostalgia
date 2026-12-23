// Fishing: what builds the scenery of each pond in this folder, by pond id.
// Every builder is build(THREE, context), with scene-parts.js's context.

import { build as nessus } from "./nessus.js";
import { build as throneWorld } from "./throne-world.js";
import { build as boundlessHorizon } from "./boundless-horizon.js";
import { build as drownedWishes } from "./drowned-wishes.js";
import { build as sinkingDocks } from "./sinking-docks.js";
import { build as wellOfInfinitude } from "./well-of-infinitude.js";
import { build as forgottenShore } from "./forgotten-shore.js";
import { build as selinaMorass } from "./selina-morass.js";
import { build as sanctifiedMind } from "./sanctified-mind.js";
import { build as valleyEternity } from "./valley-eternity.js";
import { build as midtown } from "./midtown.js";
import { build as simulantPast } from "./simulant-past.js";
import { build as sunkenLair } from "./sunken-lair.js";
import { build as theFarm } from "./the-farm.js";
import { build as mothyards } from "./mothyards.js";
import { build as neomunaPoukaPond } from "./neomuna-pouka-pond.js";
import { build as gardensOfEsila } from "./gardens-of-esila.js";
import { build as theLanding } from "./the-landing.js";
import { build as darkForest } from "./dark-forest.js";

export const PLACE_BUILDERS = {
  nessus,
  "throne-world": throneWorld,
  "boundless-horizon": boundlessHorizon,
  "drowned-wishes": drownedWishes,
  "sinking-docks": sinkingDocks,
  "well-of-infinitude": wellOfInfinitude,
  "forgotten-shore": forgottenShore,
  "selina-morass": selinaMorass,
  "sanctified-mind": sanctifiedMind,
  "valley-eternity": valleyEternity,
  midtown,
  "simulant-past": simulantPast,
  "sunken-lair": sunkenLair,
  "the-farm": theFarm,
  mothyards,
  "neomuna-pouka-pond": neomunaPoukaPond,
  "gardens-of-esila": gardensOfEsila,
  "the-landing": theLanding,
  "dark-forest": darkForest,
};
