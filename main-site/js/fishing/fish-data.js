// Fishing data: the ponds, the four rarities and the fish (the 32 from Destiny
// 2, then our own), plus the small lookups the rest of the fishing code uses.
// Pure data, no browser needed.
// Fish ids are the research slugs; recordHash is Bungie's triumph record.

// The switch of a pond is isOpen: false takes it off the list players pick from, out of
// the busy spots, the party lobby and the journal. Leave its line here, and its id with
// the fish: shared trips and Explore still need them. A fish that lives nowhere else
// is hidden from the journal until its pond opens again, unless it was caught before.
export const PONDS = [
  { id: "edz", name: "The Outskirts", sentenceName: "the Outskirts", place: "European Dead Zone", shortName: "EDZ", isFromGame: true, isOpen: true },
  { id: "nessus", name: "The Cistern", sentenceName: "the Cistern", place: "Nessus", shortName: "Nessus", isFromGame: true, hasVexWeather: true, isOpen: true },
  { id: "throne-world", name: "The Miasma", sentenceName: "the Miasma", place: "Savathûn's Throne World", shortName: "Throne World", isFromGame: true, isOpen: true },
  // Not fishing spots in the game: real places there with water (or Vex milk)
  // that got a pond here. Only add to the end: shared trips count on the order.
  // sentenceName is for the middle of a sentence, when it isn't just the name.
  // hasVexWeather: the rain is dripping Vex milk and a storm is electric
  // sparks between the Vex machines. isUnderground: there is a roof, not a sky.
  // isIndoors: a room, with no weather at all: no rain, no storm, no wind.
  // musicPlace: whose music plays there, when it isn't the shortName's (a raid,
  // a dungeon or a social space, or the place a dungeon is in).
  { id: "boundless-horizon", name: "Boundless Horizon", place: "Black Garden", shortName: "Black Garden", musicPlace: "Garden of Salvation", isOpen: true },
  { id: "drowned-wishes", name: "Bay of Drowned Wishes", sentenceName: "the Bay of Drowned Wishes", place: "Dreaming City", shortName: "Dreaming City", isOpen: true },
  { id: "sinking-docks", name: "Sinking Docks", sentenceName: "the Sinking Docks", place: "Titan", shortName: "Titan", isOpen: true },
  { id: "well-of-infinitude", name: "Well of Infinitude", sentenceName: "the Well of Infinitude", place: "Europa", shortName: "Europa", isUnderground: true, hasVexWeather: true, isOpen: true },
  { id: "forgotten-shore", name: "Forgotten Shore", sentenceName: "the Forgotten Shore", place: "Cosmodrome", shortName: "Cosmodrome", isOpen: true },
  { id: "selina-morass", name: "Selina Morass", place: "Venus", shortName: "Venus", isOpen: true },
  { id: "sanctified-mind", name: "The Sanctified Mind", sentenceName: "the Sanctified Mind", place: "Black Garden", shortName: "Sanctified Mind", musicPlace: "Garden of Salvation", hasVexWeather: true, isOpen: true },
  { id: "valley-eternity", name: "Valley, Eternity", place: "Unknown Space", shortName: "Eternity", musicPlace: "Prophecy", isOpen: true },
  { id: "midtown", name: "Midtown", place: "The Last City", shortName: "Last City", isOpen: true },
  { id: "simulant-past", name: "Simulant Past", sentenceName: "the Simulant Past", place: "Infinite Forest", shortName: "Mercury", isOpen: true },
  { id: "sunken-lair", name: "Sunken Lair", sentenceName: "the Sunken Lair", place: "Grasp of Avarice", shortName: "Sunken Lair", musicPlace: "Cosmodrome", isUnderground: true, isOpen: true },
  { id: "the-farm", name: "The Farm", sentenceName: "the Farm", place: "European Dead Zone", shortName: "The Farm", musicPlace: "Farm", isOpen: true },
  { id: "mothyards", name: "Mothyards", sentenceName: "the Mothyards", place: "Cosmodrome", shortName: "Mothyards", musicPlace: "Cosmodrome", isOpen: true },
  { id: "neomuna-pouka-pond", name: "Pouka Pond", place: "Neomuna", shortName: "Neomuna", isUnderground: true, isIndoors: true, isOpen: true },
  { id: "gardens-of-esila", name: "Gardens of Esila", sentenceName: "the Gardens of Esila", place: "Dreaming City", shortName: "Gardens of Esila", musicPlace: "Dreaming City", isOpen: true },
  { id: "the-landing", name: "The Landing", sentenceName: "the Landing", place: "Pale Heart", shortName: "The Landing", musicPlace: "Pale Heart", isOpen: true },
  { id: "dark-forest", name: "The Dark Forest", sentenceName: "the Dark Forest", place: "European Dead Zone", shortName: "Dark Forest", musicPlace: "EDZ", isOpen: true },
];

// Lowest rarity first.
export const RARITIES = [
  { id: "uncommon", name: "Uncommon", colour: "#366f42", glow: "#5fd17a" },
  { id: "rare", name: "Rare", colour: "#5076a3", glow: "#6aa8ff" },
  { id: "legendary", name: "Legendary", colour: "#522f65", glow: "#b57cff" },
  { id: "exotic", name: "Exotic", colour: "#ceae33", glow: "#ffd84a" },
];

