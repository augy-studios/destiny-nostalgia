// Fishing: how the ponds set in Destiny 2's other places look and sound, by
// pond id. Each file gives { scene, water, post, ambience }: scene-ponds.js
// settings, a WATER_LOOKS row, a POST_LOOKS row and a POND_AMBIENCE row.
// Plain numbers only, so the water, the sounds and the tests can all read it.

import { nessusLook } from "./nessus-look.js";
import { throneWorldLook } from "./throne-world-look.js";
import { boundlessHorizonLook } from "./boundless-horizon-look.js";
import { drownedWishesLook } from "./drowned-wishes-look.js";
import { sinkingDocksLook } from "./sinking-docks-look.js";
import { wellOfInfinitudeLook } from "./well-of-infinitude-look.js";
import { forgottenShoreLook } from "./forgotten-shore-look.js";
import { selinaMorassLook } from "./selina-morass-look.js";
import { sanctifiedMindLook } from "./sanctified-mind-look.js";
import { valleyEternityLook } from "./valley-eternity-look.js";
import { midtownLook } from "./midtown-look.js";
import { simulantPastLook } from "./simulant-past-look.js";
import { sunkenLairLook } from "./sunken-lair-look.js";
import { theFarmLook } from "./the-farm-look.js";
import { mothyardsLook } from "./mothyards-look.js";
import { neomunaPoukaPondLook } from "./neomuna-pouka-pond-look.js";
import { gardensOfEsilaLook } from "./gardens-of-esila-look.js";
import { theLandingLook } from "./the-landing-look.js";
import { darkForestLook } from "./dark-forest-look.js";

export const PLACE_LOOKS = {
  nessus: nessusLook,
  "throne-world": throneWorldLook,
  "boundless-horizon": boundlessHorizonLook,
  "drowned-wishes": drownedWishesLook,
  "sinking-docks": sinkingDocksLook,
  "well-of-infinitude": wellOfInfinitudeLook,
  "forgotten-shore": forgottenShoreLook,
  "selina-morass": selinaMorassLook,
  "sanctified-mind": sanctifiedMindLook,
  "valley-eternity": valleyEternityLook,
  midtown: midtownLook,
  "simulant-past": simulantPastLook,
  "sunken-lair": sunkenLairLook,
  "the-farm": theFarmLook,
  mothyards: mothyardsLook,
  "neomuna-pouka-pond": neomunaPoukaPondLook,
  "gardens-of-esila": gardensOfEsilaLook,
  "the-landing": theLandingLook,
  "dark-forest": darkForestLook,
};
