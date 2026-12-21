// Destinillion's prompt catalogue: every "Name a ..." template, which rows
// answer it, and the data guess (prior) of how often each answer is given.
// Pure (no DOM, no fetch, no Math.random, no Date). The tier bands and the
// distance each one flies (rarityOf) live in the rules file, destinillion.js,
// because they are scoring: changing them changes scores, so they sit beside
// rulesVersion. SMOOTHING_PLAYERS here also sets how many counted players a
// prompt needs before an answer can be One in a Destinillion
// (TOP_TIER_MIN_PLAYERS there), so changing it is a rules change too.
//
// Template (one entry of TEMPLATES, in a fixed order):
//
//   { id: "wx-hand-cannon",        // at most 40 characters. A STORED KEY: it keys
//                                  // the counts table and goes in contexts, so it
//                                  // is never renamed; a new meaning gets a new id
//     group: "weapons",            // topic group: at most one prompt per group in a set
//     kind: "weapon",              // the name list it is answered from (names KINDS)
//     text: "Name an Exotic hand cannon",
//     faction: "hive",             // optional: the race the prompt is about. At most
//                                  // one prompt per faction in a set, and the daily
//                                  // set rotates through ENEMY_FACTIONS
//     mixesTiers: true,            // optional: the Exotic popularity factor applies
//     mixesKinds: true,            // optional: the expansion / raid factors apply
//     expect: { includes: ["Golgoroth"], excludes: ["Zavala"] },
//                                  // optional: names that must be (or must not be)
//                                  // among the answers before the template plays.
//                                  // This is how prompts whose rows are incomplete
//                                  // or wrong without migration 008 stay off until
//                                  // the data is right, then turn on by themselves
//     accepts(row, table, facts, entry)
//                                  // whether one row answers it (facts: see dataFacts;
//                                  // entry: the kind entry the row belongs to, for
//                                  // the games of a weapon stored under two names)
//     answers(data) -> rows        // the rows that answer it (before merging)
//   }
//
// A template plays only while it QUALIFIES, checked every time a set is built,
// because data changes (migration 008 adds rows at any time):
//   MIN_ANSWERS <= answers <= MAX_ANSWERS,
//   answers <= MAX_KIND_SHARE_PERCENT % of suggestionEntries(kind, data), and
//   its expect names hold.
// So templates that need 008's rows switch themselves on once the rows exist.
//
// AnswerEntry (what templateAnswers returns, merged by key, sorted by keys[0]):
//
//   { name: "Thorn", keys: ["thorn"], aliases: [], weight: 18 }
//   weight is popularity(): a positive whole number, higher = named more often.
//
// Columns the templates may read (and nothing heavier; never lore or summary):
//   weapons      slug, name, games, tier, weapon_type, element_slug, foundry, details (source, variants)
//   armor        slug, name, games, tier, armor_type, class_slug
//   characters   slug, name, games, aliases, species, affiliation, role, first_appearance
//   bosses       slug, name, games, species_slug, activity_slug
//   vendors      slug, name, games, location, character_slug
//   activities   slug, name, games, kind, destination_slug, introduced_in, released_on
//   destinations slug, name, games, body, kind, introduced_in, vaulted_in
//   releases     slug, name, games, kind, released_on, ended_on, year_label
//   subclasses   slug, name, games, class_slug, element_slug, introduced_in, supers
//   factions     slug, name, games, kind, species_slug
//   species      slug, name, games, kind

import { answerKey, kindEntries, suggestionEntries, textOf } from "./destinillion-names.js";

// A template needs at least this many answers to play.
export const MIN_ANSWERS = 8;
// ... and at most this many (the context size budget).
export const MAX_ANSWERS = 60;
// ... and its answers may be at most this share of the dropdown's list, so
// picking any suggestion is not a sure answer.
export const MAX_KIND_SHARE_PERCENT = 50;

// The weight the data guess keeps in the blend, in players: the prior counts
// as if this many players had answered. It never switches off, so a few
// counted players can never make every unnamed answer look Exotic.
export const SMOOTHING_PLAYERS = 20;

// The info base tables whose wiki fame (destinycorridors_fame, filled by
// scripts/sync-fame.mjs, read by the server into data.fame) moves the data
// guess. Supers are left out: Destinypedia's Destiny 2 Super pages are
// stubs, so their fame would favour Destiny 1's Supers.
export const FAME_KINDS = [
  "weapons", "armor", "characters", "bosses", "activities", "destinations",
  "releases", "subclasses", "factions", "species",
];

// Fame in thousandths (0 to 1000) for a row the fame table has no score for
// (an answer added since the last sync): the value that leaves its weight
// where it was (500 + 1.5 * 333 = 1000, see famed).
const NEUTRAL_FAME_PERMILLE = 333;

// The enemy races a prompt can be about. A set holds at most one prompt per
// race, and the daily set prefers races not seen in recent days, so no one
// race dominates.
export const ENEMY_FACTIONS = ["eliksni", "cabal", "vex", "hive", "taken", "scorn", "dread"];

// The topic groups, in a fixed order. A set holds at most one prompt from
// each, so no two prompts come from the same table or topic.
export const GROUPS = ["weapons", "armour", "characters", "bosses", "activities", "destinations", "releases", "subclasses", "factions"];

// Exact weapons details.source strings for each source group (never substring
// matching: "Crota's Bane" is not Crota's End, and "Leviathan, Eater of
// Worlds raid lair" is not the Leviathan raid). The fixture test fails when a
// template that played with the live data drops below MIN_ANSWERS.
export const SOURCE_GROUPS = {
  "vault-of-glass": ["Vault of Glass", "\"Vault of Glass\" Raid"],
  "crotas-end": ["Crota's End", "\"Crota's End\" Raid"],
  "kings-fall": ["King's Fall", "\"King's Fall\" Raid"],
  "wrath-of-the-machine": ["Wrath of the Machine"],
  leviathan: ["Leviathan raid"],
  "last-wish": ["Last Wish raid"],
  "garden-of-salvation": ["\"Garden of Salvation\" Raid"],
  "deep-stone-crypt": ["\"Deep Stone Crypt\" Raid"],
  "vow-of-the-disciple": ["\"Vow of the Disciple\" Raid"],
  "root-of-nightmares": ["\"Root of Nightmares\" Raid"],
  "salvations-edge": ["\"Salvation's Edge\" Raid"],
  "desert-perpetual": ["\"The Desert Perpetual\" Raid", "\"The Desert Perpetual\" Epic Raid"],
  prophecy: ["\"Prophecy\" Dungeon"],
  duality: ["Dungeon \"Duality\""],
  "spire-of-the-watcher": ["\"Spire of the Watcher\" Dungeon"],
  "ghosts-of-the-deep": ["\"Ghosts of the Deep\" Dungeon"],
  "warlords-ruin": ["\"Warlord's Ruin\" Dungeon"],
  "vespers-host": ["Vesper's Host"],
  equilibrium: ["Equilibrium"],
  "sundered-doctrine": ["Sundered Doctrine"],
  trials: [
    "Trials of Osiris",
    "Trials of Osiris Challenges",
    "Trials of Osiris Wins",
    "Flawless Chest in Trials of Osiris",
    "Complete Trials tickets and earn rank-up packages from the Emissary of the Nine",
    "Complete a flawless Trials ticket",
  ],
  "iron-banner": [
    "Iron Banner",
    "Complete Iron Banner matches and earn rank-up packages from Lord Saladin",
    "Lady Efrideet",
    "Iron Banner Salvager's Salvo Armament",
    "Salvager's Salvo Armament Quest",
    "Associated Iron Banner Quest",
  ],
  gambit: [
    "Gambit",
    "Complete Gambit matches and earn rank-up packages from the Drifter",
    "Complete Gambit Prime matches and increase your rank",
    "Complete this weapon's associated Gambit quest",
    "Associated Gambit Quest",
    "The Drifter",
  ],
  "prison-of-elders": ["Prison of Elders", "Challenge of the Elders"],
  "black-armory": ["Crafted in a Black Armory forge"],
  menagerie: ["Acquired from the Menagerie aboard the Leviathan"],
  dawning: ["Earned during the seasonal Dawning event", "The Dawning", "Dawning 2022"],
  "festival-of-the-lost": ["Festival of the Lost", "Festival of the Lost 2019"],
  grandmaster: [
    "Grandmaster Nightfall",
    "Season of the Chosen Nightfall Grandmaster",
    "Season of the Splicer Nightfall Grandmaster",
    "Season of the Lost Nightfall Grandmaster",
    "Season of the Risen Nightfall Grandmaster",
    "Season of the Haunted Nightfall Grandmaster",
    "Season of Plunder Grandmaster Nightfall",
    "Season of the Seraph Grandmaster Nightfall",
  ],
  "guardian-games": ["Guardian Games", "Guardian Games 2022", "Guardian Games 2023", "Guardian Games 2024", "Guardian Games 2025"],
};