// The 32 fish from Destiny 2, in research order. Kheprian Axehead turns up at
// every pond (the later game state). namedAfter is the weapon the name puns on,
// only where that is confirmed or matched in the manifest.
const GAME_FISH = [
  {
    id: "at-least-it-s-a-carp",
    name: "At Least It's a Carp",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "drowned-wishes", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing", "dark-forest"],
    recordHash: 1136707388,
    namedAfter: null,
    note: null,
  },
  {
    id: "cydonian-cichlid",
    name: "Cydonian Cichlid",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "drowned-wishes", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing", "dark-forest"],
    recordHash: 3775818187,
    namedAfter: "Cydonia-AR1",
    note: null,
  },
  {
    id: "hadrian-koi",
    name: "Hadrian Koi",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "drowned-wishes", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing", "dark-forest"],
    recordHash: 1184450997,
    namedAfter: "Hadrian-A",
    note: null,
  },
  {
    id: "minueting-mackerel",
    name: "Minueting Mackerel",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "drowned-wishes", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing", "dark-forest"],
    recordHash: 3081348702,
    namedAfter: "Minuet-42/Minuet-12",
    note: null,
  },
  {
    id: "aachen-cichlid",
    name: "Aachen Cichlid",
    rarity: "rare",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "well-of-infinitude", "selina-morass", "valley-eternity", "midtown", "simulant-past", "neomuna-pouka-pond"],
    recordHash: 3821517233,
    namedAfter: "Aachen-LR2",
    note: null,
  },
  {
    id: "agronatlantic-salmon",
    name: "Agronatlantic Salmon",
    rarity: "rare",
    ponds: ["edz", "throne-world", "sinking-docks", "forgotten-shore", "sunken-lair", "the-farm", "mothyards", "the-landing"],
    recordHash: 3998588662,
    namedAfter: "Agrona PR2/PR4",
    note: null,
  },
  {
    id: "allegrian-jack",
    name: "Allegrian Jack",
    rarity: "rare",
    ponds: ["nessus", "forgotten-shore", "valley-eternity", "mothyards", "neomuna-pouka-pond", "the-landing"],
    recordHash: 305477331,
    namedAfter: "Allegro-34",
    note: null,
  },
  {
    id: "azimuth-angelfish",
    name: "Azimuth Angelfish",
    rarity: "rare",
    ponds: ["edz", "drowned-wishes", "selina-morass", "sanctified-mind", "valley-eternity", "simulant-past", "mothyards", "neomuna-pouka-pond", "gardens-of-esila"],
    recordHash: 2310653154,
    namedAfter: "Azimuth DSu",
    note: null,
  },
  {
    id: "chiron-s-carp",
    name: "Chiron's Carp",
    rarity: "rare",
    ponds: ["edz", "throne-world", "well-of-infinitude", "selina-morass", "valley-eternity", "midtown", "simulant-past", "the-farm", "mothyards", "gardens-of-esila"],
    recordHash: 3420416378,
    namedAfter: null,
    note: null,
  },
  {
    id: "cuboid-cod",
    name: "Cuboid Cod",
    rarity: "rare",
    ponds: ["nessus", "boundless-horizon", "well-of-infinitude", "sanctified-mind", "simulant-past"],
    recordHash: 1820537638,
    namedAfter: "Cuboid ARu",
    note: null,
  },
  {
    id: "cup-bearer-catfish",
    name: "Cup Bearer Catfish",
    rarity: "rare",
    ponds: ["throne-world", "selina-morass", "sanctified-mind", "midtown", "sunken-lair", "the-farm", "dark-forest"],
    recordHash: 2468256932,
    namedAfter: "Cup-Bearer SA/2",
    note: null,
  },
  {
    id: "golden-trevallyhoo",
    name: "Golden Trevallyhoo",
    rarity: "rare",
    ponds: ["edz", "nessus", "drowned-wishes", "forgotten-shore", "simulant-past", "sunken-lair", "the-farm", "neomuna-pouka-pond", "gardens-of-esila", "the-landing"],
    recordHash: 583260973,
    namedAfter: null,
    note: null,
  },
  {
    id: "gusevian-gar",
    name: "Gusevian Gar",
    rarity: "rare",
    ponds: ["throne-world", "boundless-horizon", "selina-morass", "sunken-lair", "the-farm", "dark-forest"],
    recordHash: 151832733,
    namedAfter: "Guseva-C",
    note: null,
  },
  {
    id: "hardcase-haddock",
    name: "Hardcase Haddock",
    rarity: "rare",
    ponds: ["edz", "nessus", "sinking-docks", "well-of-infinitude", "forgotten-shore", "sunken-lair", "mothyards"],
    recordHash: 2612359540,
    namedAfter: null,
    note: null,
  },
  {
    id: "koi-cirrus",
    name: "Koi Cirrus",
    rarity: "rare",
    ponds: ["throne-world", "nessus", "boundless-horizon", "drowned-wishes", "midtown", "the-farm", "neomuna-pouka-pond", "gardens-of-esila", "the-landing"],
    recordHash: 3914115223,
    namedAfter: "Psi Cirrus II",
    note: null,
  },
  {
    id: "lamian-lobster",
    name: "Lamian Lobster",
    rarity: "rare",
    ponds: ["edz", "throne-world", "sinking-docks", "sanctified-mind", "sunken-lair", "dark-forest"],
    recordHash: 1099115065,
    namedAfter: "Lamia HC2",
    note: null,
  },
  {
    id: "madrugadan-mackerel",
    name: "Madrugadan Mackerel",
    rarity: "rare",
    ponds: ["edz", "nessus", "drowned-wishes", "sinking-docks", "forgotten-shore", "sunken-lair", "the-landing"],
    recordHash: 4165738920,
    namedAfter: "Madrugada SR2",
    note: null,
  },
  {
    id: "traxian-toad",
    name: "Traxian Toad",
    rarity: "rare",
    ponds: ["throne-world", "nessus", "selina-morass", "midtown", "simulant-past", "the-farm", "dark-forest"],
    recordHash: 1504217571,
    namedAfter: null,
    note: null,
  },
  {
    id: "cod-duello",
    name: "Cod Duello",
    rarity: "legendary",
    ponds: ["nessus", "boundless-horizon", "well-of-infinitude", "valley-eternity", "mothyards"],
    recordHash: 938043848,
    namedAfter: "Code Duello",
    note: null,
  },
  {
    id: "deafening-whisker",
    name: "Deafening Whisker",
    rarity: "legendary",
    ponds: ["throne-world", "selina-morass", "sanctified-mind", "valley-eternity", "dark-forest"],
    recordHash: 2440190801,
    namedAfter: "Deafening Whisper",
    note: null,
  },
  {
    id: "drangelfish-baroque",
    name: "Drangelfish (Baroque)",
    rarity: "legendary",
    ponds: ["edz", "drowned-wishes", "forgotten-shore", "valley-eternity", "the-farm", "mothyards", "gardens-of-esila", "the-landing"],
    recordHash: 2295044628,
    namedAfter: "Drang (Baroque)",
    note: null,
  },
  {
    id: "galliard-trevally",
    name: "Galliard Trevally",
    rarity: "legendary",
    ponds: ["edz", "nessus", "drowned-wishes", "sinking-docks", "forgotten-shore", "sunken-lair", "the-farm", "neomuna-pouka-pond", "the-landing"],
    recordHash: 3982872811,
    namedAfter: "Galliard-42",
    note: null,
  },
  {
    id: "gnawing-hun-gar",
    name: "Gnawing Hun Gar",
    rarity: "legendary",
    ponds: ["throne-world", "sinking-docks", "selina-morass", "sanctified-mind", "sunken-lair", "the-farm", "dark-forest"],
    recordHash: 729316630,
    namedAfter: "Gnawing Hunger",
    note: null,
  },
  {
    id: "ignition-toad",
    name: "Ignition Toad",
    rarity: "legendary",
    ponds: ["throne-world", "nessus", "boundless-horizon", "selina-morass", "the-farm", "neomuna-pouka-pond", "the-landing"],
    recordHash: 3824155546,
    namedAfter: null,
    note: null,
  },
  {
    id: "no-turning-jack",
    name: "No Turning Jack",
    rarity: "legendary",
    ponds: ["nessus", "well-of-infinitude", "sanctified-mind", "midtown", "simulant-past", "neomuna-pouka-pond", "dark-forest"],
    recordHash: 307419853,
    namedAfter: "No Turning Back",
    note: null,
  },
  {
    id: "salvager-s-salmon",
    name: "Salvager's Salmon",
    rarity: "legendary",
    ponds: ["edz", "throne-world", "sinking-docks", "forgotten-shore", "midtown", "sunken-lair", "the-farm", "mothyards", "the-landing"],
    recordHash: 4013700867,
    namedAfter: "Salvager's Salvo",
    note: null,
  },
  {
    id: "servant-lobster",
    name: "Servant Lobster",
    rarity: "legendary",
    ponds: ["edz", "throne-world", "well-of-infinitude", "midtown", "sunken-lair", "neomuna-pouka-pond", "gardens-of-esila"],
    recordHash: 2811057884,
    namedAfter: "Servant Leader",
    note: null,
  },
  {
    id: "temptation-s-haddock",
    name: "Temptation's Haddock",
    rarity: "legendary",
    ponds: ["edz", "nessus", "boundless-horizon", "drowned-wishes", "simulant-past", "the-farm", "mothyards", "gardens-of-esila"],
    recordHash: 686316983,
    namedAfter: "Temptation's Hook",
    note: null,
  },
  {
    id: "aeonian-alpha-betta",
    name: "Aeonian Alpha-Betta",
    rarity: "exotic",
    ponds: ["edz", "drowned-wishes", "forgotten-shore", "valley-eternity", "simulant-past", "sunken-lair", "the-farm", "mothyards", "gardens-of-esila", "the-landing"],
    recordHash: 3215008487,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Cunning.",
  },
  {
    id: "kheprian-axehead",
    name: "Kheprian Axehead",
    rarity: "exotic",
    ponds: ["edz", "nessus", "throne-world", "boundless-horizon", "drowned-wishes", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing", "dark-forest"],
    recordHash: 3045091722,
    namedAfter: null,
    note: "The one Exotic that turns up at every pond.",
  },
  {
    id: "vexing-placoderm",
    name: "Vexing Placoderm",
    rarity: "exotic",
    ponds: ["nessus", "boundless-horizon", "well-of-infinitude", "sanctified-mind"],
    recordHash: 4065264321,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Ambition.",
  },
  {
    id: "whispering-mothcarp",
    name: "Whispering Mothcarp",
    rarity: "exotic",
    ponds: ["throne-world", "drowned-wishes", "sinking-docks", "selina-morass", "midtown", "neomuna-pouka-pond", "gardens-of-esila", "the-landing"],
    recordHash: 3821744120,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Strife.",
  },
];

