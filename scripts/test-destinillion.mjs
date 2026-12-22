// Checks Destinillion's rules and data: matching typed names, the prompt
// catalogue against a fixture of the live info base, the data guess and the
// rarity tiers, how a set is chosen, the rules with a fake clock, the
// server's judge, and the server hooks against a fake database.
// Run: node scripts/test-destinillion.mjs
//
// The fixture is scripts/fixtures/destinillion/live.json: the live info
// base, read after migrations 008 and 009 were applied (refresh it with
// refresh.mjs there). Migration 010 is not applied yet: with010Fixes below
// makes the same changes to a copy of the fixture, and the checks play both.
// Once 010 is applied, refresh live.json, move the WAITING_FOR_010 list
// below into PLAYING_LIVE, and with010Fixes then changes nothing that
// matters.

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSeed } from "../main-site/js/engine/seed.js";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, trace } from "../main-site/js/engine/rules.js";
import { judge, replayLog } from "../main-site/api/_lib/verify.js";
import { timedDefinition } from "../main-site/api/_lib/turn-checkpoint.js";
import * as serverDays from "../main-site/api/_lib/daily.js";
import {
  SMALL_KIND_SIZE,
  KINDS,
  SUPER_MERGE,
  answerKey,
  answerId,
  aliasesOf,
  editDistance,
  entryIds,
  idIndex,
  kindEntries,
  resolve,
  suggest,
  suggestionEntries,
} from "../main-site/js/games/destinillion-names.js";
import {
  ENEMY_FACTIONS,
  GROUPS,
  MAX_ANSWERS,
  MIN_ANSWERS,
  SOURCE_GROUPS,
  TEMPLATES,
  blend,
  isBonusEligible,
  isPlayable,
  playableTemplates,
  priorShares,
  templateAnswers,
} from "../main-site/js/games/destinillion-prompts.js";
import { ROUTE_END, STOPS as ROUTE_STOPS } from "../main-site/js/games/destinillion-route.js";
import destinillion, {
  ANSWER_BUDGET,
  BONUS_BASE,
  MAX_CONTEXT_CHARACTERS,
  MAX_SENDS,
  PROMPT_COUNT,
  PROMPT_SECONDS,
  RARITY_TIERS,
  RULES_VERSION,
  TOP_TIER_MIN_PLAYERS,
  TURN_SECONDS_CHOICES,
  acceptsOf,
  chosenTurnMilliseconds,
  sendVerdict,
  boardHtml,
  buildContext,
  contextDay,
  dayOf,
  dayWindow,
  destinillionUnlimited,
  issuedSeedOf,
  promptView,
  rarityOf,
  recordedAnswers,
  redactContext,
  revealView,
  templateIdsOf,
  withCounts,
} from "../main-site/js/games/destinillion.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureFolder = path.join(here, "fixtures", "destinillion");

let passed = 0;

// Runs one named check. A thrown error prints FAIL with its stack and makes
// the whole run exit with a failure code; otherwise it prints "ok" and counts.
async function check(name, checkFunction) {
  try {
    await checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// Reads a compact fixture table ({ columns, rows }) back into row objects.
function rowObjects(table) {
  return table.rows.map((values) => {
    const row = {};
    table.columns.forEach((column, columnIndex) => {
      let value = values[columnIndex];
      if (value === undefined) {
        value = null;
      }
      row[column] = value;
    });
    return row;
  });
}

// The live info base as a data object ({ weapons, armor, characters, ... }).
function loadLiveData() {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureFolder, "live.json"), "utf8"));
  const data = {};
  for (const [tableName, table] of Object.entries(fixture.tables)) {
    data[tableName] = rowObjects(table);
  }
  return data;
}

const liveData = loadLiveData();
// The live data as migration 010 will leave it (with010Fixes is below).
const after010Data = with010Fixes(liveData);

// The curated tables only (no gear), as in a browser that never saved the
// weapons or armour lists.
function curatedOnly(data) {
  return { ...data, weapons: [], armor: [] };
}

// A fake clock the tests move by hand, for GameSession.
function fakeClock() {
  const clock = { now: 0 };
  clock.read = () => {
    return clock.now;
  };
  return clock;
}

// The entry of a kind whose keys hold the key of a text, or undefined.
function entryFor(entries, text) {
  const key = answerKey(text);
  return entries.find((entry) => {
    return entry.keys.includes(key);
  });
}

// Adds one to a key's number in a Map of counts.
function addOne(counts, key) {
  let count = 0;
  if (counts.has(key)) {
    count = counts.get(key);
  }
  counts.set(key, count + 1);
}

// A seed for the daily game made from a small number (for loops over days).
function daySeed(dayNumber) {
  const letters = "BCDFGHJKLMNPQRSTVWXYZ23456789";
  const first = letters[dayNumber % letters.length];
  const second = letters[Math.floor(dayNumber / letters.length) % letters.length];
  return parseSeed(`DN-BCDF-GH${first}${second}`);
}

// ---------------------------------------------------------------------------
// 1. Names: keys, ids and aliases
// ---------------------------------------------------------------------------

await check("answerKey: normalising", () => {
  assert.equal(answerKey("Cayde-6"), "cayde6");
  assert.equal(answerKey("cayde 6"), "cayde6");
  assert.equal(answerKey("The Drifter"), "drifter");
  assert.equal(answerKey("Jötunn"), "jotunn");
  assert.equal(answerKey("Xûr"), "xur");
  assert.equal(answerKey("King's Fall"), answerKey("Kings Fall"));
  assert.equal(answerKey("King’s Fall"), "kingsfall");
  assert.equal(answerKey("Ash & Iron"), answerKey("Ash and Iron"));
  assert.equal(answerKey("Bitter/Sweet"), "bittersweet");
  assert.equal(answerKey("Episode: Echoes"), "episodeechoes");
  assert.equal(answerKey("((CHAOS DOGMA~))"), answerKey("CHAOS DOGMA~"));
  assert.equal(answerKey("M-17 \"Fast Talker\""), "m17fasttalker");
  assert.equal(answerKey("IKELOS_SG_v1.0.2"), "ikelossgv102");
  assert.equal(answerKey("21% Delirium"), "21delirium");
  assert.equal(answerKey("1000 Yard Stare"), answerKey("1000-Yard Stare"));
  assert.equal(answerKey("The Exile's Curse"), answerKey("Exile's Curse"));
  assert.equal(answerKey(""), "");
  assert.equal(answerKey(null), "");
  assert.equal(answerKey("The"), "the");
});

await check("answerId: short stable ids", () => {
  assert.equal(answerId("Cayde-6"), answerId("cayde 6"));
  assert.ok(answerId("Gjallarhorn").length <= 7);
  assert.match(answerId("Gjallarhorn"), /^[0-9a-z]+$/);
  // Stored ids must never change: pin two.
  assert.equal(answerId("Thorn"), answerId("THORN"));
  assert.notEqual(answerId("Thorn"), answerId("Thorns"));
});

await check("aliases: stored, comma, title, parenthesis, season, family, Super", () => {
  assert.deepEqual(aliasesOf({ name: "Uldren Sov", aliases: ["Crow", "Prince Uldren"] }, "characters").slice(0, 2), ["Crow", "Prince Uldren"]);
  assert.ok(aliasesOf({ name: "Atheon, Time's Conflux" }, "bosses").includes("Atheon"));
  assert.ok(aliasesOf({ name: "Emperor Calus" }, "characters").includes("Calus"));
  assert.ok(aliasesOf({ name: "Captain Avarokk, the Covetous" }, "bosses").includes("Avarokk"));
  assert.ok(aliasesOf({ name: "Variks the Loyal" }, "characters").includes("Variks"));
  assert.deepEqual(aliasesOf({ name: "Eliksni (Fallen)" }, "species").slice(0, 2), ["Eliksni", "Fallen"]);
  assert.ok(aliasesOf({ name: "Season of the Witch" }, "releases").includes("Witch"));
  assert.ok(aliasesOf({ name: "Episode: Echoes" }, "releases").includes("Echoes"));
  assert.ok(aliasesOf({ name: "Bad News XF4354" }, "weapons").includes("badnews"));
  assert.ok(aliasesOf({ name: "Deep Stone Crypt" }, "activities").includes("DSC"));
  // A weapon's name in brackets is not split.
  assert.equal(aliasesOf({ name: "Thing (Adept)" }, "weapons").includes("Adept"), false);
});

await check("aliases in a kind: Crow, Atheon, Fallen, Super merge, collisions", () => {
  const characters = kindEntries("character", liveData);
  const uldren = entryFor(characters, "Crow");
  assert.equal(uldren.name, "Uldren Sov");
  const bosses = kindEntries("boss", liveData);
  assert.equal(entryFor(bosses, "Atheon").name, "Atheon, Time's Conflux");
  assert.equal(entryFor(kindEntries("species", liveData), "Fallen").name, "Eliksni (Fallen)");
  const supers = kindEntries("super", liveData);
  assert.equal(entryFor(supers, "Fist of Havoc").name, "Fists of Havoc");
  assert.equal(entryFor(supers, "Golden Gun: Marksman").name, "Golden Gun");
  assert.equal(entryFor(supers, "Nova Bomb: Vortex").name, "Nova Bomb");
  for (const [mergedFrom, mergedInto] of Object.entries(SUPER_MERGE)) {
    const entry = entryFor(supers, mergedFrom);
    if (entry !== undefined) {
      assert.equal(entry.name, mergedInto);
    }
  }
  // character-or-boss merges the character Oryx with the boss "Oryx, the Taken King".
  const characterOrBoss = kindEntries("character-or-boss", liveData);
  const oryx = entryFor(characterOrBoss, "Oryx, the Taken King");
  assert.equal(oryx.name, "Oryx");
  assert.ok(oryx.keys.includes("oryx"));
  // In the curated list they stay two names, and the boss's "Oryx" alias is
  // dropped because it is the character's own key.
  const curated = kindEntries("curated", liveData);
  const oryxBoss = curated.find((entry) => {
    return entry.name === "Oryx, the Taken King";
  });
  assert.ok(oryxBoss !== undefined);
  assert.equal(oryxBoss.keys.includes("oryx"), false);
  // A season short name that two entries would share is dropped from both.
  const made = kindEntries("release", { releases: [{ slug: "a", name: "Season of the Deep" }, { slug: "b", name: "Episode: Deep" }] });
  for (const entry of made) {
    assert.equal(entry.keys.includes("deep"), false);
  }
});

await check("kind lists: sorted, no key points at two names, no id collisions", () => {
  for (const data of [liveData, after010Data]) {
    for (const kind of Object.keys(KINDS)) {
      const entries = kindEntries(kind, data);
      assert.ok(entries.length > 0, kind);
      const owners = new Map();
      const idOwners = new Map();
      for (let entryIndex = 0; entryIndex < entries.length; entryIndex += 1) {
        const entry = entries[entryIndex];
        if (entryIndex > 0) {
          assert.ok(entries[entryIndex - 1].keys[0] < entry.keys[0], `${kind} sorted at ${entry.name}`);
        }
        assert.equal(entry.keys[0], answerKey(entry.name));
        assert.equal(entry.aliases.length, entry.keys.length - 1);
        for (const key of entry.keys) {
          assert.equal(owners.has(key), false, `${kind}: key ${key} is ${owners.get(key)} and ${entry.name}`);
          owners.set(key, entry.name);
        }
        for (const id of entryIds(entry)) {
          assert.equal(idOwners.has(id), false, `${kind}: id ${id} collides (${idOwners.get(id)} and ${entry.name})`);
          idOwners.set(id, entry.name);
        }
      }
    }
  }
});

await check("suggestion lists: small kinds suggest from the curated list", () => {
  // Names of a suggestion list, for comparing two lists.
  function namesOf(entries) {
    return entries.map((entry) => {
      return entry.name;
    });
  }
  const curatedNames = namesOf(kindEntries("curated", liveData));
  assert.deepEqual(namesOf(suggestionEntries("character", liveData)), curatedNames);
  assert.deepEqual(namesOf(suggestionEntries("destination", liveData)), curatedNames);
  assert.deepEqual(namesOf(suggestionEntries("weapon", liveData)), namesOf(kindEntries("weapon", liveData)));
  assert.deepEqual(namesOf(suggestionEntries("armour", liveData)), namesOf(kindEntries("armour", liveData)));
  assert.ok(kindEntries("weapon", liveData).length >= SMALL_KIND_SIZE);
  // Without saved gear the weapon list falls back to the curated one.
  assert.deepEqual(namesOf(suggestionEntries("weapon", curatedOnly(liveData))), curatedNames);
  const names = idIndex(kindEntries("character", liveData));
  assert.equal(names.get(answerId("Crow")), "Uldren Sov");
  assert.equal(names.get(answerId("Uldren Sov")), "Uldren Sov");
});

// ---------------------------------------------------------------------------
// 2. Suggest and resolve
// ---------------------------------------------------------------------------

await check("suggest: fuzzy, prefix, words, exact alias", () => {
  const weapons = suggestionEntries("weapon", liveData);
  assert.equal(suggest(weapons, "gjalarhorn")[0].name, "Gjallarhorn");
  assert.equal(suggest(weapons, "gjalarhorn")[0].level, "fuzzy");
  assert.equal(suggest(weapons, "gjalla")[0].name, "Gjallarhorn");
  assert.equal(suggest(weapons, "gjalla")[0].level, "prefix");
  assert.equal(suggest(weapons, "jotun")[0].name, "Jötunn");
  const curated = suggestionEntries("character", liveData);
  assert.equal(suggest(curated, "cayde6")[0].name, "Cayde-6");
  assert.equal(suggest(curated, "cayde6")[0].level, "exact");
  const crow = suggest(curated, "crow")[0];
  assert.deepEqual(crow, { name: "Uldren Sov", alias: "Crow", level: "exact" });
  const words = suggest(curated, "war ruin");
  assert.equal(words[0].name, "Warlord's Ruin");
  assert.equal(words[0].level, "words");
  assert.ok(suggest(weapons, "a").length <= 8);
  assert.deepEqual(suggest(weapons, ""), []);
  assert.deepEqual(suggest(weapons, "!!!"), []);
});

