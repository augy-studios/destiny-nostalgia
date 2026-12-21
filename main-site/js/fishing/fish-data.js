// Fishing data: the three ponds, the four rarities and the 32 fish, plus the
// small lookups the rest of the fishing code uses. Pure data, no browser needed.
// Fish ids are the research slugs; recordHash is Bungie's triumph record.

export const PONDS = [
  { id: "edz", name: "The Outskirts", place: "European Dead Zone", shortName: "EDZ" },
  { id: "nessus", name: "The Cistern", place: "Nessus", shortName: "Nessus" },
  { id: "throne-world", name: "The Miasma", place: "Savathûn's Throne World", shortName: "Throne World" },
];

// Lowest rarity first.
export const RARITIES = [
  { id: "uncommon", name: "Uncommon", colour: "#366f42", glow: "#5fd17a" },
  { id: "rare", name: "Rare", colour: "#5076a3", glow: "#6aa8ff" },
  { id: "legendary", name: "Legendary", colour: "#522f65", glow: "#b57cff" },
  { id: "exotic", name: "Exotic", colour: "#ceae33", glow: "#ffd84a" },
];

// All 32 fish in research order. Kheprian Axehead turns up at every pond (the
// later game state). namedAfter is the weapon the name puns on, only where
// that is confirmed or matched in the manifest.
export const FISH = [
  {
    id: "at-least-it-s-a-carp",
    name: "At Least It's a Carp",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 1136707388,
    namedAfter: null,
    note: null,
  },
  {
    id: "cydonian-cichlid",
    name: "Cydonian Cichlid",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 3775818187,
    namedAfter: "Cydonia-AR1",
    note: null,
  },
  {
    id: "hadrian-koi",
    name: "Hadrian Koi",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 1184450997,
    namedAfter: "Hadrian-A",
    note: null,
  },
  {
    id: "minueting-mackerel",
    name: "Minueting Mackerel",
    rarity: "uncommon",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 3081348702,
    namedAfter: "Minuet-42/Minuet-12",
    note: null,
  },
  {
    id: "aachen-cichlid",
    name: "Aachen Cichlid",
    rarity: "rare",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 3821517233,
    namedAfter: "Aachen-LR2",
    note: null,
  },
  {
    id: "agronatlantic-salmon",
    name: "Agronatlantic Salmon",
    rarity: "rare",
    ponds: ["edz", "throne-world"],
    recordHash: 3998588662,
    namedAfter: "Agrona PR2/PR4",
    note: null,
  },
  {
    id: "allegrian-jack",
    name: "Allegrian Jack",
    rarity: "rare",
    ponds: ["nessus"],
    recordHash: 305477331,
    namedAfter: "Allegro-34",
    note: null,
  },
  {
    id: "azimuth-angelfish",
    name: "Azimuth Angelfish",
    rarity: "rare",
    ponds: ["edz"],
    recordHash: 2310653154,
    namedAfter: "Azimuth DSu",
    note: null,
  },
  {
    id: "chiron-s-carp",
    name: "Chiron's Carp",
    rarity: "rare",
    ponds: ["edz", "throne-world"],
    recordHash: 3420416378,
    namedAfter: null,
    note: null,
  },
  {
    id: "cuboid-cod",
    name: "Cuboid Cod",
    rarity: "rare",
    ponds: ["nessus"],
    recordHash: 1820537638,
    namedAfter: "Cuboid ARu",
    note: null,
  },
  {
    id: "cup-bearer-catfish",
    name: "Cup Bearer Catfish",
    rarity: "rare",
    ponds: ["throne-world"],
    recordHash: 2468256932,
    namedAfter: "Cup-Bearer SA/2",
    note: null,
  },
  {
    id: "golden-trevallyhoo",
    name: "Golden Trevallyhoo",
    rarity: "rare",
    ponds: ["edz", "nessus"],
    recordHash: 583260973,
    namedAfter: null,
    note: null,
  },
  {
    id: "gusevian-gar",
    name: "Gusevian Gar",
    rarity: "rare",
    ponds: ["throne-world"],
    recordHash: 151832733,
    namedAfter: "Guseva-C",
    note: null,
  },
  {
    id: "hardcase-haddock",
    name: "Hardcase Haddock",
    rarity: "rare",
    ponds: ["edz", "nessus"],
    recordHash: 2612359540,
    namedAfter: null,
    note: null,
  },
  {
    id: "koi-cirrus",
    name: "Koi Cirrus",
    rarity: "rare",
    ponds: ["throne-world", "nessus"],
    recordHash: 3914115223,
    namedAfter: "Psi Cirrus II",
    note: null,
  },
  {
    id: "lamian-lobster",
    name: "Lamian Lobster",
    rarity: "rare",
    ponds: ["edz", "throne-world"],
    recordHash: 1099115065,
    namedAfter: "Lamia HC2",
    note: null,
  },
  {
    id: "madrugadan-mackerel",
    name: "Madrugadan Mackerel",
    rarity: "rare",
    ponds: ["edz", "nessus"],
    recordHash: 4165738920,
    namedAfter: "Madrugada SR2",
    note: null,
  },
  {
    id: "traxian-toad",
    name: "Traxian Toad",
    rarity: "rare",
    ponds: ["throne-world", "nessus"],
    recordHash: 1504217571,
    namedAfter: null,
    note: null,
  },
  {
    id: "cod-duello",
    name: "Cod Duello",
    rarity: "legendary",
    ponds: ["nessus"],
    recordHash: 938043848,
    namedAfter: "Code Duello",
    note: null,
  },
  {
    id: "deafening-whisker",
    name: "Deafening Whisker",
    rarity: "legendary",
    ponds: ["throne-world"],
    recordHash: 2440190801,
    namedAfter: "Deafening Whisper",
    note: null,
  },
  {
    id: "drangelfish-baroque",
    name: "Drangelfish (Baroque)",
    rarity: "legendary",
    ponds: ["edz"],
    recordHash: 2295044628,
    namedAfter: "Drang (Baroque)",
    note: null,
  },
  {
    id: "galliard-trevally",
    name: "Galliard Trevally",
    rarity: "legendary",
    ponds: ["edz", "nessus"],
    recordHash: 3982872811,
    namedAfter: "Galliard-42",
    note: null,
  },
  {
    id: "gnawing-hun-gar",
    name: "Gnawing Hun Gar",
    rarity: "legendary",
    ponds: ["throne-world"],
    recordHash: 729316630,
    namedAfter: "Gnawing Hunger",
    note: null,
  },
  {
    id: "ignition-toad",
    name: "Ignition Toad",
    rarity: "legendary",
    ponds: ["throne-world", "nessus"],
    recordHash: 3824155546,
    namedAfter: null,
    note: null,
  },
  {
    id: "no-turning-jack",
    name: "No Turning Jack",
    rarity: "legendary",
    ponds: ["nessus"],
    recordHash: 307419853,
    namedAfter: "No Turning Back",
    note: null,
  },
  {
    id: "salvager-s-salmon",
    name: "Salvager's Salmon",
    rarity: "legendary",
    ponds: ["edz", "throne-world"],
    recordHash: 4013700867,
    namedAfter: "Salvager's Salvo",
    note: null,
  },
  {
    id: "servant-lobster",
    name: "Servant Lobster",
    rarity: "legendary",
    ponds: ["edz", "throne-world"],
    recordHash: 2811057884,
    namedAfter: "Servant Leader",
    note: null,
  },
  {
    id: "temptation-s-haddock",
    name: "Temptation's Haddock",
    rarity: "legendary",
    ponds: ["edz", "nessus"],
    recordHash: 686316983,
    namedAfter: "Temptation's Hook",
    note: null,
  },
  {
    id: "aeonian-alpha-betta",
    name: "Aeonian Alpha-Betta",
    rarity: "exotic",
    ponds: ["edz"],
    recordHash: 3215008487,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Cunning.",
  },
  {
    id: "kheprian-axehead",
    name: "Kheprian Axehead",
    rarity: "exotic",
    ponds: ["edz", "nessus", "throne-world"],
    recordHash: 3045091722,
    namedAfter: null,
    note: "The one Exotic that turns up at every pond.",
  },
  {
    id: "vexing-placoderm",
    name: "Vexing Placoderm",
    rarity: "exotic",
    ponds: ["nessus"],
    recordHash: 4065264321,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Ambition.",
  },
  {
    id: "whispering-mothcarp",
    name: "Whispering Mothcarp",
    rarity: "exotic",
    ponds: ["throne-world"],
    recordHash: 3821744120,
    namedAfter: null,
    note: "In the game, your first one unlocked a Broken Blade called Strife.",
  },];

// The pond with this id, or null.
export function pondById(pondId) {
  for (const pond of PONDS) {
    if (pond.id === pondId) {
      return pond;
    }
  }
  return null;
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