// Which kind a community question's category is answered from.
export const BONUS_KIND_OF_CATEGORY = {
  weapon: "weapon",
  armor: "armour",
  character: "character-or-boss",
  boss: "character-or-boss",
  location: "destination",
  activity: "activity",
  lore: "any",
  general: "any",
};

// Weapons that had another type in Destiny 1 than the one stored (one row
// per name keeps the Destiny 2 type), keyed by answerKey(name): Sleeper
// Simulant was a Destiny 1 fusion rifle.
const EXTRA_WEAPON_TYPES = {
  sleepersimulant: ["Fusion Rifle"],
};

// Weapons that come from a source group their details.source does not name,
// keyed by answerKey(name): Outbreak Prime's quest was found inside Wrath of
// the Machine, but its Destiny 1 source reads only "Quest", "Rise of Iron".
const EXTRA_WEAPON_SOURCES = {
  outbreakprime: ["wrath-of-the-machine"],
};

// In Destiny 1 a world Exotic's source list names every place an Exotic
// engram could drop ("Nightfall", "Strike", "Crucible", "Vault of Glass",
// "Xûr, Agent of the Nine" ...). Such a list says nothing about where the
// weapon really comes from, so it is not used for source prompts: a Destiny 1
// list with one of these words and at least BROAD_LIST_LENGTH entries is
// skipped. Real raid and activity loot has short lists ("Vault of Glass",
// "Raid Reprise"; "Prison of Elders", "Strike").
const BROAD_DROP_WORDS = ["Nightfall", "Strike", "Crucible", "Xûr, Agent of the Nine", "Exotic Bounty"];
const BROAD_LIST_LENGTH = 3;

// ---------------------------------------------------------------------------
// Facts about the data that many templates need, worked out once per data
// object.
// ---------------------------------------------------------------------------

// The rows of one table, or [] when the data does not have it.
function rowsOf(data, table) {
  if (data === null || data === undefined || !Array.isArray(data[table])) {
    return [];
  }
  return data[table].filter((row) => {
    return row !== null && typeof row === "object";
  });
}

// The games a row is in (["d1"], ["d2"] or both); a Super takes its
// subclass's.
function gamesOf(row) {
  let games = row.games;
  if (!Array.isArray(games) && row.subclass !== null && row.subclass !== undefined) {
    games = row.subclass.games;
  }
  if (!Array.isArray(games)) {
    return [];
  }
  return games;
}

// Whether a row is in one game.
function isIn(row, game) {
  return gamesOf(row).includes(game);
}

// Whether a row is in that game and no other.
function isOnlyIn(row, game) {
  const games = gamesOf(row);
  return games.length === 1 && games[0] === game;
}

// The games of every row an entry was made from together: "The 4th
// Horseman" (Destiny 1) and "The Fourth Horseman" (Destiny 2) are one
// entry, in both games. Used by the "only in Destiny 1" and "in both games"
// gear prompts.
function entryGames(entry) {
  const games = new Set();
  for (const source of entry.sources) {
    for (const game of gamesOf(source.row)) {
      games.add(game);
    }
  }
  return { games: [...games].sort() };
}

const keptFacts = new WeakMap();

// The facts every template may ask about, for one data object:
//   releaseOrder        Map release slug -> its place in time (released_on, then slug)
//   releaseBySlug       Map release slug -> release row
//   activityBySlug      Map activity slug -> activity row
//   vendorCharacters    Set of character slugs that are vendors
//   towerVendors        ... vendors in the Tower
//   fieldVendors        ... vendors anywhere else (or with no location)
//   activitySpecies     Map activity slug -> Set of its bosses' species
export function dataFacts(data) {
  if (data === null || typeof data !== "object") {
    return dataFacts({});
  }
  const kept = keptFacts.get(data);
  if (kept !== undefined) {
    return kept;
  }
  const releases = rowsOf(data, "releases")
    .filter((release) => {
      return typeof release.slug === "string";
    })
    .sort((firstRelease, secondRelease) => {
      const firstDate = textOf(firstRelease.released_on);
      const secondDate = textOf(secondRelease.released_on);
      if (firstDate !== secondDate) {
        if (firstDate < secondDate) {
          return -1;
        }
        return 1;
      }
      if (firstRelease.slug < secondRelease.slug) {
        return -1;
      }
      if (firstRelease.slug > secondRelease.slug) {
        return 1;
      }
      return 0;
    });
  const releaseOrder = new Map();
  releases.forEach((release, releaseIndex) => {
    releaseOrder.set(release.slug, releaseIndex);
  });

  const activityBySlug = new Map();
  for (const activity of rowsOf(data, "activities")) {
    activityBySlug.set(activity.slug, activity);
  }

  const vendorCharacters = new Set();
  const towerVendors = new Set();
  const fieldVendors = new Set();
  for (const vendor of rowsOf(data, "vendors")) {
    if (typeof vendor.character_slug !== "string" || vendor.character_slug === "") {
      continue;
    }
    vendorCharacters.add(vendor.character_slug);
    if (vendor.location === "the-tower") {
      towerVendors.add(vendor.character_slug);
    } else {
      fieldVendors.add(vendor.character_slug);
    }
  }

  const activitySpecies = new Map();
  for (const boss of rowsOf(data, "bosses")) {
    if (typeof boss.activity_slug !== "string" || typeof boss.species_slug !== "string") {
      continue;
    }
    if (!activitySpecies.has(boss.activity_slug)) {
      activitySpecies.set(boss.activity_slug, new Set());
    }
    activitySpecies.get(boss.activity_slug).add(boss.species_slug);
  }

  const releaseBySlug = new Map();
  for (const release of releases) {
    releaseBySlug.set(release.slug, release);
  }

  const facts = { releaseOrder, releaseBySlug, activityBySlug, vendorCharacters, towerVendors, fieldVendors, activitySpecies };
  keptFacts.set(data, facts);
  return facts;
}

// Whether a release slug comes at or after another in time. False when
// either is unknown.
function isOnOrAfter(facts, releaseSlug, fromSlug) {
  const releaseIndex = facts.releaseOrder.get(releaseSlug);
  const fromIndex = facts.releaseOrder.get(fromSlug);
  if (releaseIndex === undefined || fromIndex === undefined) {
    return false;
  }
  return releaseIndex >= fromIndex;
}

// Whether a release slug comes before another in time. False when either is
// unknown.
function isBefore(facts, releaseSlug, fromSlug) {
  const releaseIndex = facts.releaseOrder.get(releaseSlug);
  const fromIndex = facts.releaseOrder.get(fromSlug);
  if (releaseIndex === undefined || fromIndex === undefined) {
    return false;
  }
  return releaseIndex < fromIndex;
}

// Whether a Destiny 1 source list is a world Exotic's list of every place an
// engram could drop (see BROAD_DROP_WORDS).
function isBroadDropList(game, list) {
  if (game !== "d1" || list.length < BROAD_LIST_LENGTH) {
    return false;
  }
  return list.some((item) => {
    return BROAD_DROP_WORDS.includes(textOf(item));
  });
}