await check("suggest: mistakes allowed by length", () => {
  assert.equal(editDistance("gjalarhorn", "gjallarhorn", 2), 1);
  assert.equal(editDistance("ab", "ba", 1), 1);
  assert.equal(editDistance("abcdef", "ghijkl", 2), 3);
  const entries = kindEntries("release", { releases: [{ slug: "t", name: "Thorn" }, { slug: "x", name: "Tlantis Prime" }] });
  // Four characters: no mistakes allowed.
  assert.deepEqual(suggest(entries, "thom"), []);
  // Five characters: one.
  assert.equal(suggest(entries, "thorm")[0].name, "Thorn");
  assert.deepEqual(suggest(entries, "thxrm"), []);
  // Nine to fourteen: two.
  assert.equal(suggest(entries, "tlanyis prome")[0].name, "Tlantis Prime");
});

await check("resolve: top pick, strength, and no pick on a fuzzy tie", () => {
  const weapons = suggestionEntries("weapon", liveData);
  assert.deepEqual(resolve(weapons, "Gjallarhorn"), { name: "Gjallarhorn", isStrong: true });
  assert.deepEqual(resolve(weapons, "gjalarhorn"), { name: "Gjallarhorn", isStrong: true });
  assert.equal(resolve(weapons, "gj").isStrong, false);
  assert.equal(resolve(weapons, "gja").isStrong, true);
  assert.deepEqual(resolve(weapons, "zzzzzzzzzz"), { name: null, isStrong: false });
  const tie = kindEntries("release", { releases: [{ slug: "a", name: "Sabre" }, { slug: "b", name: "Sobre" }] });
  assert.deepEqual(resolve(tie, "sbbre"), { name: null, isStrong: false });
  // Enter takes the top suggestion.
  assert.equal(resolve(weapons, "thorn").name, suggest(weapons, "thorn")[0].name);
  // "The" on its own is the start of many names, not a 3-letter start: at
  // the time-out it must not replace the answer already sent.
  for (const kind of ["weapon", "armour", "curated"]) {
    const entries = suggestionEntries(kind, liveData);
    for (const typed of ["The", "The ", "the", " THE  "]) {
      assert.equal(resolve(entries, typed).isStrong, false, `${kind} "${typed}"`);
    }
  }
  assert.equal(resolve(weapons, "The Las").isStrong, true);
  assert.equal(resolve(weapons, "Thorn").isStrong, true);
});

await check("suggest: the order never depends on a prompt's answers (no leak)", () => {
  const handCannons = TEMPLATES.find((template) => {
    return template.id === "wx-hand-cannon";
  });
  const swords = TEMPLATES.find((template) => {
    return template.id === "wx-sword";
  });
  const listForHandCannons = suggestionEntries(handCannons.kind, liveData);
  const listForSwords = suggestionEntries(swords.kind, liveData);
  assert.equal(listForHandCannons, listForSwords);
  for (const typed of ["th", "ace", "gjal", "sun", "pr"]) {
    assert.deepEqual(suggest(listForHandCannons, typed), suggest(listForSwords, typed));
  }
  // The same list whatever data object order the rows came in.
  const shuffledData = { ...liveData, weapons: liveData.weapons.slice().reverse() };
  assert.deepEqual(
    suggest(suggestionEntries("weapon", shuffledData), "thorn"),
    suggest(suggestionEntries("weapon", liveData), "thorn"),
  );
});

// ---------------------------------------------------------------------------
// 3. The catalogue against the live fixture
// ---------------------------------------------------------------------------

// Templates that play with today's live data (migrations 008 and 009
// applied). The test fails if one stops playing (a SOURCE_GROUPS string changed, a row was
// lost), rather than the template quietly leaving the game.
const PLAYING_LIVE = [
  "wx-hand-cannon", "wx-auto-rifle", "wx-scout-rifle", "wx-sniper-rifle", "wx-pulse-rifle", "wx-fusion-rifle", "wx-sword",
  "wx-shotgun", "wx-machine-gun", "wx-grenade-launcher", "wx-trace-rifle", "wx-sidearm", "wx-rocket-launcher", "wx-combat-bow",
  "wx-smg-sidearm", "wx-lfr-glaive", "wx-d1only", "wx-both", "wx-d1", "wx-solar", "wx-arc", "wx-void", "wx-kinetic", "wx-darkness",
  "wl-glaive", "wl-trace-rifle", "wl-linear-fusion-rifle", "wl-combat-bow", "wf-veist", "wf-fotc", "wf-field-forged", "wf-tex-mechanica",
  "ws-vault-of-glass", "ws-crotas-end", "ws-kings-fall", "ws-wrath-of-the-machine", "ws-leviathan", "ws-last-wish",
  "ws-garden-of-salvation", "ws-desert-perpetual", "ws-prophecy", "ws-equilibrium", "ws-trials", "ws-iron-banner", "ws-gambit",
  "ws-prison-of-elders", "ws-black-armory", "ws-menagerie", "ws-dawning", "ws-festival-of-the-lost", "ws-grandmaster",
  "ws-guardian-games", "ws-raids-2020-on", "ws-dungeons-2022-on",
  "ax-titan-helmet", "ax-titan-gauntlets", "ax-titan-chest", "ax-titan-legs", "ax-hunter-helmet", "ax-hunter-gauntlets",
  "ax-hunter-chest", "ax-hunter-legs", "ax-warlock-helmet", "ax-warlock-gauntlets", "ax-warlock-chest", "ax-warlock-legs",
  "ax-titan", "ax-hunter", "ax-warlock", "ax-class-item", "ax-d1only", "ax-both",
  "ch-d1", "ch-human", "ch-awoken", "ch-exo", "ch-forsaken-on", "ch-vendor", "ch-field-vendor",
  "cb-eliksni", "cb-cabal", "cb-vex", "cb-hive", "cb-taken", "cb-scorn",
  "bo-raid", "bo-d2-raid", "bo-d1-raid", "bo-dungeon", "bo-strike", "bo-eliksni", "bo-cabal", "bo-vex", "bo-hive", "bo-taken", "bo-scorn",
  "ac-raid", "ac-d2-raid", "ac-dungeon", "ac-new-endgame", "ac-old-endgame", "ac-strike", "ac-d1", "ac-modes", "ac-pvp",
  "ac-hive-endgame", "ac-vex-endgame", "ac-cabal-endgame", "ac-eliksni-endgame", "ac-taken-endgame",
  "de-earth", "de-d1", "de-d2only", "de-forsaken-on", "de-patrol",
  "re-d2-expansion", "re-expansion", "re-season", "re-season-episode", "re-early-d2", "re-late-d2",
  "su-all", "su-d2", "su-d1", "su-light", "sp-all", "sp-titan", "sp-hunter", "sp-warlock", "sp-arc", "sp-solar",
  "fa-house", "fa-enemy-race",
];

// Templates that stay off with today's live data because a row they need is
// still wrong or missing, and that migration 010 turns on (with010Fixes
// below makes the same changes to the fixture).
const WAITING_FOR_010 = ["ch-d2new", "ch-vanguard", "ch-tower-vendor", "bo-campaign", "de-launch", "de-social"];

// The rows migration 010 adds or corrects, applied to a copy of the data,
// in the columns the catalogue reads (keep it the same as
// migrations/010_destinycorridors_destinillion_more_fixes.sql): Saint-14's
// first appearance, Sloane, Asher Mir, Hawthorne, Eris Morn, Ana Bray and
// Osiris working with the Vanguard, Amanda Holliday in both games from
// Destiny 1's launch, Xûr, Hawthorne and Eris Morn selling in the Tower,
// campaign boss rows for Calus, the Witness, Xol, Nokris, Valus Thuun and
// Dendron, the New Pacific Arcology on Titan from Destiny 2's launch
// (vaulted with Beyond Light), The Reef and the Vestian Outpost's releases
// the right way round (and The Reef no longer a social space), Felwinter
// Peak a place ("other", not a patrol zone), the Eliksni Quarter a social
// space, the Lighthouse added, and the House of Judgment and the Shadow
// Legion.
function with010Fixes(data) {
  // A copy of the rows of one table with some fields changed by slug.
  function patched(rows, changesBySlug) {
    return rows.map((row) => {
      if (Object.hasOwn(changesBySlug, row.slug)) {
        return { ...row, ...changesBySlug[row.slug] };
      }
      return row;
    });
  }
  // The rows of one table with new rows added or, by slug, replaced.
  function upserted(rows, newRows) {
    const newSlugs = new Set(newRows.map((row) => {
      return row.slug;
    }));
    const kept = rows.filter((row) => {
      return !newSlugs.has(row.slug);
    });
    return [...kept, ...newRows];
  }
  return {
    ...data,
    characters: patched(data.characters, {
      "saint-14": { first_appearance: "curse-of-osiris" },
      sloane: { affiliation: "vanguard" },
      "asher-mir": { affiliation: "vanguard" },
      hawthorne: { affiliation: "vanguard", role: "Clan Steward" },
      "eris-morn": { affiliation: "vanguard" },
      "ana-bray": { affiliation: "vanguard" },
      osiris: { affiliation: "vanguard" },
      "amanda-holliday": { games: ["d1", "d2"], first_appearance: "destiny" },
    }),
    vendors: upserted(patched(data.vendors, {
      "amanda-holliday-vendor": { games: ["d1", "d2"] },
    }), [
      { slug: "xur-tower-vendor", name: "Xûr (Tower Bazaar)", games: ["d1", "d2"], location: "the-tower", character_slug: "xur" },
      { slug: "hawthorne-tower-vendor", name: "Hawthorne (Clan Steward)", games: ["d2"], location: "the-tower", character_slug: "hawthorne" },
      { slug: "eris-morn-tower-vendor", name: "Eris Morn (Tower)", games: ["d1"], location: "the-tower", character_slug: "eris-morn" },
    ]),
    bosses: upserted(data.bosses, [
      { slug: "calus-lightfall", name: "Emperor Calus", games: ["d2"], species_slug: "cabal", activity_slug: "campaign-lightfall" },
      { slug: "witness-final-shape", name: "The Witness", games: ["d2"], species_slug: null, activity_slug: "campaign-the-final-shape" },
      { slug: "xol-warmind", name: "Xol, Will of the Thousands", games: ["d2"], species_slug: null, activity_slug: "campaign-warmind" },
      { slug: "nokris-warmind", name: "Nokris, Herald of Xol", games: ["d2"], species_slug: "hive", activity_slug: "campaign-warmind" },
      { slug: "valus-thuun-curse-of-osiris", name: "Valus Thuun", games: ["d2"], species_slug: "cabal", activity_slug: "campaign-curse-of-osiris" },
      { slug: "dendron-curse-of-osiris", name: "Dendron, Root Mind", games: ["d2"], species_slug: "vex", activity_slug: "campaign-curse-of-osiris" },
    ]),
    destinations: upserted(patched(data.destinations, {
      "new-pacific-arcology": { body: "Saturn", introduced_in: "destiny-2", vaulted_in: "beyond-light" },
      "the-reef": { introduced_in: "destiny", kind: "other" },
      "vestian-outpost": { introduced_in: "house-of-wolves" },
      "felwinter-peak": { kind: "other" },
      "the-eliksni-quarter": { kind: "social space" },
    }), [
      { slug: "the-lighthouse", name: "The Lighthouse", games: ["d1"], body: "Mercury", kind: "social space", introduced_in: "house-of-wolves", vaulted_in: null },
    ]),
    factions: upserted(data.factions, [
      { slug: "house-of-judgment", name: "House of Judgment", games: ["d1", "d2"], kind: "ally house", species_slug: "eliksni" },
      { slug: "shadow-legion", name: "Shadow Legion", games: ["d2"], kind: "enemy legion", species_slug: "cabal" },
    ]),
  };
}

await check("catalogue: ids, groups and kinds are sound", () => {
  const ids = new Set();
  for (const template of TEMPLATES) {
    assert.match(template.id, /^[a-z0-9-]{1,40}$/);
    assert.equal(ids.has(template.id), false, `duplicate ${template.id}`);
    ids.add(template.id);
    assert.ok(GROUPS.includes(template.group), template.id);
    assert.ok(KINDS[template.kind] !== undefined, template.id);
    assert.ok(template.kind !== "curated" && template.kind !== "any", template.id);
    assert.match(template.text, /^Name /);
    assert.ok(template.text.length <= 120);
    assert.equal(typeof template.accepts, "function");
    assert.ok(Array.isArray(template.answers(liveData)));
  }
  assert.ok(TEMPLATES.length >= 140);
  // Every enemy race has templates waiting for its rows.
  for (const faction of ENEMY_FACTIONS) {
    assert.ok(TEMPLATES.filter((template) => {
      return template.faction === faction;
    }).length >= 2, faction);
  }
  // Every group has templates.
  for (const group of GROUPS) {
    assert.ok(TEMPLATES.some((template) => {
      return template.group === group;
    }), group);
  }
});

await check("catalogue: the live templates that play, and those that wait for 010", () => {
  const playing = new Set(playableTemplates(liveData).map((item) => {
    return item.template.id;
  }));
  const missing = PLAYING_LIVE.filter((templateId) => {
    return !playing.has(templateId);
  });
  assert.deepEqual(missing, [], "templates that stopped playing");
  const wronglyOn = WAITING_FOR_010.filter((templateId) => {
    return playing.has(templateId);
  });
  assert.deepEqual(wronglyOn, [], "templates that should wait for migration 010");
  // Every group can still be played with the live data alone.
  const playingGroups = new Set(playableTemplates(liveData).map((item) => {
    return item.template.group;
  }));
  assert.equal(playingGroups.size, GROUPS.length);
});

await check("catalogue: after migration 010 the waiting templates turn on by themselves, and none turns off", () => {
  const playingBefore = new Set(playableTemplates(liveData).map((item) => {
    return item.template.id;
  }));
  const playingAfter = new Set(playableTemplates(after010Data).map((item) => {
    return item.template.id;
  }));
  const turnedOn = [...playingAfter].filter((templateId) => {
    return !playingBefore.has(templateId);
  });
  assert.deepEqual(turnedOn.sort(), WAITING_FOR_010.slice().sort());
  const turnedOff = [...playingBefore].filter((templateId) => {
    return !playingAfter.has(templateId);
  });
  assert.deepEqual(turnedOff, []);
});