// Our own fish, which aren't in Destiny 2: a real fish crossed with a real
// Destiny 2 weapon. The rarity is the weapon's own (ownFishRarity).
//   realFish          the real fish it is
//   catchDifficulty   1 easy, 2 takes some know-how, 3 hard, 4 once in a lifetime:
//                     a harder one bites less often than others of its rarity
//   weaponRarity      the weapon's tier in the manifest
// Every pond has one of each rarity that lives nowhere else, and shares its other
// fish with a few ponds like it: seas with seas, Vex places with Vex places.
// Only add to the end: shared trips count on the order.
const OWN_FISH = [
  { id: "lost-and-flounder", name: "Lost and Flounder", ponds: ["throne-world", "drowned-wishes", "sinking-docks", "forgotten-shore", "selina-morass", "sunken-lair", "the-farm", "mothyards", "the-landing", "dark-forest"], realFish: "European flounder", catchDifficulty: 1, namedAfter: "Lost and Found", weaponRarity: "common" },
  { id: "stubborn-croaker", name: "Stubborn Croaker", ponds: ["edz", "sinking-docks", "forgotten-shore", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "the-landing", "dark-forest"], realFish: "Atlantic croaker", catchDifficulty: 1, namedAfter: "Stubborn Oak", weaponRarity: "common" },
  { id: "troutbadour", name: "Troutbadour", ponds: ["edz"], realFish: "Brook trout", catchDifficulty: 1, namedAfter: "Troubadour", weaponRarity: "uncommon" },
  { id: "wrasse-for-the-wicked", name: "Wrasse for the Wicked", ponds: ["boundless-horizon", "drowned-wishes", "sinking-docks", "forgotten-shore", "valley-eternity", "simulant-past", "dark-forest"], realFish: "Ballan wrasse", catchDifficulty: 1, namedAfter: "Rest for the Wicked", weaponRarity: "rare" },
  { id: "future-imperchfect", name: "Future Imperchfect", ponds: ["edz"], realFish: "European perch", catchDifficulty: 1, namedAfter: "Future Imperfect", weaponRarity: "rare" },
  { id: "fare-thee-eel", name: "Fare-Thee-Eel", ponds: ["well-of-infinitude"], realFish: "American eel", catchDifficulty: 1, namedAfter: "Fare-Thee-Well", weaponRarity: "uncommon" },
  { id: "bullheadstrong", name: "Bullheadstrong", ponds: ["selina-morass"], realFish: "Brown bullhead", catchDifficulty: 1, namedAfter: "Headstrong", weaponRarity: "common" },
  { id: "daystarfish", name: "Daystarfish", ponds: ["nessus", "boundless-horizon", "drowned-wishes", "well-of-infinitude", "sanctified-mind", "valley-eternity", "simulant-past", "neomuna-pouka-pond", "gardens-of-esila"], realFish: "Common starfish", catchDifficulty: 1, namedAfter: "Daystar SMG2", weaponRarity: "uncommon" },
  { id: "weever-c", name: "Weever-C", ponds: ["simulant-past"], realFish: "Lesser weever", catchDifficulty: 1, namedAfter: "Weaver-C", weaponRarity: "rare" },
  { id: "fussed-shark-mk-21", name: "Fussed Shark Mk.21", ponds: ["sinking-docks"], realFish: "Small-spotted catshark", catchDifficulty: 1, namedAfter: "Fussed Dark Mk.21", weaponRarity: "rare" },
  { id: "herring-apparent", name: "Herring Apparent", ponds: ["mothyards"], realFish: "Atlantic herring", catchDifficulty: 1, namedAfter: "Heir Apparent", weaponRarity: "exotic" },
  { id: "anarchovy", name: "Anarchovy", ponds: ["nessus", "edz", "sinking-docks", "well-of-infinitude", "forgotten-shore", "midtown", "simulant-past", "sunken-lair", "the-farm", "mothyards", "neomuna-pouka-pond", "the-landing", "dark-forest"], realFish: "European anchovy", catchDifficulty: 1, namedAfter: "Anarchy", weaponRarity: "exotic" },
  { id: "troutbreak-perfected", name: "Troutbreak Perfected", ponds: ["edz"], realFish: "Rainbow trout", catchDifficulty: 1, namedAfter: "Outbreak Perfected", weaponRarity: "exotic" },
  { id: "bass-attacks", name: "Bass Attacks", ponds: ["midtown"], realFish: "Largemouth bass", catchDifficulty: 1, namedAfter: "Brass Attacks", weaponRarity: "legendary" },
  { id: "midnight-scup", name: "Midnight Scup", ponds: ["sinking-docks", "forgotten-shore", "midtown", "dark-forest"], realFish: "Scup", catchDifficulty: 1, namedAfter: "Midnight Coup", weaponRarity: "legendary" },
  { id: "the-long-goby", name: "The Long Goby", ponds: ["the-farm"], realFish: "Round goby", catchDifficulty: 1, namedAfter: "The Long Goodbye", weaponRarity: "legendary" },
  { id: "falling-bluegillotine", name: "Falling Bluegillotine", ponds: ["throne-world"], realFish: "Bluegill", catchDifficulty: 1, namedAfter: "Falling Guillotine", weaponRarity: "legendary" },
  { id: "spare-crustaceans", name: "Spare Crustaceans", ponds: ["edz", "drowned-wishes", "forgotten-shore", "selina-morass", "sunken-lair", "the-farm", "dark-forest"], realFish: "Blue crab", catchDifficulty: 1, namedAfter: "Spare Rations", weaponRarity: "legendary" },
  { id: "tractor-cannonball-jelly", name: "Tractor Cannonball Jelly", ponds: ["sanctified-mind"], realFish: "Cannonball jellyfish", catchDifficulty: 1, namedAfter: "Tractor Cannon", weaponRarity: "exotic" },
  { id: "pikelos-sg-v1-0-3", name: "PIKELOS_SG_v1.0.3", ponds: ["edz"], realFish: "Northern pike", catchDifficulty: 2, namedAfter: "IKELOS_SG_v1.0.3", weaponRarity: "legendary" },
  { id: "skatebringer", name: "Skatebringer", ponds: ["sinking-docks", "well-of-infinitude", "forgotten-shore", "sunken-lair", "dark-forest"], realFish: "Winter skate", catchDifficulty: 2, namedAfter: "Fatebringer", weaponRarity: "legendary" },
  { id: "austringray", name: "Austringray", ponds: ["boundless-horizon", "drowned-wishes", "sanctified-mind", "valley-eternity", "simulant-past", "neomuna-pouka-pond", "gardens-of-esila"], realFish: "Southern stingray", catchDifficulty: 2, namedAfter: "Austringer", weaponRarity: "legendary" },
  { id: "dover-sole-survivor", name: "Dover Sole Survivor", ponds: ["sunken-lair"], realFish: "Dover sole", catchDifficulty: 2, namedAfter: "Sole Survivor", weaponRarity: "legendary" },
  { id: "without-remora", name: "Without Remora", ponds: ["sinking-docks", "well-of-infinitude", "valley-eternity", "gardens-of-esila", "the-landing"], realFish: "Common remora", catchDifficulty: 2, namedAfter: "Without Remorse", weaponRarity: "legendary" },
  { id: "the-cuttle-and-run", name: "The Cuttle and Run", ponds: ["nessus", "boundless-horizon", "drowned-wishes", "selina-morass", "sanctified-mind", "valley-eternity", "simulant-past", "neomuna-pouka-pond", "gardens-of-esila"], realFish: "Common cuttlefish", catchDifficulty: 2, namedAfter: "The Cut and Run", weaponRarity: "legendary" },
  { id: "loached-question", name: "Loached Question", ponds: ["nessus"], realFish: "Weather loach", catchDifficulty: 2, namedAfter: "Loaded Question", weaponRarity: "legendary" },
  { id: "gjallarhorn-shark", name: "Gjallarhorn Shark", ponds: ["forgotten-shore"], realFish: "Horn shark", catchDifficulty: 2, namedAfter: "Gjallarhorn", weaponRarity: "exotic" },
  { id: "flounderlord", name: "Flounderlord", ponds: ["throne-world", "edz", "forgotten-shore", "selina-morass", "sanctified-mind", "valley-eternity", "sunken-lair", "the-farm", "dark-forest"], realFish: "Southern flounder", catchDifficulty: 2, namedAfter: "Thunderlord", weaponRarity: "exotic" },
  { id: "ace-of-spadefish", name: "Ace of Spadefish", ponds: ["midtown"], realFish: "Atlantic spadefish", catchDifficulty: 2, namedAfter: "Ace of Spades", weaponRarity: "exotic" },
  { id: "vexcaliburbot", name: "Vexcaliburbot", ponds: ["nessus"], realFish: "Burbot", catchDifficulty: 2, namedAfter: "Vexcalibur", weaponRarity: "exotic" },
  { id: "mida-mullet-tool", name: "MIDA Mullet-Tool", ponds: ["selina-morass"], realFish: "Striped mullet", catchDifficulty: 2, namedAfter: "MIDA Multi-Tool", weaponRarity: "exotic" },
  { id: "walleyes-of-tomorrow", name: "Walleyes of Tomorrow", ponds: ["the-farm"], realFish: "Walleye", catchDifficulty: 2, namedAfter: "Eyes of Tomorrow", weaponRarity: "exotic" },
  { id: "piranha-s-vow", name: "Piranha's Vow", ponds: ["throne-world"], realFish: "Red-bellied piranha", catchDifficulty: 2, namedAfter: "Eriana's Vow", weaponRarity: "exotic" },
  { id: "centrifugu", name: "Centrifugu", ponds: ["nessus", "boundless-horizon", "drowned-wishes", "sinking-docks", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "sunken-lair", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "the-landing"], realFish: "Tiger puffer", catchDifficulty: 2, namedAfter: "Centrifuse", weaponRarity: "exotic" },
  { id: "tuna-s-howl", name: "Tuna's Howl", ponds: ["mothyards"], realFish: "Yellowfin tuna", catchDifficulty: 3, namedAfter: "Luna's Howl", weaponRarity: "legendary" },
  { id: "the-last-swordfish", name: "The Last Swordfish", ponds: ["sunken-lair"], realFish: "Swordfish", catchDifficulty: 3, namedAfter: "The Last Word", weaponRarity: "exotic" },
  { id: "fighting-lionfish", name: "Fighting Lionfish", ponds: ["simulant-past"], realFish: "Red lionfish", catchDifficulty: 3, namedAfter: "Fighting Lion", weaponRarity: "exotic" },
  { id: "unagi-s-burden", name: "Unagi's Burden", ponds: ["boundless-horizon"], realFish: "Japanese eel", catchDifficulty: 2, namedAfter: "Izanagi's Burden", weaponRarity: "exotic" },
  { id: "sturmgeon", name: "Sturmgeon", ponds: ["edz", "throne-world", "nessus", "boundless-horizon", "sinking-docks", "well-of-infinitude", "forgotten-shore", "selina-morass", "valley-eternity", "midtown", "simulant-past", "the-farm", "mothyards", "neomuna-pouka-pond", "gardens-of-esila", "dark-forest"], realFish: "White sturgeon", catchDifficulty: 3, namedAfter: "Sturm", weaponRarity: "exotic" },
  { id: "wicked-shrimplement", name: "Wicked Shrimplement", ponds: ["throne-world", "boundless-horizon", "drowned-wishes", "well-of-infinitude", "selina-morass", "sanctified-mind", "dark-forest"], realFish: "Peacock mantis shrimp", catchDifficulty: 3, namedAfter: "Wicked Implement", weaponRarity: "exotic" },
  { id: "blob-justice", name: "Blob Justice", ponds: ["sinking-docks"], realFish: "Blobfish", catchDifficulty: 4, namedAfter: "Mob Justice", weaponRarity: "legendary" },
  { id: "the-mantacore", name: "The Mantacore", ponds: ["valley-eternity"], realFish: "Giant manta ray", catchDifficulty: 4, namedAfter: "The Manticore", weaponRarity: "exotic" },
  { id: "the-fourth-seahorseman", name: "The Fourth Seahorseman", ponds: ["drowned-wishes"], realFish: "Lined seahorse", catchDifficulty: 4, namedAfter: "The Fourth Horseman", weaponRarity: "exotic" },
  { id: "witheroarfish", name: "Witheroarfish", ponds: ["sinking-docks"], realFish: "Giant oarfish", catchDifficulty: 4, namedAfter: "Witherhoard", weaponRarity: "exotic" },
  { id: "seventh-seraph-sawfish", name: "Seventh Seraph Sawfish", ponds: ["selina-morass"], realFish: "Smalltooth sawfish", catchDifficulty: 4, namedAfter: "Seventh Seraph SAW", weaponRarity: "legendary" },
  { id: "the-wardcliff-coelacanth", name: "The Wardcliff Coelacanth", ponds: ["well-of-infinitude"], realFish: "West Indian Ocean coelacanth", catchDifficulty: 4, namedAfter: "The Wardcliff Coil", weaponRarity: "exotic" },
  { id: "west-of-sunfish-7", name: "West of Sunfish 7", ponds: ["valley-eternity"], realFish: "Ocean sunfish", catchDifficulty: 4, namedAfter: "West of Sunfall 7", weaponRarity: "legendary" },
  { id: "rake-anglerfish", name: "Rake Anglerfish", ponds: ["well-of-infinitude"], realFish: "Humpback anglerfish", catchDifficulty: 4, namedAfter: "Rake Angle", weaponRarity: "legendary" },
  { id: "one-urchin", name: "One Urchin", ponds: ["valley-eternity"], realFish: "Common sea urchin", catchDifficulty: 2, namedAfter: "One Earth", weaponRarity: "uncommon" },
  { id: "resilient-pupfish", name: "Resilient Pupfish", ponds: ["simulant-past"], realFish: "Desert pupfish", catchDifficulty: 4, namedAfter: "Resilient People", weaponRarity: "uncommon" },
  { id: "sea-sculpin-1sr", name: "Sea Sculpin-1sr", ponds: ["sinking-docks"], realFish: "Shorthorn sculpin", catchDifficulty: 1, namedAfter: "Sea Scorpion-1sr", weaponRarity: "uncommon" },
  { id: "standing-tailor", name: "Standing Tailor", ponds: ["sunken-lair"], realFish: "Tailor", catchDifficulty: 2, namedAfter: "Standing Tall", weaponRarity: "uncommon" },
  { id: "triumpetfish-dx-pr", name: "Triumpetfish DX-PR", ponds: ["drowned-wishes"], realFish: "Atlantic trumpetfish", catchDifficulty: 3, namedAfter: "Triumph DX-PR", weaponRarity: "uncommon" },
  { id: "dead-zone-ruffe", name: "Dead Zone Ruffe", ponds: ["the-farm"], realFish: "Ruffe", catchDifficulty: 1, namedAfter: "Dead Zone Rifle", weaponRarity: "common" },
  { id: "tusk-of-the-pit", name: "Tusk of the Pit", ponds: ["throne-world"], realFish: "Tusk", catchDifficulty: 2, namedAfter: "Husk of the Pit", weaponRarity: "common" },
  { id: "penumbream-gsm", name: "Penumbream GSm", ponds: ["sanctified-mind"], realFish: "Common bream", catchDifficulty: 1, namedAfter: "Penumbra GSm", weaponRarity: "uncommon" },
  { id: "butlerfish-rs-2", name: "Butlerfish RS/2", ponds: ["midtown"], realFish: "Butterfish", catchDifficulty: 2, namedAfter: "Butler RS/2", weaponRarity: "uncommon" },
  { id: "suros-throwbarb", name: "SUROS Throwbarb", ponds: ["boundless-horizon"], realFish: "Rosy barb", catchDifficulty: 2, namedAfter: "SUROS Throwback", weaponRarity: "uncommon" },
  { id: "garfish-c", name: "Garfish-C", ponds: ["forgotten-shore"], realFish: "Garfish", catchDifficulty: 2, namedAfter: "Gareth-C", weaponRarity: "uncommon" },
  { id: "eelios-hc1", name: "Eelios HC1", ponds: ["nessus"], realFish: "Splendid garden eel", catchDifficulty: 4, namedAfter: "Helios HC1", weaponRarity: "common" },
  { id: "black-tiger-shrimp-2sr", name: "Black Tiger Shrimp-2sr", ponds: ["boundless-horizon"], realFish: "Giant tiger prawn", catchDifficulty: 2, namedAfter: "Black Tiger-2sr", weaponRarity: "rare" },
  { id: "king-cobia-4fr", name: "King Cobia-4fr", ponds: ["boundless-horizon", "selina-morass", "sanctified-mind", "valley-eternity", "midtown", "simulant-past", "neomuna-pouka-pond", "gardens-of-esila"], realFish: "Cobia", catchDifficulty: 3, namedAfter: "King Cobra-4fr", weaponRarity: "rare" },
  { id: "yellow-jack-3au", name: "Yellow Jack-3au", ponds: ["valley-eternity"], realFish: "Yellow jack", catchDifficulty: 2, namedAfter: "Yellowjacket-3au", weaponRarity: "rare" },
  { id: "spotted-vinegar-2si", name: "Spotted Vinegar-2si", ponds: ["throne-world"], realFish: "Spotted gar", catchDifficulty: 2, namedAfter: "Vinegaroon-2si", weaponRarity: "rare" },
  { id: "discusonance-34", name: "Discusonance-34", ponds: ["nessus"], realFish: "Discus", catchDifficulty: 3, namedAfter: "Dissonance-34", weaponRarity: "rare" },
  { id: "protostargazer-csu", name: "Protostargazer CSu", ponds: ["well-of-infinitude"], realFish: "Atlantic stargazer", catchDifficulty: 3, namedAfter: "Protostar CSu", weaponRarity: "rare" },
  { id: "codlands-mk-24", name: "Codlands Mk.24", ponds: ["forgotten-shore"], realFish: "Atlantic cod", catchDifficulty: 2, namedAfter: "Badlands Mk.24", weaponRarity: "rare" },
  { id: "ballyhooked-mk-27", name: "Ballyhooked Mk.27", ponds: ["the-farm"], realFish: "Ballyhoo", catchDifficulty: 1, namedAfter: "Ballyhoo Mk.27", weaponRarity: "rare" },
  { id: "requiem-shark-si2", name: "Requiem Shark SI2", ponds: ["sunken-lair"], realFish: "Blacktip reef shark", catchDifficulty: 2, namedAfter: "Requiem SI2", weaponRarity: "rare" },
  { id: "regurnard-b", name: "Regurnard-B", ponds: ["throne-world", "sinking-docks", "well-of-infinitude", "forgotten-shore", "sunken-lair", "mothyards", "dark-forest"], realFish: "Tub gurnard", catchDifficulty: 2, namedAfter: "Reginar-B", weaponRarity: "rare" },
  { id: "parrotsec-tsu", name: "Parrotsec TSu", ponds: ["drowned-wishes"], realFish: "Queen parrotfish", catchDifficulty: 3, namedAfter: "Parsec TSu", weaponRarity: "rare" },
  { id: "rayesian-msu", name: "Rayesian MSu", ponds: ["sanctified-mind"], realFish: "Spotted eagle ray", catchDifficulty: 3, namedAfter: "Bayesian MSu", weaponRarity: "rare" },
  { id: "sonatarpon-48", name: "Sonatarpon-48", ponds: ["selina-morass"], realFish: "Atlantic tarpon", catchDifficulty: 3, namedAfter: "Sonata-48", weaponRarity: "rare" },
  { id: "damselietta-lr2", name: "Damselietta-LR2", ponds: ["midtown"], realFish: "Sergeant major", catchDifficulty: 1, namedAfter: "Damietta-LR2", weaponRarity: "rare" },
  { id: "hammerhead-literally", name: "Hammerhead, Literally", ponds: ["drowned-wishes", "sinking-docks", "forgotten-shore", "sunken-lair", "mothyards"], realFish: "Scalloped hammerhead", catchDifficulty: 3, namedAfter: "Hammerhead", weaponRarity: "legendary" },
  { id: "the-ringing-snail", name: "The Ringing Snail", ponds: ["simulant-past"], realFish: "Queen conch", catchDifficulty: 2, namedAfter: "The Ringing Nail", weaponRarity: "legendary" },
  { id: "commemoraytion", name: "Commemoraytion", ponds: ["nessus", "throne-world", "well-of-infinitude", "simulant-past", "mothyards", "neomuna-pouka-pond"], realFish: "Green moray", catchDifficulty: 2, namedAfter: "Commemoration", weaponRarity: "legendary" },
  { id: "redrix-s-clamore", name: "Redrix's Clamore", ponds: ["sanctified-mind"], realFish: "Giant clam", catchDifficulty: 4, namedAfter: "Redrix's Claymore", weaponRarity: "legendary" },
  { id: "shayura-s-wrasse", name: "Shayura's Wrasse", ponds: ["drowned-wishes"], realFish: "Humphead wrasse", catchDifficulty: 4, namedAfter: "Shayura's Wrath", weaponRarity: "legendary" },
  { id: "the-salmoner", name: "The Salmoner", ponds: ["boundless-horizon"], realFish: "Sockeye salmon", catchDifficulty: 2, namedAfter: "The Summoner", weaponRarity: "legendary" },
  { id: "forbearracuda", name: "Forbearracuda", ponds: ["drowned-wishes", "valley-eternity", "midtown", "the-landing"], realFish: "Great barracuda", catchDifficulty: 2, namedAfter: "Forbearance", weaponRarity: "legendary" },
  { id: "plaice-of-mind", name: "Plaice of Mind", ponds: ["forgotten-shore"], realFish: "European plaice", catchDifficulty: 1, namedAfter: "Piece of Mind", weaponRarity: "legendary" },
  { id: "thistle-and-newt", name: "Thistle and Newt", ponds: ["dark-forest"], realFish: "Great crested newt", catchDifficulty: 2, namedAfter: "Thistle and Yew", weaponRarity: "common" },
  { id: "equinoxolotl-tsu", name: "Equinoxolotl Tsu", ponds: ["the-landing"], realFish: "Axolotl", catchDifficulty: 4, namedAfter: "Equinox Tsu", weaponRarity: "uncommon" },
  { id: "fortetra-15", name: "Fortetra-15", ponds: ["neomuna-pouka-pond"], realFish: "Neon tetra", catchDifficulty: 1, namedAfter: "Forte-15", weaponRarity: "uncommon" },
  { id: "sorrowana-mg2", name: "Sorrowana MG2", ponds: ["gardens-of-esila"], realFish: "Silver arowana", catchDifficulty: 3, namedAfter: "Sorrow MG2", weaponRarity: "common" },
  { id: "cadenzander-11", name: "Cadenzander-11", ponds: ["mothyards"], realFish: "Zander", catchDifficulty: 2, namedAfter: "Cadenza-11", weaponRarity: "uncommon" },
  { id: "rudderic-c", name: "Rudderic-C", ponds: ["dark-forest"], realFish: "Common rudd", catchDifficulty: 1, namedAfter: "Roderic-C", weaponRarity: "rare" },
  { id: "harmolly-21", name: "Harmolly-21", ponds: ["gardens-of-esila"], realFish: "Sailfin molly", catchDifficulty: 1, namedAfter: "Harmony-21", weaponRarity: "rare" },
  { id: "refrainbowfish-23", name: "Refrainbowfish-23", ponds: ["the-landing"], realFish: "Boeseman's rainbowfish", catchDifficulty: 3, namedAfter: "Refrain-23", weaponRarity: "rare" },
  { id: "plecosto-48", name: "Plecosto-48", ponds: ["selina-morass", "sunken-lair", "dark-forest"], realFish: "Common pleco", catchDifficulty: 2, namedAfter: "Presto-48", weaponRarity: "rare" },
  { id: "philiguppy-b", name: "Philiguppy-B", ponds: ["neomuna-pouka-pond"], realFish: "Guppy", catchDifficulty: 1, namedAfter: "Philippis-B", weaponRarity: "rare" },
  { id: "armillamprey-psu", name: "Armillamprey PSu", ponds: ["mothyards"], realFish: "European river lamprey", catchDifficulty: 3, namedAfter: "Armillary PSu", weaponRarity: "rare" },
  { id: "clown-splitter", name: "Clown-Splitter", ponds: ["neomuna-pouka-pond"], realFish: "Ocellaris clownfish", catchDifficulty: 3, namedAfter: "Crown-Splitter", weaponRarity: "legendary" },
  { id: "char-light", name: "Char Light", ponds: ["neomuna-pouka-pond"], realFish: "Arctic char", catchDifficulty: 3, namedAfter: "Hard Light", weaponRarity: "exotic" },
  { id: "tencheun-force", name: "Tencheun Force", ponds: ["gardens-of-esila"], realFish: "Tench", catchDifficulty: 2, namedAfter: "Techeun Force", weaponRarity: "legendary" },
  { id: "trinity-ghoulrami", name: "Trinity Ghoulrami", ponds: ["gardens-of-esila"], realFish: "Three spot gourami", catchDifficulty: 2, namedAfter: "Trinity Ghoul", weaponRarity: "exotic" },
  { id: "the-goldfishioned", name: "The Goldfishioned", ponds: ["the-landing"], realFish: "Goldfish", catchDifficulty: 1, namedAfter: "The Old Fashioned", weaponRarity: "legendary" },
  { id: "luminnow", name: "Luminnow", ponds: ["the-landing"], realFish: "Common minnow", catchDifficulty: 1, namedAfter: "Lumina", weaponRarity: "exotic" },
  { id: "froggy-notion", name: "Froggy Notion", ponds: ["dark-forest"], realFish: "Marsh frog", catchDifficulty: 2, namedAfter: "Foggy Notion", weaponRarity: "legendary" },
  { id: "lord-of-wels", name: "Lord of Wels", ponds: ["dark-forest"], realFish: "Wels catfish", catchDifficulty: 4, namedAfter: "Lord of Wolves", weaponRarity: "exotic" },
];