// Every details.source string of a weapon, from every game, leaving out
// Destiny 1's broad engram lists.
function sourcesOf(row) {
  if (row.details === null || typeof row.details !== "object") {
    return [];
  }
  const source = row.details.source;
  if (source === null || typeof source !== "object") {
    return [];
  }
  const strings = [];
  for (const [game, value] of Object.entries(source)) {
    if (Array.isArray(value)) {
      if (isBroadDropList(game, value)) {
        continue;
      }
      for (const item of value) {
        strings.push(textOf(item));
      }
    } else if (typeof value === "string") {
      strings.push(value);
    }
  }
  return strings;
}

// Whether a weapon comes from one of SOURCE_GROUPS.
function isFromSource(row, sourceGroup) {
  const extraSources = EXTRA_WEAPON_SOURCES[answerKey(row.name)];
  if (Array.isArray(extraSources) && extraSources.includes(sourceGroup)) {
    return true;
  }
  const wanted = SOURCE_GROUPS[sourceGroup];
  return sourcesOf(row).some((sourceText) => {
    return wanted.includes(sourceText);
  });
}

// Whether a weapon is of one type in either game.
function isWeaponType(row, weaponType) {
  if (row.weapon_type === weaponType) {
    return true;
  }
  const extraTypes = EXTRA_WEAPON_TYPES[answerKey(row.name)];
  return Array.isArray(extraTypes) && extraTypes.includes(weaponType);
}

// The activity a boss is fought in, or null.
function bossActivity(facts, boss) {
  const activity = facts.activityBySlug.get(boss.activity_slug);
  if (activity === undefined) {
    return null;
  }
  return activity;
}

// ---------------------------------------------------------------------------
// The catalogue
// ---------------------------------------------------------------------------

// Makes a template from its settings, adding answers(data): the rows of the
// template's kind that it accepts, in kind order.
function makeTemplate(settings) {
  const template = { ...settings };
  template.answers = function answers(data) {
    const facts = dataFacts(data);
    const rows = [];
    for (const entry of kindEntries(template.kind, data)) {
      for (const source of entry.sources) {
        if (template.accepts(source.row, source.table, facts, entry)) {
          rows.push(source.row);
        }
      }
    }
    return rows;
  };
  return template;
}

// The lower-case words of a weapon type, for prompt wording and ids.
function lowerWords(text) {
  return text.toLowerCase();
}