await check("catalogue: every enemy race but the Dread has prompts to rotate", () => {
  for (const data of [liveData, after010Data]) {
    const perFaction = new Map();
    for (const item of playableTemplates(data)) {
      if (ENEMY_FACTIONS.includes(item.template.faction)) {
        addOne(perFaction, item.template.faction);
      }
    }
    for (const faction of ENEMY_FACTIONS) {
      // The Dread have two bosses so far, too few for a prompt.
      if (faction === "dread") {
        assert.equal(perFaction.has(faction), false);
        continue;
      }
      assert.ok(perFaction.get(faction) >= 2, `${faction}: ${perFaction.get(faction)}`);
    }
  }
});
await check("catalogue: every playing template qualifies (8-60 answers, at most 50% of its list) and is typeable", () => {
  for (const data of [liveData, after010Data, curatedOnly(liveData)]) {
    for (const { template, answers } of playableTemplates(data)) {
      assert.ok(answers.length >= MIN_ANSWERS && answers.length <= MAX_ANSWERS, template.id);
      const listEntries = suggestionEntries(template.kind, data);
      assert.ok(answers.length * 2 <= listEntries.length, `${template.id}: ${answers.length} of ${listEntries.length}`);
      // Typeable: every answer's name is a key in the dropdown's list, and
      // that list entry's name is accepted back by the answer.
      const listKeys = new Map();
      for (const entry of listEntries) {
        for (const key of entry.keys) {
          listKeys.set(key, entry);
        }
      }
      for (const answer of answers) {
        const listEntry = listKeys.get(answer.keys[0]);
        assert.ok(listEntry !== undefined, `${template.id}: ${answer.name} cannot be typed`);
        assert.ok(answer.keys.includes(answerKey(listEntry.name)), `${template.id}: picking ${listEntry.name} would not count for ${answer.name}`);
        assert.ok(Number.isInteger(answer.weight) && answer.weight >= 1);
      }
    }
  }
});

await check("catalogue: the 50% rule turns off a template whose answers are most of its list", () => {
  const template = TEMPLATES.find((item) => {
    return item.id === "re-season-episode";
  });
  // A tiny curated world of releases only: its 25 seasons and episodes are
  // more than half of the 44 names in the list.
  const tinyData = { releases: liveData.releases };
  const answers = templateAnswers(template, tinyData);
  assert.ok(answers.length >= MIN_ANSWERS);
  assert.equal(isPlayable(template, answers, tinyData), false);
  assert.equal(isPlayable(template, templateAnswers(template, liveData), liveData), true);
});

await check("catalogue: SOURCE_GROUPS strings exist in the fixture", () => {
  const seen = new Set();
  for (const weapon of liveData.weapons) {
    if (weapon.details === null || typeof weapon.details !== "object" || weapon.details.source === undefined) {
      continue;
    }
    for (const value of Object.values(weapon.details.source)) {
      for (const sourceText of [].concat(value)) {
        seen.add(sourceText);
      }
    }
  }
  for (const [sourceGroup, sourceTexts] of Object.entries(SOURCE_GROUPS)) {
    assert.ok(sourceTexts.some((sourceText) => {
      return seen.has(sourceText);
    }), sourceGroup);
  }
});

await check("catalogue: known answers and data traps", () => {
  // Sleeper Simulant was a Destiny 1 fusion rifle.
  const fusion = TEMPLATES.find((template) => {
    return template.id === "wx-fusion-rifle";
  });
  assert.ok(entryFor(templateAnswers(fusion, liveData), "Sleeper Simulant") !== undefined);
  // Merged Exotic and Legendary pairs take the tier of the row that passed.
  const raidWeapons = TEMPLATES.find((template) => {
    return template.id === "ws-vault-of-glass";
  });
  assert.ok(templateAnswers(raidWeapons, liveData).length >= MIN_ANSWERS);
  // An Eliksni house is a "House of" name (The Pikers is not one).
  const houses = TEMPLATES.find((template) => {
    return template.id === "fa-house";
  });
  assert.equal(entryFor(templateAnswers(houses, liveData), "The Pikers"), undefined);
  // Hive, Vex and Cabal are answers to "an enemy race or faction".
  const races = TEMPLATES.find((template) => {
    return template.id === "fa-enemy-race";
  });
  for (const name of ["Hive", "Vex", "Cabal", "Fallen", "Taken", "Scorn", "Red Legion"]) {
    assert.ok(entryFor(templateAnswers(races, liveData), name) !== undefined, name);
  }
  // Campaign rows are never answers.
  for (const entry of kindEntries("activity", liveData)) {
    assert.equal(/campaign$/i.test(entry.name), false, entry.name);
  }
});

await check("catalogue: review fixes (raid loot, one Horseman, Sundered Doctrine, first appearances, 009 and 010 rows)", () => {
  // Returns the names a template accepts with some data.
  function answerNames(templateId, data) {
    const template = TEMPLATES.find((item) => {
      return item.id === templateId;
    });
    return templateAnswers(template, data).map((answer) => {
      return answer.name;
    });
  }
  // Destiny 1 world Exotics list every raid among their engram sources; they
  // are not raid loot.
  for (const templateId of ["ws-vault-of-glass", "ws-crotas-end", "ws-kings-fall", "ws-wrath-of-the-machine", "ws-prison-of-elders"]) {
    const names = answerNames(templateId, liveData);
    for (const worldExotic of ["Gjallarhorn", "Hawkmoon", "Thunderlord", "The Last Word", "Telesto", "Bad Juju", "Zhalo Supercell"]) {
      assert.equal(names.includes(worldExotic), false, `${worldExotic} in ${templateId}`);
    }
  }
  assert.ok(answerNames("ws-vault-of-glass", liveData).includes("Vex Mythoclast"));
  assert.ok(answerNames("ws-vault-of-glass", liveData).includes("Fatebringer"));
  assert.ok(answerNames("ws-wrath-of-the-machine", liveData).includes("Outbreak Prime"));
  assert.ok(answerNames("ws-crotas-end", liveData).includes("Necrochasm"));
  // Prison of Elders' own weapons still count ("Prison of Elders", "Strike").
  assert.ok(answerNames("ws-prison-of-elders", liveData).includes("Wolfslayer's Claw"));
  // The 4th Horseman and The Fourth Horseman are one Exotic, in both games.
  assert.ok(answerNames("wx-both", liveData).includes("The Fourth Horseman"));
  assert.equal(answerNames("wx-d1only", liveData).includes("The 4th Horseman"), false);
  assert.equal(answerNames("wx-d1only", liveData).includes("The Fourth Horseman"), false);
  const weaponNames = kindEntries("weapon", liveData);
  assert.equal(entryFor(weaponNames, "The 4th Horseman"), entryFor(weaponNames, "The Fourth Horseman"));
  assert.equal(entryFor(weaponNames, "4th Horseman").name, "The Fourth Horseman");
  // Sundered Doctrine is a dungeon first released in 2025.
  assert.ok(answerNames("ws-dungeons-2022-on", liveData).includes("Finality's Auger"));
  // First appeared in Destiny 2: by first_appearance, not by games.
  const firstInDestiny2 = answerNames("ch-d2new", liveData);
  for (const name of ["Osiris", "Savathun", "Xivu Arath", "Spider", "Ana Bray"]) {
    assert.ok(firstInDestiny2.includes(name), name);
  }
  for (const name of ["Brother Vance", "Zavala", "Eris Morn"]) {
    assert.equal(firstInDestiny2.includes(name), false, name);
  }
  // Migration 009 (applied, so in the live rows): Valus Ta'aurc is a strike
  // boss in both games, and Cerberus Vae III a Cabal endgame activity.
  assert.ok(answerNames("bo-strike", liveData).includes("Valus Ta'aurc"));
  assert.ok(answerNames("ac-cabal-endgame", liveData).includes("Cerberus Vae III"));
  // With migration 010's rows: Saint-14 counts and Amanda Holliday does not
  // (she was in Destiny 1 from launch); Xûr, Hawthorne and Eris Morn are
  // Tower vendors (Hawthorne still one at the Farm, Eris on the Moon); Calus
  // and the Witness are campaign bosses and still raid bosses, and Xol,
  // Nokris, Valus Thuun and Dendron campaign bosses and still strike bosses;
  // Sloane, Eris Morn, Ana Bray and Osiris work with the Vanguard; The Reef
  // and the New Pacific Arcology are launch places (the Vestian Outpost is
  // not); the Arcology is on Titan and was vaulted; the Eliksni Quarter and
  // the Lighthouse are social spaces, and Felwinter Peak is one answer with
  // the Iron Temple, never a patrol zone; and the new house and legion are
  // answers (the House of Judgment is not an enemy).
  const fixed = after010Data;
  assert.ok(answerNames("ch-d2new", fixed).includes("Saint-14"));
  assert.ok(answerNames("ch-tower-vendor", fixed).includes("Xûr"));
  assert.ok(answerNames("ch-tower-vendor", fixed).includes("Hawthorne"));
  assert.ok(answerNames("ch-field-vendor", fixed).includes("Hawthorne"));
  assert.ok(answerNames("bo-campaign", fixed).includes("Emperor Calus"));
  assert.ok(answerNames("bo-raid", fixed).includes("Emperor Calus"));
  assert.ok(answerNames("bo-campaign", fixed).includes("The Witness"));
  assert.ok(answerNames("bo-raid", fixed).includes("The Witness"));
  assert.ok(answerNames("bo-strike", fixed).includes("Valus Ta'aurc"));
  assert.ok(answerNames("ac-cabal-endgame", fixed).includes("Cerberus Vae III"));
  for (const name of ["Sloane", "Eris Morn", "Ana Bray", "Osiris"]) {
    assert.ok(answerNames("ch-vanguard", fixed).includes(name), name);
  }
  assert.ok(answerNames("ch-tower-vendor", fixed).includes("Eris Morn"));
  assert.ok(answerNames("ch-field-vendor", fixed).includes("Eris Morn"));
  assert.equal(answerNames("ch-d2new", fixed).includes("Amanda Holliday"), false);
  for (const name of ["Xol, Will of the Thousands", "Nokris, Herald of Xol", "Valus Thuun", "Dendron, Root Mind"]) {
    assert.ok(answerNames("bo-campaign", fixed).includes(name), name);
    assert.ok(answerNames("bo-strike", fixed).includes(name), name);
  }
  // Two rows under one name are one answer.
  const campaignBosses = answerNames("bo-campaign", fixed);
  assert.equal(campaignBosses.length, new Set(campaignBosses).size);
  const launchPlaces = answerNames("de-launch", fixed);
  assert.ok(launchPlaces.includes("The Reef") && launchPlaces.includes("New Pacific Arcology"));
  assert.equal(launchPlaces.includes("Vestian Outpost"), false);
  assert.equal(answerNames("de-earth", fixed).includes("New Pacific Arcology"), false);
  assert.ok(answerNames("de-vaulted", fixed).includes("New Pacific Arcology"));
  for (const place of ["The Eliksni Quarter", "The Lighthouse", "The Iron Temple"]) {
    assert.equal(answerNames("de-patrol", fixed).includes(place), false, place);
    assert.ok(answerNames("de-social", fixed).includes(place), place);
  }
  // Felwinter Peak and the Iron Temple are one answer, shown as the Iron
  // Temple, in every kind (SAME_AS), so the social space counts once.
  const places = kindEntries("destination", fixed);
  assert.equal(entryFor(places, "Felwinter Peak"), entryFor(places, "The Iron Temple"));
  assert.equal(entryFor(places, "Felwinter Peak").name, "The Iron Temple");
  assert.equal(answerNames("de-social", fixed).includes("Felwinter Peak"), false);
  assert.equal(answerNames("de-patrol", fixed).includes("The Iron Temple"), false);
  assert.equal(answerNames("de-social", fixed).includes("The Reef"), false);
  assert.ok(answerNames("de-social", fixed).includes("Vestian Outpost"));
  assert.ok(answerNames("fa-house", fixed).includes("House of Judgment"));
  assert.equal(answerNames("fa-enemy-race", fixed).includes("House of Judgment"), false);
  assert.ok(answerNames("fa-enemy-race", fixed).includes("Shadow Legion"));
  // Before 010 the live rows still have the old values.
  assert.equal(answerNames("ch-tower-vendor", liveData).includes("Xûr"), false);
  assert.equal(answerNames("bo-campaign", liveData).includes("Emperor Calus"), false);
  assert.equal(answerNames("ch-vanguard", liveData).includes("Sloane"), false);
  assert.equal(answerNames("ch-tower-vendor", liveData).includes("Eris Morn"), false);
  assert.equal(answerNames("bo-campaign", liveData).includes("Xol, Will of the Thousands"), false);
  assert.ok(answerNames("ch-d2new", liveData).includes("Amanda Holliday"));
});

// ---------------------------------------------------------------------------
// 4. The data guess, the blend and the tiers
// ---------------------------------------------------------------------------

await check("priorShares: Zipf by rank, ties share the average", () => {
  const shares = priorShares([{ weight: 18 }, { weight: 12 }, { weight: 12 }, { weight: 6 }]);
  assert.equal(shares[1], shares[2]);
  assert.ok(shares[0] > shares[1] && shares[2] > shares[3]);
  const total = shares.reduce((sum, share) => {
    return sum + share;
  }, 0);
  assert.ok(total <= 10000 && total >= 9996);
  // Rank values 1048576, 524288, 349525, 262144: the tie averages ranks 1 and 2.
  const values = [1048576, Math.floor((524288 + 349525) / 2), Math.floor((524288 + 349525) / 2), 262144];
  const valueTotal = values[0] + values[1] + values[2] + values[3];
  assert.deepEqual(shares, values.map((value) => {
    return Math.floor((10000 * value) / valueTotal);
  }));
  // Equal weights: everyone the same, so the alphabet decides nothing.
  const even = priorShares([{ weight: 5 }, { weight: 5 }, { weight: 5 }]);
  assert.equal(new Set(even).size, 1);
  assert.deepEqual(priorShares([]), []);
});