// The rarity of one of our own fish: its weapon's. No fish is Common, so a
// Common weapon makes an Uncommon one.
export function ownFishRarity(weaponRarity) {
  if (weaponRarity === "common") {
    return "uncommon";
  }
  return weaponRarity;
}

// Every fish, the game's own first.
export const FISH = [
  ...GAME_FISH.map((fish) => {
    return { ...fish, isFromGame: true };
  }),
  ...OWN_FISH.map((fish) => {
    return { ...fish, isFromGame: false, recordHash: null, rarity: ownFishRarity(fish.weaponRarity) };
  }),
];

// The pond with this id, or null.
export function pondById(pondId) {
  for (const pond of PONDS) {
    if (pond.id === pondId) {
      return pond;
    }
  }
  return null;
}

// The ponds players can go to.
export function openPonds() {
  return PONDS.filter((pond) => {
    return pond.isOpen;
  });
}

// True for a pond players can go to.
export function isOpenPond(pondId) {
  const pond = pondById(pondId);
  return pond !== null && pond.isOpen;
}

// True for a fish that lives in at least one open pond.
export function canCatchFish(fish) {
  return fish.ponds.some(isOpenPond);
}

// The rarity with this id, or null.
export function rarityById(rarityId) {
  for (const rarity of RARITIES) {
    if (rarity.id === rarityId) {
      return rarity;
    }
  }
  return null;
}