// The id part for a text: lower case words joined by hyphens.
function idPart(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// "a" or "an" for the word that follows.
function articleFor(word) {
  if (/^[aeiou]/i.test(word)) {
    return "an";
  }
  return "a";
}

const templates = [];

// Adds one template to the catalogue.
function addTemplate(settings) {
  templates.push(makeTemplate(settings));
}

// --- Weapons: Exotic by type ------------------------------------------------

const EXOTIC_WEAPON_TYPES = [
  "Hand Cannon", "Auto Rifle", "Scout Rifle", "Sniper Rifle", "Pulse Rifle", "Fusion Rifle", "Sword", "Shotgun",
  "Machine Gun", "Grenade Launcher", "Trace Rifle", "Sidearm", "Rocket Launcher", "Combat Bow",
];
for (const weaponType of EXOTIC_WEAPON_TYPES) {
  let wording = lowerWords(weaponType);
  if (weaponType === "Combat Bow") {
    wording = "bow";
  }
  addTemplate({
    id: `wx-${idPart(weaponType)}`,
    group: "weapons",
    kind: "weapon",
    text: `Name an Exotic ${wording}`,
    accepts(row) {
      return row.tier === "Exotic" && isWeaponType(row, weaponType);
    },
  });
}

addTemplate({
  id: "wx-smg-sidearm",
  group: "weapons",
  kind: "weapon",
  text: "Name an Exotic submachine gun or sidearm",
  accepts(row) {
    return row.tier === "Exotic" && (isWeaponType(row, "Submachine Gun") || isWeaponType(row, "Sidearm"));
  },
});
addTemplate({
  id: "wx-lfr-glaive",
  group: "weapons",
  kind: "weapon",
  text: "Name an Exotic linear fusion rifle or glaive",
  accepts(row) {
    return row.tier === "Exotic" && (isWeaponType(row, "Linear Fusion Rifle") || isWeaponType(row, "Glaive"));
  },
});
addTemplate({
  id: "wx-d1only",
  group: "weapons",
  kind: "weapon",
  text: "Name an Exotic weapon that was only in Destiny 1",
  accepts(row, table, facts, entry) {
    return row.tier === "Exotic" && isOnlyIn(entryGames(entry), "d1");
  },
});
addTemplate({
  id: "wx-both",
  group: "weapons",
  kind: "weapon",
  text: "Name an Exotic weapon that's in both Destiny 1 and Destiny 2",
  accepts(row, table, facts, entry) {
    const games = entryGames(entry);
    return row.tier === "Exotic" && isIn(games, "d1") && isIn(games, "d2");
  },
});
addTemplate({
  id: "wx-d1",
  group: "weapons",
  kind: "weapon",
  text: "Name an Exotic weapon from Destiny 1",
  accepts(row) {
    return row.tier === "Exotic" && isIn(row, "d1");
  },
});

// Exotic weapons by damage type.
const ELEMENT_NAMES = { solar: "Solar", arc: "Arc", void: "Void", kinetic: "Kinetic" };
for (const [elementSlug, elementName] of Object.entries(ELEMENT_NAMES)) {
  addTemplate({
    id: `wx-${elementSlug}`,
    group: "weapons",
    kind: "weapon",
    text: `Name ${articleFor(elementName)} ${elementName} Exotic weapon`,
    accepts(row) {
      return row.tier === "Exotic" && row.element_slug === elementSlug;
    },
  });
}
addTemplate({
  id: "wx-darkness",
  group: "weapons",
  kind: "weapon",
  text: "Name a Stasis or Strand Exotic weapon",
  accepts(row) {
    return row.tier === "Exotic" && (row.element_slug === "stasis" || row.element_slug === "strand");
  },
});

// --- Weapons: Legendary by type (only the types small enough) ---------------

const LEGENDARY_WEAPON_TYPES = { Glaive: "glaive", "Trace Rifle": "trace rifle", "Linear Fusion Rifle": "linear fusion rifle", "Combat Bow": "bow" };
for (const [weaponType, wording] of Object.entries(LEGENDARY_WEAPON_TYPES)) {
  addTemplate({
    id: `wl-${idPart(weaponType)}`,
    group: "weapons",
    kind: "weapon",
    text: `Name a Legendary ${wording}`,
    accepts(row) {
      return row.tier === "Legendary" && row.weapon_type === weaponType;
    },
  });
}

// --- Weapons: foundries (migration 006's column; no answers without it) -----

const FOUNDRIES = { Veist: "veist", FOTC: "fotc", "Field-Forged": "field-forged", "Tex Mechanica": "tex-mechanica" };
for (const [foundry, idName] of Object.entries(FOUNDRIES)) {
  addTemplate({
    id: `wf-${idName}`,
    group: "weapons",
    kind: "weapon",
    text: `Name a ${foundry} weapon`,
    mixesTiers: true,
    accepts(row) {
      return row.foundry === foundry;
    },
  });
}

// --- Weapons: where they come from -----------------------------------------
// [id part, source group, wording, the enemy race fought there or null]

const WEAPON_SOURCES = [
  ["vault-of-glass", "Name a weapon from Vault of Glass", "vex"],
  ["crotas-end", "Name a weapon from Crota's End", "hive"],
  ["kings-fall", "Name a weapon from King's Fall", "hive"],
  ["wrath-of-the-machine", "Name a weapon from Wrath of the Machine", "eliksni"],
  ["leviathan", "Name a weapon from the Leviathan raid", "cabal"],
  ["last-wish", "Name a weapon from Last Wish", "taken"],
  ["garden-of-salvation", "Name a weapon from Garden of Salvation", "vex"],
  ["deep-stone-crypt", "Name a weapon from Deep Stone Crypt", "eliksni"],
  ["vow-of-the-disciple", "Name a weapon from Vow of the Disciple", "scorn"],
  ["root-of-nightmares", "Name a weapon from Root of Nightmares", null],
  ["salvations-edge", "Name a weapon from Salvation's Edge", null],
  ["desert-perpetual", "Name a weapon from The Desert Perpetual", "vex"],
  ["prophecy", "Name a weapon from the Prophecy dungeon", "taken"],
  ["duality", "Name a weapon from the Duality dungeon", "cabal"],
  ["spire-of-the-watcher", "Name a weapon from Spire of the Watcher", "vex"],
  ["ghosts-of-the-deep", "Name a weapon from Ghosts of the Deep", "hive"],
  ["warlords-ruin", "Name a weapon from Warlord's Ruin", "taken"],
  ["vespers-host", "Name a weapon from Vesper's Host", "eliksni"],
  ["equilibrium", "Name a weapon from the Equilibrium dungeon", null],
  ["trials", "Name a weapon from Trials of Osiris", null],
  ["iron-banner", "Name an Iron Banner weapon", null],
  ["gambit", "Name a Gambit weapon", null],
  ["prison-of-elders", "Name a weapon from Prison of Elders", null],
  ["black-armory", "Name a Black Armory weapon", null],
  ["menagerie", "Name a weapon from the Menagerie", null],
  ["dawning", "Name a weapon from the Dawning", null],
  ["festival-of-the-lost", "Name a weapon from Festival of the Lost", null],
  ["grandmaster", "Name a weapon from Grandmaster Nightfalls", null],
  ["guardian-games", "Name a weapon from Guardian Games", null],
];
for (const [sourceGroup, wording, faction] of WEAPON_SOURCES) {
  const settings = {
    id: `ws-${sourceGroup}`,
    group: "weapons",
    kind: "weapon",
    text: wording,
    mixesTiers: true,
    accepts(row) {
      return isFromSource(row, sourceGroup);
    },
  };
  if (faction !== null) {
    settings.faction = faction;
  }
  addTemplate(settings);
}

// Newer raids and dungeons each drop only five to seven weapons, too few for
// a prompt of their own, so they are also asked about together.
const WEAPON_SOURCE_SETS = [
  ["ws-raids-2020-on", "Name a weapon from a raid first released in 2020 or later", ["deep-stone-crypt", "vow-of-the-disciple", "root-of-nightmares", "salvations-edge", "desert-perpetual"]],
  ["ws-dungeons-2022-on", "Name a weapon from a dungeon first released in 2022 or later", ["duality", "spire-of-the-watcher", "ghosts-of-the-deep", "warlords-ruin", "vespers-host", "sundered-doctrine", "equilibrium"]],
];
for (const [templateId, wording, sourceGroups] of WEAPON_SOURCE_SETS) {
  addTemplate({
    id: templateId,
    group: "weapons",
    kind: "weapon",
    text: wording,
    mixesTiers: true,
    accepts(row) {
      return sourceGroups.some((sourceGroup) => {
        return isFromSource(row, sourceGroup);
      });
    },
  });
}

// --- Armour: Exotic armour -------------------------------------------------

const CLASS_NAMES = { titan: "Titan", hunter: "Hunter", warlock: "Warlock" };
const ARMOUR_PIECES = [
  ["helmet", "Helmet", "Exotic helmet"],
  ["gauntlets", "Gauntlets", "Exotic pair of gauntlets"],
  ["chest", "Chest Armor", "Exotic chest armour"],
  ["legs", "Leg Armor", "Exotic leg armour"],
];
for (const [classSlug, className] of Object.entries(CLASS_NAMES)) {
  for (const [idName, armourType, wording] of ARMOUR_PIECES) {
    addTemplate({
      id: `ax-${classSlug}-${idName}`,
      group: "armour",
      kind: "armour",
      text: `Name a ${className} ${wording}`,
      accepts(row) {
        return row.tier === "Exotic" && row.class_slug === classSlug && row.armor_type === armourType;
      },
    });
  }
}
for (const [classSlug, className] of Object.entries(CLASS_NAMES)) {
  addTemplate({
    id: `ax-${classSlug}`,
    group: "armour",
    kind: "armour",
    text: `Name an Exotic ${className} armour piece`,
    accepts(row) {
      return row.tier === "Exotic" && row.class_slug === classSlug;
    },
  });
}
addTemplate({
  id: "ax-class-item",
  group: "armour",
  kind: "armour",
  text: "Name an Exotic cloak, mark or bond",
  accepts(row) {
    return row.tier === "Exotic" && ["Warlock Bond", "Hunter Cloak", "Titan Mark"].includes(row.armor_type);
  },
});
addTemplate({
  id: "ax-d1only",
  group: "armour",
  kind: "armour",
  text: "Name an Exotic armour piece that was only in Destiny 1",
  accepts(row, table, facts, entry) {
    return row.tier === "Exotic" && isOnlyIn(entryGames(entry), "d1");
  },
});
addTemplate({
  id: "ax-both",
  group: "armour",
  kind: "armour",
  text: "Name an Exotic armour piece that's in both Destiny 1 and Destiny 2",
  accepts(row, table, facts, entry) {
    const games = entryGames(entry);
    return row.tier === "Exotic" && isIn(games, "d1") && isIn(games, "d2");
  },
});

// --- Characters --------------------------------------------------------------
// The well-known names in `expect` keep a template off while the characters
// table is missing them (before migration 008): a prompt about "any vendor"
// must not mark Eva Levante wrong.

addTemplate({
  id: "ch-all",
  group: "characters",
  kind: "character",
  text: "Name a Destiny character",
  expect: { includes: ["Eva Levante", "Lakshmi-2", "Tyra Karn", "Toland"] },
  accepts(row, table) {
    return table === "characters";
  },
});
addTemplate({
  id: "ch-d1",
  group: "characters",
  kind: "character",
  text: "Name a character from Destiny 1",
  expect: { includes: ["Eva Levante", "Lakshmi-2", "Tyra Karn"] },
  accepts(row) {
    return isIn(row, "d1");
  },
});
addTemplate({
  id: "ch-d2new",
  group: "characters",
  kind: "character",
  text: "Name a character who first appeared in Destiny 2",
  // A character's first appearance is the release in first_appearance;
  // games is no guide, because a character Destiny 1's grimoire mentions is
  // stored in both games (Osiris, Savathûn). Only a character with no
  // first_appearance falls back to being in Destiny 2 alone. Before
  // migration 008 the Spider was marked as in Destiny 1 and Brother Vance as
  // Destiny 2 only, and Saint-14 waits for a first_appearance (Curse of
  // Osiris; mentioned in Destiny 1, first seen in Destiny 2). Amanda
  // Holliday, the Tower's shipwright from Destiny 1's launch, is stored as
  // first appearing in Destiny 2 until migration 010.
  expect: { includes: ["Hawthorne", "Devrim Kay", "Spider", "Osiris", "Saint-14"], excludes: ["Brother Vance", "Amanda Holliday"] },
  accepts(row, table, facts) {
    if (typeof row.first_appearance === "string" && row.first_appearance !== "") {
      const release = facts.releaseBySlug.get(row.first_appearance);
      return release !== undefined && isOnlyIn(release, "d2");
    }
    return isOnlyIn(row, "d2");
  },
});
addTemplate({
  id: "ch-human",
  group: "characters",
  kind: "character",
  text: "Name a human character",
  faction: "human",
  expect: { includes: ["Ana Bray", "Eva Levante"], excludes: ["Zavala"] },
  accepts(row) {
    return row.species === "human";
  },
});
addTemplate({
  id: "ch-awoken",
  group: "characters",
  kind: "character",
  text: "Name an Awoken character",
  faction: "awoken",
  expect: { includes: ["Zavala"] },
  accepts(row) {
    return row.species === "awoken";
  },
});
addTemplate({
  id: "ch-exo",
  group: "characters",
  kind: "character",
  text: "Name an Exo character",
  faction: "exo",
  accepts(row) {
    return row.species === "exo";
  },
});
addTemplate({
  id: "ch-vanguard",
  group: "characters",
  kind: "character",
  text: "Name a character who works with the Vanguard",
  faction: "guardians",
  // Sloane, the Vanguard's Deputy Commander, is stored with affiliation
  // "Titan" until migration 010, and Eris Morn, Ana Bray and Osiris (whose
  // Destinypedia infoboxes list the Vanguard) under other affiliations.
  expect: { includes: ["Sloane", "Eris Morn", "Ana Bray", "Osiris"] },
  accepts(row) {
    return row.affiliation === "vanguard";
  },
});
addTemplate({
  id: "ch-iron-lord",
  group: "characters",
  kind: "character",
  text: "Name an Iron Lord",
  faction: "guardians",
  accepts(row) {
    return row.affiliation === "iron-lords";
  },
});
addTemplate({
  id: "ch-forsaken-on",
  group: "characters",
  kind: "character",
  text: "Name a character who first appeared in Forsaken or later",
  expect: { includes: ["Spider", "Empress Caiatl"] },
  accepts(row, table, facts) {
    return isOnOrAfter(facts, row.first_appearance, "forsaken");
  },
});
addTemplate({
  id: "ch-vendor",
  group: "characters",
  kind: "character",
  text: "Name a vendor",
  expect: { includes: ["Eva Levante", "Lakshmi-2", "Arach Jalaal", "Tyra Karn"] },
  accepts(row, table, facts) {
    return facts.vendorCharacters.has(row.slug);
  },
});
addTemplate({
  id: "ch-tower-vendor",
  group: "characters",
  kind: "character",
  text: "Name a vendor in the Tower",
  // Xûr (in the Tower Bazaar since The Final Shape, and at Tower spots in
  // Destiny 1), Hawthorne (who moved to the Tower) and Eris Morn (in the
  // Tower in Destiny 1) need vendors rows in the Tower, which migration 010
  // adds.
  expect: { includes: ["Eva Levante", "Lakshmi-2", "Arach Jalaal", "Xûr", "Hawthorne", "Eris Morn"] },
  accepts(row, table, facts) {
    return facts.towerVendors.has(row.slug);
  },
});
addTemplate({
  id: "ch-field-vendor",
  group: "characters",
  kind: "character",
  text: "Name a vendor outside the Tower",
  expect: { includes: ["Tyra Karn"] },
  accepts(row, table, facts) {
    return facts.fieldVendors.has(row.slug);
  },
});

// Characters and bosses of each enemy race (characters.species or
// bosses.species_slug), merged by short name ("Oryx" is "Oryx, the Taken
// King").
const RACE_NAMES = {
  eliksni: "an Eliksni (Fallen)",
  cabal: "a Cabal",
  vex: "a Vex",
  hive: "a Hive",
  taken: "a Taken",
  scorn: "a Scorn",
  dread: "a Dread",
};
for (const [speciesSlug, wording] of Object.entries(RACE_NAMES)) {
  addTemplate({
    id: `cb-${speciesSlug}`,
    group: "characters",
    kind: "character-or-boss",
    text: `Name ${wording} character or boss`,
    faction: speciesSlug,
    accepts(row, table) {
      if (table === "characters") {
        return row.species === speciesSlug;
      }
      return row.species_slug === speciesSlug;
    },
  });
}

// --- Bosses ------------------------------------------------------------------

addTemplate({
  id: "bo-raid",
  group: "bosses",
  kind: "boss",
  text: "Name a raid boss",
  expect: { includes: ["Golgoroth", "Warpriest", "Templar", "Kalli", "Shuro Chi", "Morgeth"] },
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "raid";
  },
});
addTemplate({
  id: "bo-d2-raid",
  group: "bosses",
  kind: "boss",
  text: "Name a boss from a raid that began in Destiny 2",
  expect: { includes: ["Kalli", "Shuro Chi", "Morgeth"] },
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "raid" && isOnlyIn(activity, "d2");
  },
});
addTemplate({
  id: "bo-d1-raid",
  group: "bosses",
  kind: "boss",
  text: "Name a boss from a Destiny 1 raid",
  expect: { includes: ["Golgoroth", "Warpriest", "Templar"] },
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "raid" && isIn(activity, "d1");
  },
});
addTemplate({
  id: "bo-dungeon",
  group: "bosses",
  kind: "boss",
  text: "Name a dungeon boss",
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "dungeon";
  },
});
addTemplate({
  id: "bo-strike",
  group: "bosses",
  kind: "boss",
  text: "Name a strike boss",
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "strike";
  },
});
addTemplate({
  id: "bo-campaign",
  group: "bosses",
  kind: "boss",
  text: "Name a boss from a story campaign",
  // Calus, the Lightfall campaign's last boss, and Xol, Nokris, Valus Thuun
  // and Dendron (bosses of Warmind and Curse of Osiris story missions that
  // were reused as strikes) need campaign boss rows (migration 010); until
  // then this prompt would mark them wrong.
  expect: { includes: ["Emperor Calus", "Xol, Will of the Thousands", "Nokris, Herald of Xol", "Valus Thuun", "Dendron, Root Mind"] },
  accepts(row, table, facts) {
    const activity = bossActivity(facts, row);
    return activity !== null && activity.kind === "campaign";
  },
});
const BOSS_RACE_NAMES = {
  eliksni: "an Eliksni (Fallen)",
  cabal: "a Cabal",
  vex: "a Vex",
  hive: "a Hive",
  taken: "a Taken",
  scorn: "a Scorn",
  dread: "a Dread",
};
for (const [speciesSlug, wording] of Object.entries(BOSS_RACE_NAMES)) {
  addTemplate({
    id: `bo-${speciesSlug}`,
    group: "bosses",
    kind: "boss",
    text: `Name ${wording} boss you fight`,
    faction: speciesSlug,
    accepts(row) {
      return row.species_slug === speciesSlug;
    },
  });
}