await check("rarityOf: band edges (rules version 2: distances, six tiers)", () => {
  assert.equal(RULES_VERSION, 2);
  assert.equal(PROMPT_SECONDS, 25);
  assert.equal(BONUS_BASE, 300);
  assert.equal(RARITY_TIERS.length, 6);
  // The distance at every band edge (section 9.1 of the spec).
  const edges = [[5000, 200], [1500, 300], [700, 450], [300, 600], [100, 750], [25, 900], [24, 1000], [0, 1000]];
  for (const [share, distance] of edges) {
    assert.equal(rarityOf(share).base, distance, `share ${share}`);
  }
  assert.deepEqual(rarityOf(0), { tier: "destinillion", label: "One in a Destinillion", base: 1000 });
  assert.deepEqual(rarityOf(24), { tier: "destinillion", label: "One in a Destinillion", base: 1000 });
  assert.deepEqual(rarityOf(25), { tier: "exotic", label: "Exotic", base: 900 });
  assert.equal(rarityOf(99).tier, "exotic");
  assert.equal(rarityOf(99).base, 752);
  assert.deepEqual(rarityOf(100), { tier: "legendary", label: "Legendary", base: 750 });
  assert.equal(rarityOf(210).base, 667);
  assert.equal(rarityOf(299).tier, "legendary");
  assert.deepEqual(rarityOf(300), { tier: "rare", label: "Rare", base: 600 });
  assert.equal(rarityOf(699).tier, "rare");
  assert.deepEqual(rarityOf(700), { tier: "uncommon", label: "Uncommon", base: 450 });
  assert.equal(rarityOf(1499).tier, "uncommon");
  assert.equal(rarityOf(1499).base, 300);
  assert.deepEqual(rarityOf(1500), { tier: "common", label: "Common", base: 300 });
  assert.equal(rarityOf(10000).base, 200);
  assert.equal(rarityOf(-5).base, 1000);
  // The top tier is the last row, flat at 1,000, and 7 of them reach the
  // end of the route (Kepler).
  const topTier = RARITY_TIERS[RARITY_TIERS.length - 1];
  assert.deepEqual(topTier, { id: "destinillion", label: "One in a Destinillion", fromBasisPoints: 0, toBasisPoints: 25, highBase: 1000, lowBase: 1000 });
  assert.equal(ROUTE_END, PROMPT_COUNT * topTier.highBase);
  // The bands join up: each one's lower edge is the next one's upper edge,
  // and (up to Exotic) its highest distance the next one's lowest. The top
  // tier is a flat 1,000 above Exotic's 900.
  for (let index = 0; index + 1 < RARITY_TIERS.length; index += 1) {
    assert.equal(RARITY_TIERS[index].fromBasisPoints, RARITY_TIERS[index + 1].toBasisPoints);
    if (index + 2 < RARITY_TIERS.length) {
      assert.equal(RARITY_TIERS[index].highBase, RARITY_TIERS[index + 1].lowBase);
    }
  }
  assert.equal(RARITY_TIERS[RARITY_TIERS.length - 2].highBase, 900);
  // Distance never rises as the share rises.
  let previousBase = 1001;
  for (let share = 0; share <= 10000; share += 1) {
    const base = rarityOf(share).base;
    assert.ok(base <= previousBase, `share ${share}`);
    previousBase = base;
  }
  // One in a Destinillion needs real player counts: with fewer than
  // TOP_TIER_MIN_PLAYERS counted (and so every Unlimited prompt, n 0), a
  // share under 25 bp flies the Exotic edge, 900.
  assert.equal(TOP_TIER_MIN_PLAYERS, 20);
  assert.deepEqual(rarityOf(3, 0), { tier: "exotic", label: "Exotic", base: 900 });
  assert.deepEqual(rarityOf(24, 19), { tier: "exotic", label: "Exotic", base: 900 });
  assert.deepEqual(rarityOf(24, 20), { tier: "destinillion", label: "One in a Destinillion", base: 1000 });
  assert.deepEqual(rarityOf(80, 0), rarityOf(80));
  assert.deepEqual(rarityOf(3000, 0), rarityOf(3000));
});

await check("blend: never switches the prior off", () => {
  assert.equal(blend(1200, 0, 0), 1200);
  assert.equal(blend(1200, 5, 10), Math.floor((10000 * 5 + 20 * 1200) / 30));
  assert.equal(blend(1200, 0, 20), Math.floor((20 * 1200) / 40));
  assert.equal(blend(1200, 100, 200), Math.floor((10000 * 100 + 20 * 1200) / 220));
  // An answer nobody gave keeps a little of its prior, even after many players.
  assert.ok(blend(3000, 0, 200) > 0);
  // Bad numbers count as none.
  assert.equal(blend(500, -3, "x"), 500);
});

// ---------------------------------------------------------------------------
// 5. Choosing a set
// ---------------------------------------------------------------------------

// Checks the shape and rules of one built context.
function assertGoodContext(context, mode) {
  assert.equal(context.v, 1);
  assert.equal(context.m, mode);
  assert.equal(context.q.length, PROMPT_COUNT);
  const groups = new Set();
  const factions = new Set();
  let answerTotal = 0;
  for (const prompt of context.q) {
    const template = TEMPLATES.find((item) => {
      return item.id === prompt.t;
    });
    assert.ok(template !== undefined, prompt.t);
    assert.equal(groups.has(template.group), false, `two prompts from ${template.group}`);
    groups.add(template.group);
    if (typeof template.faction === "string") {
      assert.equal(factions.has(template.faction), false, `two prompts about ${template.faction}`);
      factions.add(template.faction);
    }
    assert.equal(prompt.p, template.text);
    assert.equal(prompt.k, template.kind);
    answerTotal += prompt.a.length;
    for (const answer of prompt.a) {
      assert.match(answer[0], /^[0-9a-z]{1,16}$/);
      assert.ok(Number.isInteger(answer[1]) && answer[1] >= 0 && answer[1] <= 10000);
    }
  }
  assert.ok(answerTotal <= ANSWER_BUDGET, `${answerTotal} answers`);
  assert.ok(JSON.stringify(context).length <= MAX_CONTEXT_CHARACTERS);
  assert.ok(groups.has("weapons") || groups.has("armour"));
  assert.ok(groups.has("characters") || groups.has("bosses") || groups.has("factions"));
  assert.ok(groups.has("activities") || groups.has("destinations") || groups.has("releases"));
}

await check("buildContext: deterministic, rules hold, seeds differ", () => {
  const seed = parseSeed("DNU-BCDF-GHJK");
  const first = buildContext(liveData, seed, "destinillion-unlimited", { mode: "u" });
  const second = buildContext(liveData, seed, "destinillion-unlimited", { mode: "u" });
  assert.deepEqual(first, second);
  assertGoodContext(first, "u");
  const other = buildContext(liveData, parseSeed("DNU-BCDF-GHJL"), "destinillion-unlimited", { mode: "u" });
  assert.notDeepEqual(templateIdsOf(first), templateIdsOf(other));
  // The same seed under another game id is another set.
  const underOtherId = buildContext(liveData, seed, "destinillion", { mode: "u" });
  assert.notDeepEqual(templateIdsOf(first), templateIdsOf(underOtherId));
  for (let seedNumber = 0; seedNumber < 60; seedNumber += 1) {
    const context = buildContext(liveData, daySeed(seedNumber), "destinillion-unlimited", { mode: "u" });
    assertGoodContext(context, "u");
  }
});

await check("buildContext: exclude, too little data, no gear", () => {
  const seed = parseSeed("DNU-BCDF-GHJK");
  const first = buildContext(liveData, seed, "destinillion-unlimited", { mode: "u" });
  const excluded = buildContext(liveData, seed, "destinillion-unlimited", { mode: "u", exclude: templateIdsOf(first) });
  for (const templateId of templateIdsOf(excluded)) {
    assert.equal(templateIdsOf(first).includes(templateId), false);
  }
  assert.equal(buildContext({}, seed, "destinillion-unlimited", { mode: "u" }), null);
  assert.equal(buildContext({ weapons: liveData.weapons }, seed, "destinillion-unlimited", { mode: "u" }), null);
  // A browser that never saved the gear lists still gets a set.
  const noGear = buildContext(curatedOnly(liveData), seed, "destinillion-unlimited", { mode: "u" });
  assert.ok(noGear !== null);
  assert.equal(noGear.q.length, PROMPT_COUNT);
});

await check("buildContext: the daily set avoids recent templates and rotates enemy races", () => {
  for (const data of [liveData, after010Data]) {
    const playable = playableTemplates(data);
    const groupSizes = new Map();
    for (const item of playable) {
      addOne(groupSizes, item.template.group);
    }
    let recentSets = [];
    const factionsByDay = [];
    let daysWithTwoRaces = 0;
    const dayCount = 60;
    const timesUsed = new Map();
    for (let dayNumber = 0; dayNumber < dayCount; dayNumber += 1) {
      const context = buildContext(data, daySeed(dayNumber), "destinillion", { mode: "d", day: "2026-12-20", recentSets });
      assertGoodContext(context, "d");
      assert.equal(context.d, "2026-12-20");
      const enemyFactions = new Set();
      for (const prompt of context.q) {
        const template = TEMPLATES.find((item) => {
          return item.id === prompt.t;
        });
        // Not used within the last min(21, group size - 1) days.
        const window = Math.min(21, groupSizes.get(template.group) - 1);
        for (let daysAgo = 0; daysAgo < Math.min(window, recentSets.length); daysAgo += 1) {
          assert.equal(recentSets[daysAgo].includes(prompt.t), false, `${prompt.t} again after ${daysAgo + 1} days`);
        }
        if (ENEMY_FACTIONS.includes(template.faction)) {
          enemyFactions.add(template.faction);
        }
      }
      // One enemy race a day, two only when nothing else fits.
      assert.ok(enemyFactions.size <= 2, `day ${dayNumber}: ${[...enemyFactions]}`);
      if (enemyFactions.size === 2) {
        daysWithTwoRaces += 1;
      }
      factionsByDay.push(...enemyFactions);
      recentSets = [templateIdsOf(context), ...recentSets];
      for (const templateId of templateIdsOf(context)) {
        addOne(timesUsed, templateId);
      }
    }
    // No prompt comes back on more than two days in five.
    for (const [templateId, count] of timesUsed) {
      assert.ok(count * 5 <= dayCount * 2, `${templateId} on ${count} of ${dayCount} days`);
    }
    assert.ok(daysWithTwoRaces * 10 <= dayCount, `${daysWithTwoRaces} days with two races`);
    // No one race dominates: none has more than a third of the race prompts.
    const counts = new Map();
    for (const faction of factionsByDay) {
      addOne(counts, faction);
    }
    for (const [faction, count] of counts) {
      assert.ok(count * 3 <= factionsByDay.length, `${faction} ${count} of ${factionsByDay.length}`);
    }
  }
});

await check("buildContext: the bonus prompt", () => {
  const questions = [
    { id: "b-2", category: "character", prompt: "Who was the Hunter Vanguard before Ana?", answer: "Cayde-6", explanation: "Cayde-6 led the Hunters.", imageUrl: null, imageCredit: null },
    { id: "a-1", category: "weapon", prompt: "Which rocket launcher has Wolfpack Rounds?", answer: "Gjallarhorn", explanation: null, imageUrl: "https://example.test/q.webp", imageCredit: "Bungie" },
  ];
  const daily = buildContext(liveData, daySeed(1), "destinillion", { mode: "d", day: "2026-12-20", questions });
  assert.ok(daily.b !== undefined);
  // The question with a picture is never the bonus (it has no text
  // alternative for its picture).
  assert.equal(daily.b.i, "b-2");
  assert.equal(daily.b.u, undefined);
  const onlyPicture = buildContext(liveData, daySeed(1), "destinillion", { mode: "d", day: "2026-12-20", questions: [questions[1]] });
  assert.equal(onlyPicture.b, undefined);
  assert.ok(daily.b.a.includes(answerId(daily.b.r)));
  assert.ok(JSON.stringify(daily).length <= MAX_CONTEXT_CHARACTERS);
  // Questions in another order give the same set.
  const reordered = buildContext(liveData, daySeed(1), "destinillion", { mode: "d", day: "2026-12-20", questions: questions.slice().reverse() });
  assert.deepEqual(reordered, daily);
  // Unlimited shows it about one time in three.
  let shown = 0;
  for (let seedNumber = 0; seedNumber < 90; seedNumber += 1) {
    const context = buildContext(liveData, daySeed(seedNumber), "destinillion-unlimited", { mode: "u", questions });
    if (context.b !== undefined) {
      shown += 1;
    }
  }
  assert.ok(shown > 15 && shown < 45, `${shown} of 90`);
  // A question whose answer is not in its kind's list is not used.
  const odd = buildContext(liveData, daySeed(1), "destinillion", { mode: "d", questions: [{ ...questions[0], answer: "Nobody At All" }] });
  assert.equal(odd.b, undefined);
});