// The fish with this id, or null.
export function fishById(fishId) {
  for (const fish of FISH) {
    if (fish.id === fishId) {
      return fish;
    }
  }
  return null;
}

// Every fish that can be caught in this pond, in FISH order.
export function fishForPond(pondId) {
  const found = [];
  for (const fish of FISH) {
    if (fish.ponds.includes(pondId)) {
      found.push(fish);
    }
  }
  return found;
}

// Every fish of one rarity that can be caught in this pond, in FISH order.
export function fishForPondAndRarity(pondId, rarityId) {
  const found = [];
  for (const fish of fishForPond(pondId)) {
    if (fish.rarity === rarityId) {
      found.push(fish);
    }
  }
  return found;
}

// True for a pond where Vex milk drips instead of rain, and storms are
// electric sparks.
export function hasVexWeather(pondId) {
  const pond = pondById(pondId);
  return pond !== null && pond.hasVexWeather === true;
}

// True for a pond under a roof instead of a sky.
export function isUndergroundPond(pondId) {
  const pond = pondById(pondId);
  return pond !== null && pond.isUnderground === true;
}

// True for a pond indoors, where there is no weather.
export function isIndoorPond(pondId) {
  const pond = pondById(pondId);
  return pond !== null && pond.isIndoors === true;
}