// --- Activities --------------------------------------------------------------

addTemplate({
  id: "ac-raid",
  group: "activities",
  kind: "activity",
  text: "Name a raid",
  accepts(row) {
    return row.kind === "raid";
  },
});
addTemplate({
  id: "ac-d2-raid",
  group: "activities",
  kind: "activity",
  text: "Name a raid that began in Destiny 2",
  accepts(row) {
    return row.kind === "raid" && isOnlyIn(row, "d2");
  },
});
addTemplate({
  id: "ac-dungeon",
  group: "activities",
  kind: "activity",
  text: "Name a dungeon",
  accepts(row) {
    return row.kind === "dungeon";
  },
});
addTemplate({
  id: "ac-new-endgame",
  group: "activities",
  kind: "activity",
  text: "Name a raid or dungeon first released in Shadowkeep or later",
  mixesKinds: true,
  accepts(row, table, facts) {
    return (row.kind === "raid" || row.kind === "dungeon") && isOnOrAfter(facts, row.introduced_in, "shadowkeep");
  },
});
addTemplate({
  id: "ac-old-endgame",
  group: "activities",
  kind: "activity",
  text: "Name a raid or dungeon first released before Shadowkeep",
  mixesKinds: true,
  accepts(row, table, facts) {
    return (row.kind === "raid" || row.kind === "dungeon") && isBefore(facts, row.introduced_in, "shadowkeep");
  },
});
addTemplate({
  id: "ac-strike",
  group: "activities",
  kind: "activity",
  text: "Name a strike",
  accepts(row) {
    return row.kind === "strike" && answerKey(row.name) !== "strikes";
  },
});
addTemplate({
  id: "ac-d1",
  group: "activities",
  kind: "activity",
  text: "Name an activity from Destiny 1",
  expect: { includes: ["Prison of Elders", "Court of Oryx", "Archon's Forge"] },
  accepts(row) {
    return isIn(row, "d1");
  },
});
addTemplate({
  id: "ac-modes",
  group: "activities",
  kind: "activity",
  text: "Name a playlist or game mode",
  expect: { includes: ["Control", "Clash", "Survival", "Escalation Protocol"] },
  accepts(row) {
    return row.kind === "pvp mode" || row.kind === "pve mode";
  },
});
addTemplate({
  id: "ac-pvp",
  group: "activities",
  kind: "activity",
  text: "Name a Crucible mode or PvP activity",
  expect: { includes: ["Control", "Clash", "Survival"] },
  accepts(row) {
    return row.kind === "pvp mode";
  },
});
// Raids, dungeons and strikes with a boss of one race (these play once
// migration 008 has added the strike bosses).
const ENDGAME_KINDS = ["raid", "dungeon", "strike"];
for (const [speciesSlug, wording] of Object.entries({ hive: "the Hive", vex: "the Vex", cabal: "the Cabal", eliksni: "the Eliksni (Fallen)", taken: "the Taken", scorn: "the Scorn" })) {
  addTemplate({
    id: `ac-${speciesSlug}-endgame`,
    group: "activities",
    kind: "activity",
    text: `Name a raid, dungeon or strike with a boss from ${wording}`,
    faction: speciesSlug,
    mixesKinds: true,
    accepts(row, table, facts) {
      const species = facts.activitySpecies.get(row.slug);
      return ENDGAME_KINDS.includes(row.kind) && species !== undefined && species.has(speciesSlug);
    },
  });
}