await check("isBonusEligible: short names only", () => {
  const base = { id: "q", category: "character", prompt: "Who leads the Vanguard?", choices: ["Zavala", "Ikora", "Cayde-6", "Shaxx"], answer: 0 };
  assert.equal(isBonusEligible(base, liveData), true);
  assert.equal(isBonusEligible({ ...base, answer: 2 }, liveData), true);
  assert.equal(isBonusEligible({ ...base, choices: ["All of the above", "b", "c", "d"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, choices: ["True", "False"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, choices: ["He did. It was fine.", "b"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, choices: ["1999", "b"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, choices: ["A very long answer with far too many words", "b"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, prompt: "Which of these leads the Vanguard?" }, liveData), false);
  assert.equal(isBonusEligible({ ...base, choices: ["Not A Real Name", "b"] }, liveData), false);
  assert.equal(isBonusEligible({ ...base, category: "nope" }, liveData), false);
  assert.equal(isBonusEligible({ ...base, category: "weapon", choices: ["Gjallarhorn", "b"] }, liveData), true);
  assert.equal(isBonusEligible({ ...base, category: "general", choices: ["Gjallarhorn", "b"] }, liveData), true);
  assert.equal(isBonusEligible({ ...base, category: "location", choices: ["The H.E.L.M.", "b"] }, liveData), true);
});

// ---------------------------------------------------------------------------
// 6. Counts, views and the client context
// ---------------------------------------------------------------------------

await check("withCounts: shares from counts, alias ids counted, n set", () => {
  const context = buildContext(liveData, daySeed(3), "destinillion", { mode: "d", day: "2026-12-20" });
  const firstPrompt = context.q[0];
  const topAnswer = firstPrompt.a[0];
  const counts = { [firstPrompt.t]: { [topAnswer[0]]: 30, "*": 40, "?": 45 } };
  if (topAnswer.length > 3) {
    counts[firstPrompt.t][topAnswer[3]] = 2;
  }
  const counted = withCounts(context, counts);
  assert.equal(counted.q[0].n, 40);
  let expectedCount = 30;
  if (topAnswer.length > 3) {
    expectedCount = 32;
  }
  assert.equal(counted.q[0].a[0][2], expectedCount);
  assert.equal(counted.q[0].a[0][1], blend(topAnswer[1], expectedCount, 40));
  assert.equal(counted.q[0].a[1][1], blend(firstPrompt.a[1][1], 0, 40));
  // Other prompts are untouched; the original is not changed.
  assert.deepEqual(counted.q[1], context.q[1]);
  assert.equal(context.q[0].n, 0);
  assert.equal(withCounts(context, null), context);
  assert.ok(JSON.stringify(counted).length <= MAX_CONTEXT_CHARACTERS);
});

await check("redactContext: the Daily client context has no answers or shares", () => {
  const questions = [{ id: "a", category: "weapon", prompt: "Which rocket launcher has Wolfpack Rounds?", answer: "Gjallarhorn", explanation: "Gjallarhorn.", imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(4), "destinillion", { mode: "d", day: "2026-12-20", questions });
  const redacted = redactContext(context);
  assert.deepEqual(redacted, { v: 1, m: "d", d: "2026-12-20", n: 8 });
  assert.deepEqual(destinillion.clientContext(context), redacted);
  const text = JSON.stringify(redacted);
  assert.equal(/"a"|"x"|"q"|"b"|Gjallarhorn/.test(text), false);
  assert.equal(contextDay(context), "2026-12-20");
  assert.equal(destinillion.contextDay(context), "2026-12-20");
  assert.equal(contextDay({ ...context, m: "u" }), null);
  assert.equal(contextDay(null), null);
  // Unlimited keeps the whole context for a pasted seed's set; a set the
  // server picked for an online run (its seed under s) is redacted too, and
  // the seed it holds is never in what the browser gets.
  const practice = { ...context, m: "u", s: "DNU-BCDF-GHJK" };
  delete practice.d;
  assert.equal(destinillionUnlimited.clientContext({ ...context, m: "u" }).q.length, 7);
  assert.equal(issuedSeedOf({ ...context, m: "u" }), null);
  assert.equal(issuedSeedOf(practice), "DNU-BCDF-GHJK");
  assert.equal(issuedSeedOf({ ...practice, s: "DN-BCDF-GHJK" }), null);
  assert.equal(issuedSeedOf({ ...practice, s: "dnu-bcdf-ghjk" }), null);
  assert.deepEqual(destinillionUnlimited.clientContext(practice), { v: 1, m: "u", n: 8 });
  assert.equal(JSON.stringify(destinillionUnlimited.clientContext(practice)).includes("DNU"), false);
});

await check("promptView and revealView", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: "Cayde-6, of course.", imageUrl: null, imageCredit: null }];
  const context = withCounts(buildContext(liveData, daySeed(5), "destinillion", { mode: "d", day: "2026-12-20", questions }), {});
  assert.deepEqual(promptView(context, 0), { index: 0, total: 8, text: context.q[0].p, kind: context.q[0].k, isBonus: false, imageQuestionId: null, imageCredit: null });
  assert.deepEqual(promptView(context, 7), { index: 7, total: 8, text: context.b.p, kind: context.b.k, isBonus: true, imageQuestionId: null, imageCredit: null });
  // A stored bonus with a picture (u, c) still shows it.
  const withPicture = { ...context, b: { ...context.b, u: "1", c: "Bungie" } };
  assert.deepEqual(promptView(withPicture, 7), { index: 7, total: 8, text: context.b.p, kind: context.b.k, isBonus: true, imageQuestionId: context.b.i, imageCredit: "Bungie" });
  assert.equal(promptView(context, 8), null);
  assert.equal(promptView(redactContext(context), 0), null);

  // Play: a right answer on the first, nothing on the second, a wrong one on the third.
  const clock = fakeClock();
  const session = new GameSession(destinillion, "DN-BCDF-GHJK", context, { clock: clock.read });
  const firstEntries = kindEntries(context.q[0].k, liveData);
  const firstAnswerId = context.q[0].a[context.q[0].a.length - 1][0];
  const firstName = idIndex(firstEntries).get(firstAnswerId);
  assert.equal(typeof firstName, "string");
  clock.now = 3000;
  session.act({ a: firstName });
  clock.now = 4000;
  session.act({ lock: true });
  const reveal = revealView(context, session.state, 0);
  assert.equal(reveal.isRight, true);
  assert.equal(reveal.answer, firstName);
  assert.equal(reveal.shareBasisPoints, context.q[0].a[context.q[0].a.length - 1][1]);
  assert.equal(reveal.base, rarityOf(reveal.shareBasisPoints).base);
  assert.equal(reveal.tier, rarityOf(reveal.shareBasisPoints).tier);
  assert.equal(reveal.validCount, context.q[0].a.length);
  assert.equal(reveal.commonIds.length, 3);
  assert.equal(reveal.isEarly, true);
  assert.deepEqual(reveal.exampleIds, []);
  for (const rarerId of reveal.rarerIds) {
    const rarer = context.q[0].a.find((answer) => {
      return answer[0] === rarerId;
    });
    assert.ok(rarer[1] < 300);
    assert.notEqual(rarerId, firstAnswerId);
  }
  clock.now = 5000;
  session.act({ next: true });
  clock.now = 7000;
  session.act({ lock: true });
  const empty = revealView(context, session.state, 1);
  assert.equal(empty.answer, null);
  assert.equal(empty.isRight, false);
  assert.equal(empty.exampleIds.length, 3);
  // The examples are other right answers: never ones the reveal already
  // names under "Most common" or "Rarer picks".
  for (const exampleId of empty.exampleIds) {
    assert.equal(empty.commonIds.includes(exampleId), false);
    assert.equal(empty.rarerIds.includes(exampleId), false);
    assert.ok(context.q[1].a.some((answer) => {
      return answer[0] === exampleId;
    }));
  }
  assert.equal(empty.base, 0);
  assert.equal(revealView(context, session.state, 2), null);
  session.act({ next: true });
  clock.now = 9000;
  session.act({ a: "Definitely Not An Answer" });
  clock.now = 10000;
  session.act({ lock: true });
  assert.equal(revealView(context, session.state, 2).isRight, false);
  assert.equal(revealView(context, session.state, 2).answer, "Definitely Not An Answer");
  for (let promptIndex = 3; promptIndex < 7; promptIndex += 1) {
    clock.now += 1000;
    session.act({ next: true });
    clock.now += 1000;
    session.act({ lock: true });
  }
  clock.now += 1000;
  session.act({ next: true });
  clock.now += 1000;
  session.act({ a: "Cayde" });
  clock.now += 1000;
  session.act({ lock: true });
  assert.equal(session.over, true);
  const bonusReveal = revealView(context, session.state, 7);
  assert.equal(bonusReveal.isBonus, true);
  assert.equal(bonusReveal.isRight, true);
  assert.equal(bonusReveal.base, BONUS_BASE);
  assert.equal(bonusReveal.rightAnswer, "Cayde-6");
  assert.equal(bonusReveal.explanation, "Cayde-6, of course.");

  // The answers to count: own ids, "" for misses, never the bonus.
  const recorded = recordedAnswers(context, session.state);
  assert.deepEqual(recorded.prompts, templateIdsOf(context));
  assert.equal(recorded.answers.length, 7);
  assert.equal(recorded.answers[0], firstAnswerId);
  assert.equal(recorded.answers[1], "");
  assert.equal(recorded.answers[2], "");
});

// ---------------------------------------------------------------------------
// 7. The rules with a fake clock
// ---------------------------------------------------------------------------

// A finished-looking context with a known first prompt, for rules checks.
function knownContext() {
  const context = buildContext(liveData, daySeed(7), "destinillion-unlimited", { mode: "u" });
  return context;
}

await check("rules: send, send again, lock, next; refusals", () => {
  const context = knownContext();
  const clock = fakeClock();
  const session = new GameSession(destinillionUnlimited, "DNU-BCDF-GHJK", context, { clock: clock.read });
  assert.equal(session.turnCount, 7);
  assert.equal(destinillionUnlimited.isTurnOpen(session.state), true);
  assert.equal(session.act({ next: true }), false, "next while open");
  assert.equal(session.act({ a: "x".repeat(81) }), false, "too long");
  assert.equal(session.act({ a: "Thorn", t: "thron" }), false, "extra key (no typed text is stored)");
  assert.equal(session.act({ a: 5 }), false);
  assert.equal(session.act({ lock: false }), false);
  assert.equal(session.act(null), false);
  assert.equal(session.act("Thorn"), false);
  for (let sendIndex = 0; sendIndex < 20; sendIndex += 1) {
    assert.equal(session.act({ a: `Name ${sendIndex}` }), true);
  }
  assert.equal(session.act({ a: "One too many" }), false);
  assert.equal(session.state.pending, "Name 19");
  assert.equal(session.act({ lock: true }), true);
  assert.equal(session.state.results[0].answer, "Name 19");
  assert.equal(destinillionUnlimited.isTurnOpen(session.state), false);
  assert.equal(session.act({ a: "Late" }), false, "send while closed");
  assert.equal(session.act({ lock: true }), false, "lock while closed");
  assert.equal(session.act({ next: true }), true);
  assert.equal(session.state.sends, 0);
  assert.equal(session.act({ a: "" }), true);
  assert.equal(session.state.pending, null);
  assert.equal(session.canUndo, false);
  assert.equal(destinillion.lateActionAllowed({ lock: true }), true);
  assert.equal(destinillion.lateActionAllowed({ a: "Thorn" }), false);
  assert.equal(destinillion.lateActionAllowed(null), false);
  assert.equal(destinillion.describeAction({ a: "Thorn" }), "sent \"Thorn\"");
  assert.equal(destinillion.describeAction({ lock: true }), "locked in");
});

await check("rules: scores, alias ids accepted, the bonus", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(8), "destinillion-unlimited", { mode: "u", questions: [] });
  context.b = buildContext(liveData, daySeed(1), "destinillion", { mode: "d", questions }).b;
  const state = destinillion.setup(parseSeed("DN-BCDF-GHJK"), context);
  assert.equal(state.total, 8);
  // Make a state with chosen answers.
  const entries = kindEntries(context.q[0].k, liveData);
  const names = idIndex(entries);
  const answerWithAlias = context.q[0].a.find((answer) => {
    return answer.length > 3;
  });
  const results = context.q.map(() => {
    return { answer: null };
  });
  results[0] = { answer: names.get(context.q[0].a[0][0]) };
  results.push({ answer: "cayde 6" });
  const playedState = { ...state, results, open: false };
  assert.equal(destinillion.turnOutcome(playedState, 0).base, rarityOf(context.q[0].a[0][1]).base);
  assert.equal(destinillion.turnOutcome(playedState, 1).base, 0);
  assert.equal(destinillion.turnOutcome(playedState, 7).base, BONUS_BASE);
  playedState.results[7] = { answer: "Zavala" };
  assert.equal(destinillion.turnOutcome(playedState, 7).base, 0);
  if (answerWithAlias !== undefined) {
    // An alias id counts the same as the name's own id.
    const aliasPrompt = context.q.findIndex((prompt) => {
      return prompt.a.includes(answerWithAlias);
    });
    const aliasEntries = kindEntries(context.q[aliasPrompt].k, liveData);
    const aliasEntry = aliasEntries.find((entry) => {
      return entryIds(entry)[0] === answerWithAlias[0];
    });
    const aliasText = aliasEntry.aliases.find((text) => {
      return typeof text === "string";
    });
    if (aliasText !== undefined) {
      playedState.results[aliasPrompt] = { answer: aliasText };
      assert.equal(destinillion.turnOutcome(playedState, aliasPrompt).base, rarityOf(answerWithAlias[1]).base);
    }
  }
  // The Daily client context: every turn scores 0 here (the server scores).
  const redactedState = destinillion.setup(parseSeed("DN-BCDF-GHJK"), redactContext(context));
  assert.equal(redactedState.prompts, null);
  assert.equal(destinillion.turnCount(redactedState), 8);
  assert.equal(destinillion.turnOutcome({ ...redactedState, results: [{ answer: "Thorn" }] }, 0).base, 0);
  // Damaged contexts are refused.
  assert.throws(() => {
    destinillion.setup(parseSeed("DN-BCDF-GHJK"), { v: 1, m: "d", n: 3 });
  });
  assert.throws(() => {
    destinillion.setup(parseSeed("DN-BCDF-GHJK"), { ...context, q: context.q.slice(1) });
  });
  assert.throws(() => {
    destinillion.setup(parseSeed("DN-BCDF-GHJK"), { ...context, v: 2 });
  });
  const broken = JSON.parse(JSON.stringify(context));
  broken.q[0].a[0][1] = "lots";
  assert.throws(() => {
    destinillion.setup(parseSeed("DN-BCDF-GHJK"), broken);
  });
});

// A known name that fits prompt promptIndex of a context (its first
// answer's), and the kind's list.
function fittingName(context, promptIndex) {
  const entries = kindEntries(context.q[promptIndex].k, liveData);
  return idIndex(entries).get(context.q[promptIndex].a[0][0]);
}

// A name from prompt promptIndex's kind list that does not fit it.
function wrongName(context, promptIndex) {
  const accepted = new Set(acceptsOf(context, promptIndex));
  const entries = kindEntries(context.q[promptIndex].k, liveData);
  const wrong = entries.find((entry) => {
    return !accepted.has(answerId(entry.name));
  });
  return wrong.name;
}

await check("rules version 2: the first fitting answer is final; MAX_SENDS counts it; the bonus takes one try", () => {
  assert.equal(MAX_SENDS, 20);
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(11), "destinillion", { mode: "d", day: "2026-12-20", questions });
  assert.equal(typeof context.b, "object");
  const clock = fakeClock();
  const session = new GameSession(destinillion, "DN-BCDF-GHJK", context, { clock: clock.read });
  const fit = fittingName(context, 0);
  const wrong = wrongName(context, 0);
  // 19 wrong sends, then the fitting one (the 20th), then nothing more.
  for (let sendIndex = 0; sendIndex < 19; sendIndex += 1) {
    clock.now += 100;
    assert.equal(session.act({ a: wrong }), true, `wrong send ${sendIndex + 1}`);
  }
  clock.now += 100;
  assert.equal(session.act({ a: fit }), true, "the fitting 20th send");
  assert.equal(session.act({ a: wrong }), false, "a send after a fitting send");
  assert.equal(destinillion.validAction(session.state, { a: fit }), false, "even the same name again");
  assert.equal(destinillion.validAction(session.state, { a: "" }), false, "even an empty send");
  clock.now += 1000;
  assert.equal(session.act({ lock: true }), true);
  const firstReveal = revealView(context, session.state, 0);
  assert.equal(firstReveal.isRight, true);
  assert.equal(firstReveal.isTimedOut, false);
  assert.equal(firstReveal.tries, 20);
  assert.equal(firstReveal.distance, firstReveal.base);
  assert.equal(firstReveal.distance, rarityOf(context.q[0].a[0][1], context.q[0].n).base);
  // 20 wrong sends use every try: the fitting one is refused.
  clock.now += 3000;
  assert.equal(session.act({ next: true }), true);
  const wrongForSecond = wrongName(context, 1);
  for (let sendIndex = 0; sendIndex < 20; sendIndex += 1) {
    clock.now += 100;
    assert.equal(session.act({ a: wrongForSecond }), true);
  }
  assert.equal(session.act({ a: fittingName(context, 1) }), false, "a 21st send");
  clock.now += 1000;
  assert.equal(session.act({ lock: true }), true);
  // A lock with a pending send that does not fit: time ran out, 0.
  const timedOut = revealView(context, session.state, 1);
  assert.equal(timedOut.answer, wrongForSecond);
  assert.equal(timedOut.isRight, false);
  assert.equal(timedOut.isTimedOut, true);
  assert.equal(timedOut.base, 0);
  assert.equal(timedOut.distance, 0);
  assert.equal(timedOut.tries, 20);
  // A lock with nothing sent: time ran out too.
  for (let promptIndex = 2; promptIndex < 7; promptIndex += 1) {
    clock.now += 3000;
    session.act({ next: true });
    clock.now += 1000;
    session.act({ lock: true });
  }
  const nothing = revealView(context, session.state, 2);
  assert.equal(nothing.answer, null);
  assert.equal(nothing.isTimedOut, true);
  assert.equal(nothing.tries, 0);
  // The bonus: one send, whatever it is.
  clock.now += 3000;
  assert.equal(session.act({ next: true }), true);
  clock.now += 1000;
  assert.equal(session.act({ a: "Zavala" }), true);
  assert.equal(session.act({ a: "Cayde-6" }), false, "a second send on the bonus");
  clock.now += 500;
  assert.equal(session.act({ lock: true }), true);
  const bonusReveal = revealView(context, session.state, 7);
  assert.equal(bonusReveal.isBonus, true);
  assert.equal(bonusReveal.isRight, false);
  assert.equal(bonusReveal.isTimedOut, false, "a wrong bonus answer is not a time out");
  assert.equal(bonusReveal.distance, 0);
  assert.equal(bonusReveal.tries, 1);

  // The Daily client context cannot tell a fit, so it allows the send (the
  // play page holds to accepts; the server refuses it), but it still knows
  // the bonus by its place and allows it one send.
  const redacted = redactContext(context);
  const redactedState = destinillion.setup(parseSeed("DN-BCDF-GHJK"), redacted);
  const afterFit = destinillion.apply(redactedState, { a: fit });
  assert.equal(destinillion.validAction(afterFit, { a: wrong }), true);
  const results = [];
  for (let promptIndex = 0; promptIndex < 7; promptIndex += 1) {
    results.push({ answer: null, tries: 0 });
  }
  const bonusOpen = { ...redactedState, results, open: true };
  assert.equal(destinillion.validAction(bonusOpen, { a: "Zavala" }), true);
  assert.equal(destinillion.validAction(destinillion.apply(bonusOpen, { a: "Zavala" }), { a: "Cayde-6" }), false);
  // Unlimited plays by the same rules.
  const unlimitedState = destinillionUnlimited.setup(parseSeed("DNU-BCDF-GHJK"), context);
  assert.equal(destinillionUnlimited.validAction(destinillionUnlimited.apply(unlimitedState, { a: fit }), { a: wrong }), false);
});

await check("replays: a log made under rules version 1 still plays back; the server's checks refuse it", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(12), "destinillion", { mode: "d", day: "2026-12-01", questions });
  const seed = parseSeed("DN-BCDF-GHJK");
  // Version 1 allowed a later send to replace a fitting one, and several
  // sends on the bonus. The last send is the one that counts.
  const log = [];
  let time = 0;
  for (let promptIndex = 0; promptIndex < 8; promptIndex += 1) {
    if (promptIndex > 0) {
      time += 2000;
      log.push([time, "a", { next: true }]);
    }
    if (promptIndex < 7) {
      time += 1000;
      log.push([time, "a", { a: fittingName(context, promptIndex) }]);
      time += 1000;
      log.push([time, "a", { a: wrongName(context, promptIndex) }]);
    } else {
      time += 1000;
      log.push([time, "a", { a: "Zavala" }]);
      time += 1000;
      log.push([time, "a", { a: "Cayde-6" }]);
    }
    time += 1000;
    log.push([time, "a", { lock: true }]);
  }
  const replayed = evaluate(destinillion, seed, context, log);
  assert.equal(replayed.summary.over, true);
  // Rescored by today's rules: every prompt's last send does not fit, the
  // bonus's last send is right.
  assert.equal(replayed.result.score, BONUS_BASE);
  // The trace used by the replay viewer reads it too.
  assert.equal(trace(destinillion, seed, context, log).frames.length, log.length + 1);
  // The server holds every move to rules version 2.
  assert.throws(() => {
    evaluate(destinillion, seed, context, log, { isStrict: true });
  }, (error) => {
    return error.code === "bad_action";
  });
  assert.throws(() => {
    replayLog(destinillion, seed, context, log, { isStrict: true });
  }, (error) => {
    return error.status === 400 && error.code === "bad_action";
  });
  assert.throws(() => {
    judge(destinillion, seed, context, log, time + 500);
  }, (error) => {
    return error.status === 400 && error.code === "bad_action";
  });
  assert.equal(replayLog(destinillion, seed, context, log).result.score, BONUS_BASE);
  // A move no version allowed is refused everywhere.
  const badLog = [[1000, "a", { next: true }]];
  assert.throws(() => {
    evaluate(destinillion, seed, context, badLog);
  }, (error) => {
    return error.code === "bad_action";
  });
});

await check("acceptsOf and sendVerdict: the ids that fit, sorted, nothing else", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = withCounts(buildContext(liveData, daySeed(13), "destinillion", { mode: "d", day: "2026-12-20", questions }), {});
  let aliasSeen = false;
  for (let promptIndex = 0; promptIndex < 7; promptIndex += 1) {
    const accepts = acceptsOf(context, promptIndex);
    const expected = new Set();
    for (const answer of context.q[promptIndex].a) {
      expected.add(answer[0]);
      for (const aliasId of answer.slice(3)) {
        expected.add(aliasId);
        aliasSeen = true;
      }
    }
    assert.deepEqual(new Set(accepts), expected);
    assert.equal(accepts.length, expected.size, "each id once");
    assert.deepEqual(accepts, accepts.slice().sort(), "sorted as text");
    for (const id of accepts) {
      assert.equal(typeof id, "string", "ids only: no shares or counts");
    }
    // A typed name fits exactly when its id is in accepts, for every name
    // of the kind's list.
    for (const entry of kindEntries(context.q[promptIndex].k, liveData)) {
      for (const text of [entry.name, ...entry.aliases]) {
        if (typeof text !== "string") {
          continue;
        }
        const verdict = sendVerdict(context, promptIndex, text);
        let expectedVerdict = "nope";
        if (accepts.includes(answerId(text))) {
          expectedVerdict = "fits";
        }
        assert.equal(verdict, expectedVerdict, `${text} on prompt ${promptIndex}`);
      }
    }
  }
  assert.ok(aliasSeen, "the set has alias ids to check");
  assert.equal(sendVerdict(context, 0, "Definitely Not An Answer"), "nope");
  assert.equal(sendVerdict(context, 0, ""), "nope");
  // The bonus, an index out of range and the Daily client context get null.
  assert.equal(acceptsOf(context, 7), null);
  assert.equal(sendVerdict(context, 7, "Cayde-6"), null);
  assert.equal(acceptsOf(context, 8), null);
  assert.equal(acceptsOf(context, -1), null);
  assert.equal(acceptsOf(context, 1.5), null);
  assert.equal(acceptsOf(redactContext(context), 0), null);
  assert.equal(sendVerdict(redactContext(context), 0, "Thorn"), null);
  assert.equal(acceptsOf(null, 0), null);
  // The list leaks no order: shuffling the stored answers gives the same list.
  const reordered = JSON.parse(JSON.stringify(context));
  reordered.q[0].a.reverse();
  assert.deepEqual(acceptsOf(reordered, 0), acceptsOf(context, 0));
});

// A copy of a context where every answer has the share `share` and every
// prompt was counted from `players` players.
function withEveryShare(context, share, players) {
  const copy = JSON.parse(JSON.stringify(context));
  for (const prompt of copy.q) {
    prompt.n = players;
    for (const answer of prompt.a) {
      answer[1] = share;
    }
  }
  return copy;
}

await check("evaluate: the score is the distance flown (7 x 1,000 = Kepler, the bonus past it)", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const built = buildContext(liveData, daySeed(14), "destinillion", { mode: "d", day: "2026-12-20", questions });
  const seed = "DN-BCDF-GHJK";
  // Every answer One in a Destinillion, counted from 400 players.
  const topContext = withEveryShare(built, 10, 400);
  function rightAnswer(promptIndex) {
    if (promptIndex < 7) {
      return fittingName(topContext, promptIndex);
    }
    return "Cayde-6";
  }
  const perfect = evaluate(destinillion, parseSeed(seed), topContext, playWhole(destinillion, seed, topContext, { answerFor: rightAnswer }).finish()).result;
  assert.equal(perfect.score, 7300);
  for (const turn of perfect.turns) {
    assert.equal(turn.progress, 1000);
    assert.equal(turn.speed, 1000);
    assert.equal(turn.undoFactor, 1000);
  }
  assert.equal(perfect.length, 1000);
  assert.equal(perfect.pace, 1000);
  const noBonus = { ...topContext };
  delete noBonus.b;
  const seven = evaluate(destinillion, parseSeed(seed), noBonus, playWhole(destinillion, seed, noBonus, { answerFor: rightAnswer }).finish()).result;
  assert.equal(seven.score, 7000);
  assert.equal(seven.score, ROUTE_END);
  // The same shares without counted players (an Unlimited set, or early
  // days) stop at the Exotic edge: 7 x 900, short of Kepler.
  const guessed = withEveryShare(noBonus, 10, 0);
  const guessedScore = evaluate(destinillionUnlimited, parseSeed("DNU-BCDF-GHJK"), guessed, playWhole(destinillionUnlimited, "DNU-BCDF-GHJK", guessed, { answerFor: rightAnswer }).finish()).result.score;
  assert.equal(guessedScore, 6300);
  assert.ok(guessedScore < ROUTE_END);
  // A mixed run: some right, some wrong, some empty. The score is the sum of
  // the reveals' distances, exactly.
  function mixedAnswer(promptIndex) {
    if (promptIndex === 7) {
      return "Cayde-6";
    }
    if (promptIndex % 3 === 1) {
      return null;
    }
    if (promptIndex % 3 === 2) {
      return wrongName(built, promptIndex);
    }
    return fittingName(built, promptIndex);
  }
  const mixedSession = playWhole(destinillion, seed, built, { answerFor: mixedAnswer });
  const mixed = evaluate(destinillion, parseSeed(seed), built, mixedSession.finish()).result;
  let distanceTotal = 0;
  for (let promptIndex = 0; promptIndex < 8; promptIndex += 1) {
    distanceTotal += revealView(built, mixedSession.state, promptIndex).distance;
  }
  assert.equal(mixed.score, distanceTotal);
  assert.equal(mixed.sum, distanceTotal);
  assert.ok(mixed.score > BONUS_BASE);
});

await check("calibration: the middle run reaches Jupiter to Saturn; guesses alone never reach Kepler", () => {
  const reef = ROUTE_STOPS.find((stop) => {
    return stop.id === "reef";
  });
  const titan = ROUTE_STOPS.find((stop) => {
    return stop.id === "titan";
  });
  const letters = "BCDFGHJKLMNPQRSTVWXYZ23456789";
  const contexts = [];
  for (let index = 0; contexts.length < 60 && index < 200; index += 1) {
    const seed = parseSeed(`DNU-BC${letters[index % 29]}${letters[Math.floor(index / 29) % 29]}-GH${letters[(index * 7) % 29]}${letters[(index * 3) % 29]}`);
    const context = buildContext(liveData, seed, "destinillion-unlimited", { mode: "u", exclude: [], questions: [] });
    if (context !== null) {
      contexts.push(context);
    }
  }
  assert.ok(contexts.length >= 40);
  // A fixed random stream, so the check never flakes.
  let randomState = 99;
  function random() {
    randomState = (randomState * 1103515245 + 12345) % 2147483648;
    return randomState / 2147483648;
  }
  // The mix model: 60% answer in proportion to the share, 40% pick any
  // right answer; 15% miss.
  const totals = [];
  let priorsMaximum = 0;
  for (let run = 0; run < 5000; run += 1) {
    const context = contexts[Math.floor(random() * contexts.length)];
    let total = 0;
    let bestTotal = 0;
    for (const prompt of context.q) {
      let rarest = 10000;
      for (const answer of prompt.a) {
        rarest = Math.min(rarest, answer[1]);
      }
      bestTotal += rarityOf(rarest, prompt.n).base;
      if (random() < 0.15) {
        continue;
      }
      const shares = prompt.a.map((answer) => {
        return answer[1];
      });
      let share;
      if (random() < 0.6) {
        let remaining = random() * shares.reduce((sum, value) => {
          return sum + value;
        }, 0);
        let answerIndex = 0;
        while (remaining > shares[answerIndex] && answerIndex < shares.length - 1) {
          remaining -= shares[answerIndex];
          answerIndex += 1;
        }
        share = shares[answerIndex];
      } else {
        share = shares[Math.floor(random() * shares.length)];
      }
      total += rarityOf(share, prompt.n).base;
    }
    totals.push(total);
    priorsMaximum = Math.max(priorsMaximum, bestTotal);
  }
  totals.sort((first, second) => {
    return first - second;
  });
  const median = totals[Math.floor((totals.length - 1) / 2)];
  assert.ok(median >= reef.distance && median <= titan.distance, `median ${median}`);
  if (process.env.SHOW_CALIBRATION) {
    console.log(`calibration: median ${median}, priors-only maximum ${priorsMaximum}`);
  }
  assert.ok(priorsMaximum < ROUTE_END, `priors-only maximum ${priorsMaximum}`);
});