// --- Destinations --------------------------------------------------------------
// The live rows have the Cosmodrome, Europa and Mercury in the wrong games
// before migration 008, so the prompts they would flip wait for it.

addTemplate({
  id: "de-earth",
  group: "destinations",
  kind: "destination",
  text: "Name a place on Earth",
  accepts(row) {
    return row.body === "Earth";
  },
});
addTemplate({
  id: "de-d1",
  group: "destinations",
  kind: "destination",
  text: "Name a place you could visit in Destiny 1",
  expect: { includes: ["The Cosmodrome", "Mercury"], excludes: ["Europa"] },
  accepts(row) {
    return isIn(row, "d1");
  },
});
addTemplate({
  id: "de-d2only",
  group: "destinations",
  kind: "destination",
  text: "Name a place that's only in Destiny 2",
  expect: { includes: ["Europa"], excludes: ["The Cosmodrome", "Mercury"] },
  accepts(row) {
    return isOnlyIn(row, "d2");
  },
});
addTemplate({
  id: "de-launch",
  group: "destinations",
  kind: "destination",
  text: "Name a place from Destiny's or Destiny 2's launch",
  // Until migration 010, The Reef and the Vestian Outpost had their
  // introduced_in swapped, and the New Pacific Arcology (Destiny 2's launch)
  // was dated Season of the Deep.
  expect: { includes: ["The Cosmodrome", "The Reef", "New Pacific Arcology"], excludes: ["Vestian Outpost"] },
  accepts(row) {
    return row.introduced_in === "destiny" || row.introduced_in === "destiny-2";
  },
});
addTemplate({
  id: "de-forsaken-on",
  group: "destinations",
  kind: "destination",
  text: "Name a place added in Forsaken or later",
  expect: { excludes: ["The Cosmodrome"] },
  accepts(row, table, facts) {
    return isOnOrAfter(facts, row.introduced_in, "forsaken");
  },
});
addTemplate({
  id: "de-patrol",
  group: "destinations",
  kind: "destination",
  text: "Name a patrol zone",
  expect: { includes: ["Nessus", "Io", "Titan", "Mercury"] },
  accepts(row) {
    return row.kind === "patrol zone";
  },
});
addTemplate({
  id: "de-vaulted",
  group: "destinations",
  kind: "destination",
  text: "Name a place that was removed from Destiny 2",
  expect: { includes: ["Mercury", "Io", "Titan", "The Leviathan"] },
  accepts(row) {
    return typeof row.vaulted_in === "string" && row.vaulted_in !== "";
  },
});
addTemplate({
  id: "de-social",
  group: "destinations",
  kind: "destination",
  text: "Name a social space",
  // Migration 010 adds the Lighthouse and makes Felwinter Peak a place, not
  // a second social space ("Felwinter Peak" is another name for the Iron
  // Temple, see SAME_AS in destinillion-names.js).
  expect: { includes: ["The Iron Temple", "The Lighthouse"] },
  accepts(row) {
    return row.kind === "social space";
  },
});

// --- Releases ------------------------------------------------------------------

const EARLY_YEARS = ["Year 1", "Year 2", "Year 3", "Year 4"];
addTemplate({
  id: "re-d2-expansion",
  group: "releases",
  kind: "release",
  text: "Name a Destiny 2 expansion",
  accepts(row) {
    return row.kind === "expansion" && isIn(row, "d2");
  },
});
addTemplate({
  id: "re-expansion",
  group: "releases",
  kind: "release",
  text: "Name a Destiny expansion, from either game",
  accepts(row) {
    return row.kind === "expansion";
  },
});
addTemplate({
  id: "re-season",
  group: "releases",
  kind: "release",
  text: "Name a Destiny 2 season",
  accepts(row) {
    return row.kind === "season";
  },
});
addTemplate({
  id: "re-season-episode",
  group: "releases",
  kind: "release",
  text: "Name a season or episode",
  accepts(row) {
    return row.kind === "season" || row.kind === "episode";
  },
});
addTemplate({
  id: "re-early-d2",
  group: "releases",
  kind: "release",
  text: "Name a Destiny 2 release from Years 1 to 4",
  mixesKinds: true,
  accepts(row) {
    return isIn(row, "d2") && EARLY_YEARS.includes(row.year_label);
  },
});
addTemplate({
  id: "re-late-d2",
  group: "releases",
  kind: "release",
  text: "Name a Destiny 2 release from Year 5 or later",
  mixesKinds: true,
  accepts(row) {
    return isIn(row, "d2") && typeof row.year_label === "string" && !EARLY_YEARS.includes(row.year_label);
  },
});
addTemplate({
  id: "re-d1",
  group: "releases",
  kind: "release",
  text: "Name a Destiny 1 release",
  mixesKinds: true,
  accepts(row) {
    return isIn(row, "d1");
  },
});

// --- Subclasses and Supers ------------------------------------------------------
// The Supers wait for migration 008's fixes: the Destiny 1 Bladedancer's
// Super is stored as Blade Barrage and Sentinel lists Banner Shield
// before it.

addTemplate({
  id: "su-all",
  group: "subclasses",
  kind: "subclass",
  text: "Name a subclass",
  accepts() {
    return true;
  },
});
addTemplate({
  id: "su-d2",
  group: "subclasses",
  kind: "subclass",
  text: "Name a Destiny 2 subclass",
  accepts(row) {
    return isIn(row, "d2");
  },
});
addTemplate({
  id: "su-d1",
  group: "subclasses",
  kind: "subclass",
  text: "Name a Destiny 1 subclass",
  accepts(row) {
    return isIn(row, "d1");
  },
});
addTemplate({
  id: "su-light",
  group: "subclasses",
  kind: "subclass",
  text: "Name an Arc, Solar or Void subclass",
  accepts(row) {
    return ["arc", "solar", "void"].includes(row.element_slug);
  },
});
for (const [classSlug, className] of Object.entries(CLASS_NAMES)) {
  addTemplate({
    id: `su-${classSlug}`,
    group: "subclasses",
    kind: "subclass",
    text: `Name a ${className} subclass`,
    accepts(row) {
      return row.class_slug === classSlug;
    },
  });
}
// A Super row is { name, originalName, subclass }: the template reads its
// subclass.
addTemplate({
  id: "sp-all",
  group: "subclasses",
  kind: "super",
  text: "Name a Super",
  expect: { includes: ["Arc Blade"], excludes: ["Banner Shield"] },
  accepts() {
    return true;
  },
});
for (const [classSlug, className] of Object.entries(CLASS_NAMES)) {
  const expect = { includes: [], excludes: ["Banner Shield"] };
  if (classSlug === "hunter") {
    expect.includes.push("Arc Blade");
  }
  addTemplate({
    id: `sp-${classSlug}`,
    group: "subclasses",
    kind: "super",
    text: `Name a ${className} Super`,
    expect,
    accepts(row) {
      return row.subclass.class_slug === classSlug;
    },
  });
}
// What each element's Super prompt waits for: before migration 008 the
// Bladedancer's Super was Blade Barrage (not Arc Blade) and Banner Shield was
// listed as a Super of its own.
const SUPER_ELEMENT_EXPECT = {
  arc: { includes: ["Arc Blade"], excludes: ["Blade Barrage"] },
  solar: { includes: ["Golden Gun", "Hammer of Sol", "Daybreak"], excludes: [] },
  void: { includes: ["Nova Bomb", "Ward of Dawn"], excludes: ["Banner Shield"] },
};
for (const [elementSlug, elementName] of Object.entries({ arc: "Arc", solar: "Solar", void: "Void" })) {
  addTemplate({
    id: `sp-${elementSlug}`,
    group: "subclasses",
    kind: "super",
    text: `Name ${articleFor(elementName)} ${elementName} Super`,
    expect: SUPER_ELEMENT_EXPECT[elementSlug],
    accepts(row) {
      return row.subclass.element_slug === elementSlug;
    },
  });
}
addTemplate({
  id: "sp-darkness",
  group: "subclasses",
  kind: "super",
  text: "Name a Stasis or Strand Super",
  accepts(row) {
    return row.subclass.element_slug === "stasis" || row.subclass.element_slug === "strand";
  },
});