// Plays a whole game: each prompt sends `answerFor(promptIndex)` (or nothing
// when it gives null) `sendAt` ms after the prompt opens, locks `lockAt` ms
// after it opens, and waits `revealFor` ms before the next. Returns the session.
function playWhole(definition, seedText, context, { answerFor, sendAt = 3000, lockAt = 5000, revealFor = 2000 }) {
  const clock = fakeClock();
  const session = new GameSession(definition, seedText, context, { clock: clock.read });
  let openedAt = 0;
  for (let promptIndex = 0; promptIndex < session.turnCount; promptIndex += 1) {
    if (promptIndex > 0) {
      clock.now = openedAt + lockAt + revealFor;
      assert.equal(session.act({ next: true }), true);
      openedAt = clock.now;
    }
    const answer = answerFor(promptIndex);
    if (answer !== null) {
      clock.now = openedAt + sendAt;
      assert.equal(session.act({ a: answer }), true);
    }
    clock.now = openedAt + lockAt;
    assert.equal(session.act({ lock: true }), true);
  }
  return session;
}

await check("judge: matches the browser's score; too slow, late lock, too fast", () => {
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(9), "destinillion", { mode: "d", day: "2026-12-20", questions });
  const names = context.q.map((prompt) => {
    return idIndex(kindEntries(prompt.k, liveData)).get(prompt.a[prompt.a.length - 1][0]);
  });
  // Answer every prompt with its rarest answer, and the bonus right.
  function answerFor(promptIndex) {
    if (promptIndex < 7) {
      return names[promptIndex];
    }
    return "Cayde-6";
  }
  const session = playWhole(destinillion, "DN-BCDF-GHJK", context, { answerFor });
  const log = session.finish();
  const localResult = session.localResult();
  const judged = judge(destinillion, parseSeed("DN-BCDF-GHJK"), context, log, log[log.length - 1][0] + 500);
  assert.equal(judged.result.score, localResult.score);
  assert.ok(judged.result.score > 0);
  // No speed scoring: every speed factor is 1000.
  for (const turn of judged.result.turns) {
    assert.equal(turn.speed, 1000);
  }
  assert.equal(judged.result.pace, 1000);
  assert.equal(judged.state.results.length, 8);

  // Distance is the score: the plain sum of the bases, progress and length
  // all 1000.
  const baseTotal = judged.result.turns.reduce((total, turn) => {
    return total + turn.base;
  }, 0);
  assert.equal(judged.result.score, baseTotal);
  assert.equal(judged.result.length, 1000);
  for (const turn of judged.result.turns) {
    assert.equal(turn.progress, 1000);
  }

  // An answer sent within 25 + 2.5 s passes; at 27.6 s it is too slow.
  const justInTime = playWhole(destinillion, "DN-BCDF-GHJK", context, { answerFor, sendAt: 27400, lockAt: 27500 });
  const justInTimeLog = justInTime.finish();
  judge(destinillion, parseSeed("DN-BCDF-GHJK"), context, justInTimeLog, justInTimeLog[justInTimeLog.length - 1][0] + 500);
  const slow = playWhole(destinillion, "DN-BCDF-GHJK", context, { answerFor, sendAt: 27600, lockAt: 28000 });
  const slowLog = slow.finish();
  assert.throws(() => {
    judge(destinillion, parseSeed("DN-BCDF-GHJK"), context, slowLog, slowLog[slowLog.length - 1][0] + 500);
  }, (error) => {
    return error.code === "too_slow";
  });
  // A lock at 40 s with the answer sent in time passes.
  const lateLock = playWhole(destinillion, "DN-BCDF-GHJK", context, { answerFor, sendAt: 5000, lockAt: 40000 });
  const lateLog = lateLock.finish();
  const lateJudged = judge(destinillion, parseSeed("DN-BCDF-GHJK"), context, lateLog, lateLog[lateLog.length - 1][0] + 500);
  assert.equal(lateJudged.result.score, judged.result.score);
  // Unlimited without a set the server picked (a pasted seed, party,
  // offline) is timed by the browser alone: the judge sets no limit.
  const unlimitedSlow = playWhole(destinillionUnlimited, "DNU-BCDF-GHJK", { ...context, m: "u" }, { answerFor, sendAt: 50000, lockAt: 51000 });
  const unlimitedLog = unlimitedSlow.finish();
  judge(destinillionUnlimited, parseSeed("DNU-BCDF-GHJK"), { ...context, m: "u" }, unlimitedLog, unlimitedLog[unlimitedLog.length - 1][0] + 500);
  assert.equal(timedDefinition(destinillionUnlimited, { ...context, m: "u" }), destinillionUnlimited);
  // An online Unlimited run is held to the time it chose (t): 60 s here,
  // so 50 s passes and 62.6 s is too slow; with no limit, 200 s passes
  // (as it does with 250 s, which was offered once).
  const issuedContext = { ...context, m: "u", s: "DNU-BXK4-M9TR", t: 60 };
  const timedUnlimited = timedDefinition(destinillionUnlimited, issuedContext);
  assert.equal(timedUnlimited.maxTurnMilliseconds, 60000);
  judge(timedUnlimited, parseSeed("DNU-BCDF-GHJK"), issuedContext, unlimitedLog, unlimitedLog[unlimitedLog.length - 1][0] + 500);
  const tooSlowForSixty = playWhole(destinillionUnlimited, "DNU-BCDF-GHJK", issuedContext, { answerFor, sendAt: 62600, lockAt: 63000 }).finish();
  assert.throws(() => {
    judge(timedUnlimited, parseSeed("DNU-BCDF-GHJK"), issuedContext, tooSlowForSixty, tooSlowForSixty[tooSlowForSixty.length - 1][0] + 500);
  }, (error) => {
    return error.code === "too_slow";
  });
  const longContext = { ...issuedContext, t: 250 };
  const slowButChosen = playWhole(destinillionUnlimited, "DNU-BCDF-GHJK", longContext, { answerFor, sendAt: 200000, lockAt: 201000 }).finish();
  judge(timedDefinition(destinillionUnlimited, longContext), parseSeed("DNU-BCDF-GHJK"), longContext, slowButChosen, slowButChosen[slowButChosen.length - 1][0] + 500);
  const freeContext = { ...issuedContext, t: 0 };
  assert.equal(timedDefinition(destinillionUnlimited, freeContext), destinillionUnlimited);
  const slowAndFree = playWhole(destinillionUnlimited, "DNU-BCDF-GHJK", freeContext, { answerFor, sendAt: 1200000, lockAt: 1201000 }).finish();
  judge(destinillionUnlimited, parseSeed("DNU-BCDF-GHJK"), freeContext, slowAndFree, slowAndFree[slowAndFree.length - 1][0] + 500);
  // A stored choice that is not offered (or none) is held to 25 s; the
  // Daily keeps its own 25 s whatever its context says.
  assert.equal(timedDefinition(destinillionUnlimited, { ...issuedContext, t: 20 }).maxTurnMilliseconds, 25000);
  assert.equal(timedDefinition(destinillionUnlimited, { ...issuedContext, t: undefined }).maxTurnMilliseconds, 25000);
  assert.equal(timedDefinition(destinillion, { ...context, t: 250 }), destinillion);
  // A turn under 600 ms is too fast.
  const fast = playWhole(destinillion, "DN-BCDF-GHJK", context, { answerFor, sendAt: 100, lockAt: 300 });
  const fastLog = fast.finish();
  assert.throws(() => {
    judge(destinillion, parseSeed("DN-BCDF-GHJK"), context, fastLog, fastLog[fastLog.length - 1][0] + 500);
  }, (error) => {
    return error.code === "too_fast";
  });
  // The same log scored against the redacted context gives 0: the browser
  // never holds the answers of a Daily set.
  const redactedResult = evaluate(destinillion, parseSeed("DN-BCDF-GHJK"), redactContext(context), log).result;
  assert.equal(redactedResult.score, 0);
});

await check("replayContext: a DN replay uses the full context and is checked against the score", async () => {
  const { replayContext } = await import("../main-site/js/engine/client.js");
  const questions = [{ id: "a", category: "character", prompt: "Who was the Hunter Vanguard?", answer: "Cayde-6", explanation: null, imageUrl: null, imageCredit: null }];
  const context = buildContext(liveData, daySeed(9), "destinillion", { mode: "d", day: "2026-12-10", questions });
  const names = context.q.map((prompt) => {
    return idIndex(kindEntries(prompt.k, liveData)).get(prompt.a[0][0]);
  });
  // Answer every prompt with its most common answer, and the bonus right.
  function answerFor(promptIndex) {
    if (promptIndex < 7) {
      return names[promptIndex];
    }
    return "Cayde-6";
  }
  const seed = parseSeed("DN-BCDF-GHJK");
  const log = playWhole(destinillion, seed.text, context, { answerFor }).finish();
  const score = evaluate(destinillion, seed, context, log).result.score;
  assert.ok(score > 0);
  const run = { definition: destinillion, seed, context: redactContext(context), ticket: { game_id: "a" } };
  const result = { score, log };
  // The context endpoint's reply, per test: { status, body }, and the
  // addresses asked for.
  const savedFetch = globalThis.fetch;
  const asked = [];
  let nextReply = null;
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    return new Response(JSON.stringify(nextReply.body), { status: nextReply.status, headers: { "Content-Type": "application/json" } });
  };
  try {
    // The redacted context scores 0, so the full one is fetched and used.
    assert.equal(evaluate(destinillion, seed, run.context, log).result.score, 0);
    nextReply = { status: 200, body: { seed: seed.text, context } };
    assert.deepEqual(await replayContext(run, result), context);
    assert.equal(asked[0], `/api/game/context?game=destinillion&seed=${encodeURIComponent(seed.text)}`);
    // A set that changed since (a different score) is not used.
    const changed = structuredClone(context);
    changed.q[0].a[0][1] = 1;
    nextReply = { status: 200, body: { seed: seed.text, context: changed } };
    await assert.rejects(replayContext(run, result), (error) => {
      return error.code === "replay_changed";
    });
    // Today's set is refused by the server (403): the message says when.
    nextReply = { status: 403, body: { error: "daily_locked", message: "Locked." } };
    await assert.rejects(replayContext(run, result), (error) => {
      return error.code === "daily_locked" && /once the day is over/.test(error.message);
    });
    // A run set up in the browser (offline or a party: no ticket) holds the
    // whole context and fetches nothing.
    const askedBefore = asked.length;
    const unlimitedRun = { definition: destinillionUnlimited, seed: parseSeed("DNU-BCDF-GHJK"), context: { ...context, m: "u" }, ticket: null };
    assert.equal(await replayContext(unlimitedRun, result), unlimitedRun.context);
    assert.equal(asked.length, askedBefore);
    // An online Unlimited run fetches its set by the run's seed (after the
    // finish, the seed the server picked the set from).
    const onlineRun = { definition: destinillionUnlimited, seed: parseSeed("DNU-BCDF-GHJK"), context: { v: 1, m: "u", n: 8 }, ticket: { game_id: "b" } };
    nextReply = { status: 200, body: { seed: "DNU-BCDF-GHJK", context: { ...context, m: "u" } } };
    assert.deepEqual(await replayContext(onlineRun, result), { ...context, m: "u" });
    assert.equal(asked[asked.length - 1], `/api/game/context?game=destinillion-unlimited&seed=${encodeURIComponent("DNU-BCDF-GHJK")}`);
  } finally {
    globalThis.fetch = savedFetch;
  }
});

await check("boardHtml: escaped, tier word shown, works without the answers", () => {
  const context = knownContext();
  context.q[0] = { ...context.q[0], p: "Name <b>bold</b> & \"quoted\"" };
  const state = destinillionUnlimited.setup(parseSeed("DNU-BCDF-GHJK"), context);
  const open = boardHtml({ ...state, pending: "<script>" }, { replay: true, names: null });
  assert.ok(open.includes("&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quoted&quot;"));
  assert.ok(open.includes("&lt;script&gt;"));
  assert.ok(open.includes("dn-reveal-heading"));
  assert.equal(open.includes("<script>"), false);
  const names = idIndex(kindEntries(context.q[0].k, liveData));
  const rightName = names.get(context.q[0].a[0][0]);
  const locked = boardHtml({ ...state, results: [{ answer: rightName }], open: false }, { replay: true, names });
  const tier = rarityOf(context.q[0].a[0][1]);
  assert.ok(locked.includes(`data-tier="${tier.tier}"`));
  assert.ok(locked.includes(`>${tier.label}<`));
  assert.ok(locked.includes("Most common:"));
  // Every distance carries its unit (display only: the numbers are the same).
  assert.match(locked, /worth \+[\d,]+ million km/);
  assert.match(locked, /The ship has flown [\d,]+ million km and reached/);
  assert.equal(destinillion.scoreUnit, "million km");
  assert.equal(destinillionUnlimited.scoreUnit, "million km");
  const redactedState = destinillion.setup(parseSeed("DN-BCDF-GHJK"), redactContext(context));
  assert.ok(boardHtml({ ...redactedState, results: [{ answer: "Thorn" }], open: false }, null).includes("Prompt 1 of 7"));
});

await check("summaryHtml: See the whole route lists each flight in million km, on the player's own page only", async () => {
  const play = await import("../main-site/js/play/destinillion.js");
  const reveals = [
    { index: 0, total: 3, isBonus: false, isRight: true, tier: "legendary", tierLabel: "Legendary", distance: 120, base: 120, answer: "Thorn" },
    { index: 1, total: 3, isBonus: false, isRight: false, tier: null, tierLabel: "", distance: 0, base: 0, answer: "Nope" },
    { index: 2, total: 3, isBonus: false, isRight: true, tier: "exotic", tierLabel: "Exotic", distance: 3300, base: 3300, answer: "Ace of Spades" },
  ];
  const run = {
    definition: destinillionUnlimited,
    context: { v: 1, m: "u", n: 3 },
    seed: null,
    ticket: null,
    custom: true,
    party: false,
    destinillion: { reveals, prompts: [{ text: "A", kind: "curated" }, { text: "B", kind: "curated" }, { text: "C", kind: "curated" }], endings: [] },
  };
  const own = play.summaryHtml(run);
  assert.ok(own.includes("data-dn-overview"));
  assert.ok(own.includes("dn-overview-dialog"));
  const items = own.match(/<li value="\d+">[^<]*<\/li>/g);
  // The miss flew nothing, so it has no flight, and its number is left out:
  // the numbers are the flight log's.
  assert.equal(items.length, 2);
  assert.ok(items[0].startsWith('<li value="1">'));
  assert.ok(items[1].startsWith('<li value="3">'));
  assert.ok(items[0].includes(": 0 to 120 million km"));
  assert.ok(items[1].includes(": 120 to 3,420 million km"));
  // The bonus boost has no number anywhere, so it has none here either.
  const bonus = { index: 3, total: 3, isBonus: true, isRight: true, tier: null, tierLabel: "", distance: 500, base: 500, answer: "Ace of Spades" };
  const withBonus = play.summaryHtml({ ...run, destinillion: { ...run.destinillion, reveals: [...reveals, bonus], prompts: [...run.destinillion.prompts, { text: "D", kind: "curated" }] } });
  assert.ok(withBonus.includes('<li class="dn-leg-bonus">Bonus boost: 3,420 to'));
  assert.equal(own.includes("dn-copy-status"), false);
  const shared = play.summaryHtml(run, { isShared: true });
  for (const part of ["data-dn-overview", "dn-overview-dialog", "data-dn-share"]) {
    assert.equal(shared.includes(part), false, part);
  }
  // The journey's label carries the unit from the start.
  assert.ok(fs.readFileSync(new URL("../main-site/js/play/destinillion.js", import.meta.url), "utf8").includes('aria-label="Your ship at the Tower, distance 0 ${DISTANCE_UNIT}"'));
});

await check("days: the browser's copy agrees with api/_lib/daily.js", () => {
  const times = [Date.UTC(2026, 11, 21, 16, 59, 59), Date.UTC(2026, 11, 21, 17, 0, 0), Date.UTC(2026, 0, 1, 0, 0, 0), Date.UTC(2024, 1, 29, 18, 0, 0)];
  assert.equal(dayOf(times[0]), "2026-12-20");
  assert.equal(dayOf(times[1]), "2026-12-21");
  assert.equal(dayOf(times[2]), "2025-12-31");
  for (const time of times) {
    assert.equal(dayOf(time), serverDays.dayOf(time));
    const day = dayOf(time);
    const browserWindow = dayWindow(day);
    const serverWindow = serverDays.dayWindow(day);
    assert.equal(browserWindow.start, serverWindow.start.getTime());
    assert.equal(browserWindow.end, serverWindow.end.getTime());
    assert.ok(time >= browserWindow.start && time < browserWindow.end);
  }
  assert.throws(() => {
    dayWindow("2026-02-30");
  }, RangeError);
  assert.throws(() => {
    dayWindow("yesterday");
  }, RangeError);
});

await check("definitions: the frozen fields", () => {
  assert.equal(destinillion.id, "destinillion");
  assert.equal(destinillion.code, "DN");
  assert.deepEqual(destinillion.variants, ["destinillion", "destinillion-unlimited"]);
  assert.equal(destinillion.variantLegend, "Mode");
  assert.equal(destinillion.variantLabel, "Daily");
  assert.equal(destinillion.rulesVersion, RULES_VERSION);
  assert.equal(destinillion.turnTargetMilliseconds, 0);
  assert.equal(destinillion.minTurnMilliseconds, 600);
  assert.equal(destinillion.maxTurnMilliseconds, 25000);
  assert.equal(destinillion.flatScoring, true);
  assert.equal(destinillion.scoreLabel, "Distance");
  assert.equal(destinillion.scoreNoun, "distance");
  assert.equal(destinillion.turnSecondsChoices, undefined, "the Daily is 25 s for everyone");
  assert.equal(destinillion.daily, true);
  assert.equal(destinillion.serverTurns, true);
  assert.equal(destinillion.party, false);
  assert.deepEqual(destinillion.boards, ["daily", "best", "total"]);
  assert.equal(destinillion.localContext, undefined, "Daily never builds a set offline");
  assert.equal(destinillionUnlimited.id, "destinillion-unlimited");
  assert.equal(destinillionUnlimited.code, "DNU");
  assert.equal(destinillionUnlimited.variantOf, "destinillion");
  assert.equal(destinillionUnlimited.unranked, true);
  assert.equal(destinillionUnlimited.maxTurnMilliseconds, undefined);
  assert.deepEqual(destinillionUnlimited.turnSecondsChoices, [25, 60, 0]);
  assert.deepEqual(TURN_SECONDS_CHOICES, [25, 60, 0]);
  assert.equal(destinillionUnlimited.countedTurnMilliseconds, 25000);
  assert.equal(destinillionUnlimited.flatScoring, true);
  assert.equal(destinillionUnlimited.rulesVersion, RULES_VERSION);
  assert.equal(typeof destinillionUnlimited.localContext, "function");
});

// ---------------------------------------------------------------------------
// 8. The server hooks against a fake database (PostgREST)
// ---------------------------------------------------------------------------

// A fake PostgREST: serves the fixture's tables, the approved questions, and
// migration 007's functions and days table when `has007` is set (otherwise
// they answer 404 PGRST202 / PGRST205, as without the migration). Every
// request is noted in `requests`.
function startFakeDatabase(data) {
  const fake = { has007: false, questions: [], counts: {}, days: [], recorded: [], requests: [] };
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const url = new URL(request.url, "http://fake");
      fake.requests.push(`${request.method} ${url.pathname}${url.search}`);
      const reply = (status, value) => {
        response.writeHead(status, { "Content-Type": "application/json" });
        response.end(JSON.stringify(value));
      };
      const missing = (code) => {
        reply(404, { code, message: "Could not find the function or table in the schema cache" });
      };
      const name = url.pathname.replace("/rest/v1/", "");
      let offset = 0;
      if (url.searchParams.has("offset")) {
        offset = Number(url.searchParams.get("offset"));
      }
      let limit = 1000;
      if (url.searchParams.has("limit")) {
        limit = Number(url.searchParams.get("limit"));
      }
      if (name.startsWith("rpc/destinycorridors_destinillion_")) {
        if (!fake.has007) {
          missing("PGRST202");
          return;
        }
        let procedureArguments = {};
        if (body !== "") {
          procedureArguments = JSON.parse(body);
        }
        if (name.endsWith("_read")) {
          const reading = {};
          for (const templateId of procedureArguments.p_prompts) {
            if (fake.counts[templateId] !== undefined) {
              reading[templateId] = fake.counts[templateId];
            }
          }
          reply(200, reading);
          return;
        }
        if (name.endsWith("_record")) {
          fake.recorded.push(procedureArguments);
          reply(200, "ok");
          return;
        }
        if (name.endsWith("_day")) {
          reply(200, [{ seed: procedureArguments.p_seed, context: procedureArguments.p_context }]);
          return;
        }
      }
      if (name === "destinycorridors_destinillion_days") {
        if (!fake.has007) {
          missing("PGRST205");
          return;
        }
        reply(200, fake.days);
        return;
      }
      if (name === "destinycorridors_questions") {
        reply(200, fake.questions.slice(offset, offset + limit));
        return;
      }
      const table = name.replace("destinycorridors_", "");
      if (Array.isArray(data[table])) {
        let rows = data[table];
        if (table === "weapons") {
          rows = rows.map((row) => {
            let source = null;
            let variants = null;
            if (row.details !== null && typeof row.details === "object") {
              if (row.details.source !== undefined) {
                source = row.details.source;
              }
              if (row.details.variants !== undefined) {
                variants = row.details.variants;
              }
            }
            return { ...row, details: undefined, details_source: source, details_variants: variants };
          });
        }
        reply(200, rows.slice(offset, offset + limit));
        return;
      }
      // Anything else (rate limit buckets and the like) just works.
      if (request.method === "POST") {
        reply(200, [{ allowed: true, count: 1 }]);
        return;
      }
      reply(200, []);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      fake.url = `http://127.0.0.1:${server.address().port}`;
      fake.close = () => {
        return new Promise((closed) => {
          server.close(closed);
        });
      };
      resolve(fake);
    });
  });
}

const fakeDatabase = await startFakeDatabase(liveData);
const savedSupabaseUrl = process.env.SUPABASE_URL;
const savedServiceKey = process.env.SUPABASE_SERVICE_KEY;
process.env.SUPABASE_URL = fakeDatabase.url;
process.env.SUPABASE_SERVICE_KEY = "test-service-key";
const serverLibrary = await import("../main-site/api/_lib/destinillion.js");

// Starts each server check with nothing kept from the one before.
function forgetServerState() {
  if (typeof serverLibrary.forgetEverythingForTests === "function") {
    serverLibrary.forgetEverythingForTests();
  }
}

await check("server, no 007: Unlimited and practice sets, the daily set, nothing counted", async () => {
  forgetServerState();
  fakeDatabase.has007 = false;
  const unlimited = await destinillionUnlimited.serverContext(parseSeed("DNU-BCDF-GHJK"));
  assertGoodContext(unlimited, "u");
  // The data guess only: every count is 0 and every n is 0.
  for (const prompt of unlimited.q) {
    assert.equal(prompt.n, 0);
  }
  // Unlimited does not depend on today's daily set (leaving its templates
  // out would let anyone work them out from the ones that never turn up): a
  // seed always builds the same set from the public data alone.
  const today = serverDays.dayOf(Date.now());
  const daily = await destinillion.buildDaily(today, { seed: serverLibrary.dailyFallbackSeed(destinillion, today), recentSets: [] });
  assertGoodContext(daily, "d");
  assert.deepEqual(unlimited, buildContext(liveData, parseSeed("DNU-BCDF-GHJK"), "destinillion-unlimited", { mode: "u", questions: [] }));
  let seenTodaysTemplate = false;
  for (let seedNumber = 0; seedNumber < 40 && !seenTodaysTemplate; seedNumber += 1) {
    const other = await destinillionUnlimited.serverContext(parseSeed(`DNU-BCDF-GH${"BCDFGHJKLMNPQRSTVWXYZ23456789"[seedNumber % 29]}${"BCDFGHJKLMNPQRSTVWXYZ23456789"[Math.floor(seedNumber / 29)]}`));
    seenTodaysTemplate = templateIdsOf(other).some((templateId) => {
      return templateIdsOf(daily).includes(templateId);
    });
  }
  assert.ok(seenTodaysTemplate, "today's templates can turn up in Unlimited too");
  // Counting without 007 does nothing and does not throw.
  const state = destinillion.setup(parseSeed("DN-BCDF-GHJK"), daily);
  await destinillion.afterFinish({ gameId: "00000000-0000-4000-8000-000000000000", seed: parseSeed("DN-BCDF-GHJK"), context: daily, state, request: { headers: {}, socket: {} } });
  // Practice: a DN seed that is not a daily seed builds a practice set.
  const practice = await destinillion.serverContext(parseSeed("DN-BCDF-GHJK"));
  assertGoodContext(practice, "u");
  // Today's own daily seed is refused.
  await assert.rejects(destinillion.serverContext(serverLibrary.dailyFallbackSeed(destinillion, today)), (error) => {
    return error.status === 403 && error.code === "daily_locked";
  });
});

await check("server, with 007: counts blended in, a daily run counted", async () => {
  forgetServerState();
  fakeDatabase.has007 = true;
  const today = serverDays.dayOf(Date.now());
  const seed = serverLibrary.dailyFallbackSeed(destinillion, today);
  const firstLook = await destinillion.buildDaily(today, { seed, recentSets: [] });
  const firstPrompt = firstLook.q[0];
  fakeDatabase.counts = { [firstPrompt.t]: { [firstPrompt.a[1][0]]: 25, "*": 30, "?": 33 } };
  forgetServerState();
  const counted = await destinillion.buildDaily(today, { seed, recentSets: [] });
  assert.deepEqual(templateIdsOf(counted), templateIdsOf(firstLook));
  assert.equal(counted.q[0].n, 30);
  assert.equal(counted.q[0].a[1][2], 25);
  assert.equal(counted.q[0].a[1][1], blend(firstPrompt.a[1][1], 25, 30));
  // Count a finished daily run: the matched own ids, "" for misses.
  const names = idIndex(kindEntries(counted.q[0].k, liveData));
  const clock = fakeClock();
  const session = new GameSession(destinillion, seed, counted, { clock: clock.read });
  clock.now = 2000;
  session.act({ a: names.get(counted.q[0].a[0][0]) });
  clock.now = 3000;
  session.act({ lock: true });
  fakeDatabase.recorded = [];
  await destinillion.afterFinish({ gameId: "00000000-0000-4000-8000-000000000001", seed, context: counted, state: session.state, request: { headers: { "x-forwarded-for": "203.0.113.9" }, socket: {} } });
  assert.equal(fakeDatabase.recorded.length, 1);
  assert.deepEqual(fakeDatabase.recorded[0].p_prompts, templateIdsOf(counted));
  assert.equal(fakeDatabase.recorded[0].p_answers[0], counted.q[0].a[0][0]);
  assert.deepEqual(fakeDatabase.recorded[0].p_answers.slice(1), ["", "", "", "", "", ""]);
  // A practice (non-daily) context is never counted.
  fakeDatabase.recorded = [];
  await destinillion.afterFinish({ gameId: "00000000-0000-4000-8000-000000000002", seed, context: { ...counted, m: "u", d: undefined }, state: session.state, request: { headers: {}, socket: {} } });
  assert.equal(fakeDatabase.recorded.length, 0);
  // Unlimited and practice contexts reach the browser whole, so they carry
  // the data guess only, never the counts (counts kept for a template would
  // tell its rarity table before it comes up in a later Daily set).
  const unlimitedSeed = parseSeed("DNU-BBBB-BBBB");
  const firstUnlimited = await destinillionUnlimited.serverContext(unlimitedSeed);
  const countedTemplate = firstUnlimited.q[0];
  fakeDatabase.counts = { [countedTemplate.t]: { [countedTemplate.a[0][0]]: 30, [countedTemplate.a[1][0]]: 1, "*": 40, "?": 44 } };
  forgetServerState();
  for (const practiceContext of [await destinillionUnlimited.serverContext(unlimitedSeed), await destinillion.serverContext(parseSeed("DN-BBBB-BBBB"))]) {
    for (const prompt of practiceContext.q) {
      assert.equal(prompt.n, 0);
      for (const answer of prompt.a) {
        assert.equal(answer[2], 0);
      }
    }
  }
  assert.deepEqual(await destinillionUnlimited.serverContext(unlimitedSeed), firstUnlimited);
  // Only the columns the prompts read are asked for: never lore or summary, never *.
  for (const requestLine of fakeDatabase.requests) {
    assert.equal(/select=\*|lore|summary/.test(requestLine), false, requestLine);
  }
});

await fakeDatabase.close();
process.env.SUPABASE_URL = savedSupabaseUrl;
process.env.SUPABASE_SERVICE_KEY = savedServiceKey;

if (process.exitCode === 1) {
  console.log(`\n${passed} checks passed, some failed.`);
} else {
  console.log(`\n${passed} checks passed.`);
}