// --- Factions and races ----------------------------------------------------------

addTemplate({
  id: "fa-house",
  group: "factions",
  kind: "faction",
  text: "Name an Eliksni house",
  faction: "eliksni",
  accepts(row) {
    return row.species_slug === "eliksni" && /^House of /i.test(textOf(row.name));
  },
});
addTemplate({
  id: "fa-enemy-race",
  group: "factions",
  kind: "enemy-race",
  text: "Name an enemy race or faction",
  accepts(row, table) {
    if (table === "species") {
      return row.kind === "enemy";
    }
    return /enemy/.test(textOf(row.kind));
  },
});
addTemplate({
  id: "fa-city",
  group: "factions",
  kind: "faction",
  text: "Name a faction of the Last City",
  accepts(row) {
    return row.kind === "city faction";
  },
});
for (const [speciesSlug, wording] of Object.entries({ cabal: "a Cabal legion or faction", hive: "a Hive brood or faction", vex: "a Vex faction or collective" })) {
  addTemplate({
    id: `fa-${speciesSlug}`,
    group: "factions",
    kind: "faction",
    text: `Name ${wording}`,
    faction: speciesSlug,
    accepts(row) {
      return row.species_slug === speciesSlug;
    },
  });
}

// Every template, in a fixed order. Ids are stored keys: never rename one.
export const TEMPLATES = templates;

// ---------------------------------------------------------------------------
// Answers, qualifying and the prior
// ---------------------------------------------------------------------------

// Answer lists already worked out, per data object and template id.
const keptAnswers = new WeakMap();

// A template's answers from the data: the entries of its kind that have at
// least one row the template accepts, with a popularity weight worked out
// from those rows only (a merged Exotic and Legendary pair takes the tier of
// the row that passed). Returns AnswerEntry[] sorted by keys[0];
// [] when the data it needs is missing. The same data object gives the same
// list object, so do not change it.
export function templateAnswers(template, data) {
  if (data === null || typeof data !== "object") {
    return [];
  }
  let answersOfData = keptAnswers.get(data);
  if (answersOfData === undefined) {
    answersOfData = new Map();
    keptAnswers.set(data, answersOfData);
  }
  const kept = answersOfData.get(template.id);
  if (kept !== undefined) {
    return kept;
  }
  const facts = dataFacts(data);
  const answers = [];
  for (const entry of kindEntries(template.kind, data)) {
    const passing = entry.sources.filter((source) => {
      return template.accepts(source.row, source.table, facts, entry);
    });
    if (!passing.length) {
      continue;
    }
    // The weight is the best of the passing rows', each seen with the games
    // of all of them (a Super in a Destiny 1 and a Destiny 2 subclass is in
    // both games).
    const games = new Set();
    for (const source of passing) {
      for (const game of gamesOf(source.row)) {
        games.add(game);
      }
    }
    const allGames = [...games].sort();
    let weight = 1;
    for (const source of passing) {
      const sourceWeight = popularity({ ...source.row, games: allGames }, template, data, source.table);
      if (sourceWeight > weight) {
        weight = sourceWeight;
      }
    }
    answers.push({ name: entry.name, keys: entry.keys, aliases: entry.aliases, weight });
  }
  answersOfData.set(template.id, answers);
  return answers;
}

// Whether every expected name is among the answers and no unwanted one is.
function expectationsHold(template, answers) {
  if (template.expect === null || template.expect === undefined) {
    return true;
  }
  const answerKeys = new Set();
  for (const answer of answers) {
    for (const key of answer.keys) {
      answerKeys.add(key);
    }
  }
  let includes = template.expect.includes;
  if (!Array.isArray(includes)) {
    includes = [];
  }
  let excludes = template.expect.excludes;
  if (!Array.isArray(excludes)) {
    excludes = [];
  }
  const isEveryIncluded = includes.every((name) => {
    return answerKeys.has(answerKey(name));
  });
  const isAnyExcluded = excludes.some((name) => {
    return answerKeys.has(answerKey(name));
  });
  return isEveryIncluded && !isAnyExcluded;
}

// Whether a template may play with these answers and this data (the three
// rules at the top of this file).
export function isPlayable(template, answers, data) {
  if (!Array.isArray(answers) || answers.length < MIN_ANSWERS || answers.length > MAX_ANSWERS) {
    return false;
  }
  const listSize = suggestionEntries(template.kind, data).length;
  if (answers.length * 100 > listSize * MAX_KIND_SHARE_PERCENT) {
    return false;
  }
  return expectationsHold(template, answers);
}

// Every template that qualifies now, in TEMPLATES order:
// [{ template, answers: AnswerEntry[] }].
export function playableTemplates(data) {
  const playable = [];
  for (const template of TEMPLATES) {
    const answers = templateAnswers(template, data);
    if (isPlayable(template, answers, data)) {
      playable.push({ template, answers });
    }
  }
  return playable;
}

// Multiplies a whole number by a fraction, rounding down, never below 1.
function scaled(weight, numerator, denominator) {
  return Math.max(1, Math.floor((weight * numerator) / denominator));
}

// The prior popularity of one row for one template: starts at 12, then each
// factor below with floor division, never below 1. table is the
// row's table when known ("supers" for a Super row).
//   in both games ×3/2; only in Destiny 1 ×1/2; Exotic in a template that
//   mixes tiers ×2; a weapon with an Adept or Timelost reissue ×5/4; a
//   character who is a vendor ×3/2; a character with stored aliases ×5/4;
//   launch content (introduced_in or first_appearance "destiny" or
//   "destiny-2") ×3/2; vaulted ×2/3; an expansion in a template that mixes
//   release kinds ×2; a raid in a template that mixes raids and dungeons ×3/2.
// Then, only when the server gave the data wiki fame (data.fame), the
// row's fame moves it once more (see famed): a famous answer is guessed
// more common, an obscure one rarer.
export function popularity(row, template, data, table) {
  let weight = 12;
  if (isIn(row, "d1") && isIn(row, "d2")) {
    weight = scaled(weight, 3, 2);
  } else if (isOnlyIn(row, "d1")) {
    weight = scaled(weight, 1, 2);
  }
  if (template.mixesTiers === true && row.tier === "Exotic") {
    weight = scaled(weight, 2, 1);
  }
  const details = row.details;
  if (details !== null && typeof details === "object" && Array.isArray(details.variants) && details.variants.length) {
    weight = scaled(weight, 5, 4);
  }
  const isCharacter = table === "characters" || (table === undefined && Array.isArray(row.aliases));
  if (isCharacter && typeof row.slug === "string" && dataFacts(data).vendorCharacters.has(row.slug)) {
    weight = scaled(weight, 3, 2);
  }
  if (isCharacter && Array.isArray(row.aliases) && row.aliases.length) {
    weight = scaled(weight, 5, 4);
  }
  let introduced = row.introduced_in;
  if (introduced === null || introduced === undefined) {
    introduced = row.first_appearance;
  }
  if (introduced === "destiny" || introduced === "destiny-2") {
    weight = scaled(weight, 3, 2);
  }
  if (typeof row.vaulted_in === "string" && row.vaulted_in !== "") {
    weight = scaled(weight, 2, 3);
  }
  if (template.mixesKinds === true && row.kind === "expansion") {
    weight = scaled(weight, 2, 1);
  }
  if (template.mixesKinds === true && row.kind === "raid") {
    weight = scaled(weight, 3, 2);
  }
  return famed(weight, row, data, table);
}

// A row's wiki fame in thousandths (0 to 1000) from data.fame, which the
// server reads from destinycorridors_fame:
// { weapons: { "gjallarhorn": 910, ... }, characters: { ... }, ... }.
// null when the data has no fame at all (the browser's own data, no
// migration 012, an empty table), so the weight is left as it is. When it
// has some, every row gets a value, so all answers of a template stay on
// the same scale: a row with no score (a Super, a table the sync has not
// filled, an answer added since the last sync) gets NEUTRAL_FAME_PERMILLE.
export function famePermilleOf(row, data, table) {
  if (data === null || typeof data !== "object" || data.fame === null || typeof data.fame !== "object") {
    return null;
  }
  if (!FAME_KINDS.includes(table) || !Object.hasOwn(data.fame, table) || typeof row.slug !== "string") {
    return NEUTRAL_FAME_PERMILLE;
  }
  const fameOfTable = data.fame[table];
  if (fameOfTable === null || typeof fameOfTable !== "object" || !Object.hasOwn(fameOfTable, row.slug)) {
    return NEUTRAL_FAME_PERMILLE;
  }
  const permille = fameOfTable[row.slug];
  if (!Number.isInteger(permille) || permille < 0 || permille > 1000) {
    return NEUTRAL_FAME_PERMILLE;
  }
  return permille;
}

// The weight with the row's wiki fame blended in: multiplied by
// 500 + 1.5 * famePermille, so from ×500 at fame 0 to ×2000 at fame 1
// (four times as much), with fame 1/3 the middle (×1000). Every answer of a
// template is multiplied the same way, so only their order changes, and
// answers of equal weight are told apart by fame instead of sharing a rank.
// Whole numbers only. Unchanged without fame (famePermilleOf null).
function famed(weight, row, data, table) {
  const permille = famePermilleOf(row, data, table);
  if (permille === null) {
    return weight;
  }
  return weight * (500 + Math.floor((3 * permille) / 2));
}

// The data guess as shares in basis points (hundredths of a percent), one per
// answer, in the same order: a Zipf share by popularity rank (the answer at
// rank r, counted from 0, gets floor(1048576 / (r + 1))), where answers of
// equal weight share the average of their ranks' values, so the alphabet
// never decides anything. Whole numbers only.
export function priorShares(answers) {
  if (!Array.isArray(answers) || !answers.length) {
    return [];
  }
  const order = answers.map((answer, answerIndex) => {
    return answerIndex;
  });
  order.sort((firstIndex, secondIndex) => {
    const weightDifference = answers[secondIndex].weight - answers[firstIndex].weight;
    if (weightDifference !== 0) {
      return weightDifference;
    }
    return firstIndex - secondIndex;
  });
  const rankValues = new Array(answers.length).fill(0);
  let rank = 0;
  while (rank < order.length) {
    // The run of answers with the same weight as this one.
    let runEnd = rank;
    while (runEnd + 1 < order.length && answers[order[runEnd + 1]].weight === answers[order[rank]].weight) {
      runEnd += 1;
    }
    let runTotal = 0;
    for (let runRank = rank; runRank <= runEnd; runRank += 1) {
      runTotal += Math.floor(1048576 / (runRank + 1));
    }
    const runAverage = Math.floor(runTotal / (runEnd - rank + 1));
    for (let runRank = rank; runRank <= runEnd; runRank += 1) {
      rankValues[order[runRank]] = runAverage;
    }
    rank = runEnd + 1;
  }
  let valueTotal = 0;
  for (const rankValue of rankValues) {
    valueTotal += rankValue;
  }
  return rankValues.map((rankValue) => {
    return Math.floor((10000 * rankValue) / valueTotal);
  });
}

// One answer's share in basis points from the data guess and the counts:
//   floor((10000 * count + SMOOTHING_PLAYERS * priorBasisPoints) / (validTotal + SMOOTHING_PLAYERS))
// count is how many counted players gave this answer (own and alias ids
// together); validTotal is how many counted players gave any valid answer.
// With no players it is the prior; the prior never stops counting.
export function blend(priorBasisPoints, count, validTotal) {
  let safeCount = Math.floor(Number(count));
  if (!(safeCount > 0)) {
    safeCount = 0;
  }
  let safeTotal = Math.floor(Number(validTotal));
  if (!(safeTotal > 0)) {
    safeTotal = 0;
  }
  if (safeCount > safeTotal) {
    safeTotal = safeCount;
  }
  return Math.floor((10000 * safeCount + SMOOTHING_PLAYERS * priorBasisPoints) / (safeTotal + SMOOTHING_PLAYERS));
}

// Answers a bonus question may never have, whatever its kind list holds.
const VAGUE_ANSWERS = new Set(["alloftheabove", "noneoftheabove", "true", "false", "yes", "no", "both", "neither", "all", "none"]);

// The right choice's text of a stored question ({ choices, answer: index }),
// or the answer itself when it is already text.
function rightChoiceOf(question) {
  if (typeof question.answer === "string") {
    return question.answer;
  }
  if (Array.isArray(question.choices) && Number.isInteger(question.answer)) {
    const choice = question.choices[question.answer];
    if (typeof choice === "string") {
      return choice;
    }
  }
  return "";
}

// Whether a text has sentence punctuation: "?", "!" or ";", or a full stop
// that ends a word, unless the word is letters with dots ("D.A.R.C.I.").
function hasSentencePunctuation(text) {
  if (/[?!;]/.test(text)) {
    return true;
  }
  return text.split(/\s+/).some((word) => {
    return word.endsWith(".") && !/^([A-Za-z]\.)+$/.test(word);
  });
}

// Whether an approved community question can be a bonus prompt: its right
// choice is a short name (at most 40 characters and 4 words, no sentence
// punctuation, not digits only, not "All of the above", "True", "Yes" and the
// like), the prompt does not refer to its own choices ("which of these",
// "above", "below"), and the answer's key is in the suggestion list of its
// category's kind (BONUS_KIND_OF_CATEGORY), so it can be typed and the
// dropdown offers it among every other name. question is
// { id, category, prompt, choices, answer } as stored (answer is the index;
// the right choice's text is accepted too).
export function isBonusEligible(question, data) {
  if (question === null || typeof question !== "object") {
    return false;
  }
  const kind = BONUS_KIND_OF_CATEGORY[question.category];
  if (kind === undefined) {
    return false;
  }
  const choice = rightChoiceOf(question).trim();
  if (choice === "" || choice.length > 40 || choice.split(/\s+/).length > 4) {
    return false;
  }
  if (hasSentencePunctuation(choice) || /^\d+$/.test(choice.replace(/\s+/g, ""))) {
    return false;
  }
  const key = answerKey(choice);
  if (key === "" || VAGUE_ANSWERS.has(key)) {
    return false;
  }
  if (/\b(which of (these|the following)|above|below)\b/i.test(textOf(question.prompt))) {
    return false;
  }
  return suggestionEntries(kind, data).some((entry) => {
    return entry.keys.includes(key);
  });
}
