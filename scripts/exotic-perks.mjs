// Exotic perks and exotic catalysts for the info base's weapons and armour,
// read out of Bungie's manifests. scripts/sync-bungie.mjs calls it for every
// exotic item and stores the result in the row's details:
//
//   details.perks = { d2: [perk, ...], d1: [perk, ...] }
//     perk = { name, text, icon, column }
//     (icon is a Bungie picture path, left out when there is none; column, 1
//     or 2, only for the exotic class items, whose perks are rolled)
//   details.catalysts = [catalyst, ...]            Destiny 2 weapons only
//     catalyst = { name, perks: [perk, ...], stats: { "Stability": 20 },
//                  how: "Defeat targets ...", goals: [{ text, count }] }
//     (every part but the name is left out when the manifest has nothing)
//
// The names, texts and numbers are the game's own. What cannot be shown as
// text (little pictures, numbers the game fills in while you play) is taken
// out so that the sentence still reads right.
//
// No packages, no network and no database, so scripts/test-exotic-perks.mjs
// can check it on its own.

// ---------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------

// The buttons Bungie names in square brackets. They stay in the text, because
// a sentence such as "[Reload] to vent the heat" needs them; the site draws
// them as keys. Every other bracketed picture name is dropped.
const BUTTON_NAMES = new Set([
  "Alternate Weapon Action", "Heavy Attack", "Light Attack", "Shoot", "Grenade", "Air Dodge", "Block", "Super",
  "Aim Down Sights", "Reload", "Melee", "Class Ability", "Jump", "Crouch", "Sprint", "Interact",
]);

const ELEMENT_NAMES = "Kinetic|Arc|Solar|Void|Stasis|Strand|Prismatic";

// A text without the numbers Bungie fills in while you play ({var:...}).
// One in round brackets goes with its brackets; otherwise the whole sentence
// goes, since half a sentence would say something else.
function withoutNumberVariables(text) {
  return text
    .replace(/\s*\([^()]*\{var:[^}]*\}[^()]*\)/g, "")
    .split("\n")
    .map((line) => {
      if (!line.includes("{var:")) {
        return line;
      }
      return line
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => {
          return !sentence.includes("{var:");
        })
        .join(" ");
    })
    .join("\n");
}

// One Destiny 2 text, ready to show: picture names, number variables and
// stray spaces taken out, bullets and blank lines made even.
export function cleanDestiny2Text(rawText) {
  if (typeof rawText !== "string") {
    return "";
  }
  let text = rawText.replace(/\r\n?/g, "\n");
  // Button names the game puts in itself, with the "with" that leads to them.
  text = text.replace(/(\s+with)?\s*(\[###[^\]]*###\]\s*)+/g, " ");
  text = withoutNumberVariables(text);
  // At the start of a bullet an element's picture says which element the
  // line is about, so its name stays: "• [Arc] Blinds" is "• Arc: Blinds".
  text = text.replace(new RegExp(`(^|\\n)(\\s*•\\s*)\\[(${ELEMENT_NAMES})\\]\\s*`, "g"), "$1$2$3: ");
  text = text.replace(/\[([A-Z][A-Za-z -]*)\]/g, (match, pictureName) => {
    if (BUTTON_NAMES.has(pictureName)) {
      return ` ${match} `;
    }
    return " ";
  });
  return tidySpaces(text);
}

// One Destiny 1 text, ready to show. That manifest has lost the button
// pictures altogether ("Use  to guard."), so the words that led to the button
// go too: "Guard.".
export function cleanDestiny1Text(rawText) {
  if (typeof rawText !== "string") {
    return "";
  }
  const text = rawText
    .replace(/\r\n?/g, "\n")
    .replace(/\bUse {2,}to ([a-z])/g, (match, firstLetter) => {
      return firstLetter.toUpperCase();
    })
    .replace(/\bPress[ ,]{2,}(?=\S)/g, "Press ")
    .replace(/ on[ ,]{2,}(?=\.)/g, "");
  return tidySpaces(text);
}

// Evens out the spaces: one between words, none before punctuation or at the
// ends of lines, and never more than one blank line.
function tidySpaces(text) {
  return text
    .split("\n")
    .map((line) => {
      return line
        .replace(/[ \t\u00a0]+/g, " ")
        .replace(/ +([.,;:!?])/g, "$1")
        .replace(/^\s*:\s*/, "")
        .replace(/^\s*•\s*/, "• ")
        .trim();
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// Destiny 2: what an item can hold
// ---------------------------------------------------------------------------

// The definitions this file needs besides the items, by their manifest name.
export const PERK_DEFINITIONS = [
  "DestinyPlugSetDefinition",
  "DestinyObjectiveDefinition",
  "DestinyStatDefinition",
  "DestinyStatGroupDefinition",
  "DestinySandboxPerkDefinition",
];

// An object's named list, or an empty one.
function listOf(holder, key) {
  if (holder === null || holder === undefined || !Array.isArray(holder[key])) {
    return [];
  }
  return holder[key];
}

// A definition's name, without spaces at its ends, or "".
function nameOf(definition) {
  if (!definition || !definition.displayProperties || typeof definition.displayProperties.name !== "string") {
    return "";
  }
  return definition.displayProperties.name.trim();
}

// A definition's raw description, or "".
function descriptionOf(definition) {
  if (!definition || !definition.displayProperties || typeof definition.displayProperties.description !== "string") {
    return "";
  }
  return definition.displayProperties.description;
}

// A picture path worth storing, or "" (Bungie's "missing" picture is not).
function usableIcon(path) {
  if (typeof path === "string" && path.startsWith("/") && !path.includes("missing_icon")) {
    return path;
  }
  return "";
}

// A definition's picture path, or "".
function iconOf(definition) {
  if (!definition || !definition.displayProperties) {
    return "";
  }
  return usableIcon(definition.displayProperties.icon);
}

// The kind of slot a plug goes into ("intrinsics", "barrels", ...), or "".
function plugCategoryOf(plug) {
  if (!plug || !plug.plug || typeof plug.plug.plugCategoryIdentifier !== "string") {
    return "";
  }
  return plug.plug.plugCategoryIdentifier;
}

// Every plug one socket can hold (its first, fixed, chosen and rolled ones),
// as definitions, without repeats.
function plugsOfSocket(socketEntry, items, plugSets) {
  const hashes = new Set();
  if (socketEntry.singleInitialItemHash) {
    hashes.add(socketEntry.singleInitialItemHash);
  }
  for (const plugItem of listOf(socketEntry, "reusablePlugItems")) {
    hashes.add(plugItem.plugItemHash);
  }
  for (const setHash of [socketEntry.reusablePlugSetHash, socketEntry.randomizedPlugSetHash]) {
    for (const plugItem of listOf(plugSets[setHash], "reusablePlugItems")) {
      hashes.add(plugItem.plugItemHash);
    }
  }
  return [...hashes]
    .map((hash) => {
      return items[hash];
    })
    .filter((plug) => {
      return Boolean(plug) && !plug.redacted;
    });
}

// How many weapons and armour pieces below exotic can hold a plug of each
// name: Map(name -> count). A trait that ordinary guns roll too ("Firefly")
// is not an exotic perk, wherever it sits.
export function countOrdinaryPlugNames(items, plugSets) {
  const counts = new Map();
  for (const item of Object.values(items)) {
    if (item.itemType !== 2 && item.itemType !== 3) {
      continue;
    }
    if (!item.inventory || item.inventory.tierTypeName === "Exotic") {
      continue;
    }
    const names = new Set();
    for (const socketEntry of listOf(item.sockets, "socketEntries")) {
      for (const plug of plugsOfSocket(socketEntry, items, plugSets)) {
        names.add(nameOf(plug));
      }
    }
    for (const name of names) {
      let count = counts.get(name);
      if (count === undefined) {
        count = 0;
      }
      counts.set(name, count + 1);
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Destiny 2: perks
// ---------------------------------------------------------------------------

// The slots an exotic perk can sit in. Barrels, bowstrings, stocks and the
// like only change numbers, so they are left out.
const PERK_CATEGORIES = new Set([
  "intrinsics", "frames", "scopes", "batteries", "magazines", "magazines_gl", "guards", "origins",
  "enhancements.exotic.aeon_cult",
]);

// Plugs that pass every other test but are not perks: a note about later
// drops, and a sight that only changes numbers.
const NOT_EXOTIC_PERKS = new Set(["Transformative", "Horizon Ironsights"]);

// A name on this many ordinary items or more is not exotic. A few exotic
// names turn up on one stray item, so it is not simply one.
const ORDINARY_COUNT = 3;

// A crafted weapon's intrinsic comes again in stronger copies, "White Nail
// II" to "V": the name without the numeral.
function withoutLevel(name) {
  return name.replace(/ (?:II|III|IV|V)$/, "");
}

// The text of a plug: its own, or, for the Aeon armour's roles, that and the
// perks the role gives.
function perkTextOf(plug, sandboxPerks) {
  const ownText = cleanDestiny2Text(descriptionOf(plug));
  if (plugCategoryOf(plug) !== "enhancements.exotic.aeon_cult") {
    return ownText;
  }
  const paragraphs = [ownText];
  for (const perk of grantedPerksOf(plug, sandboxPerks)) {
    paragraphs.push(`${perk.name}: ${perk.text}`);
  }
  return paragraphs.join("\n\n");
}

// The perks a plug gives that have a name and a text, without repeats.
function grantedPerksOf(plug, sandboxPerks) {
  const perks = [];
  for (const reference of listOf(plug, "perks")) {
    const definition = sandboxPerks[reference.perkHash];
    if (!definition || definition.isDisplayable === false) {
      continue;
    }
    addPerk(perks, {
      name: cleanDestiny2Text(nameOf(definition)),
      text: cleanDestiny2Text(descriptionOf(definition)),
      icon: iconOf(definition),
    });
  }
  return perks;
}

// Puts a perk at the end of a list, unless it has no name or text or one of
// that name is there already. Empty parts are left out of what is stored.
function addPerk(perks, { name, text, icon, column }) {
  if (!name || !text || /^classified$/i.test(name)) {
    return;
  }
  const isKnown = perks.some((perk) => {
    return perk.name === name;
  });
  if (isKnown) {
    return;
  }
  const perk = { name, text };
  if (icon) {
    perk.icon = icon;
  }
  if (column) {
    perk.column = column;
  }
  perks.push(perk);
}

// The exotic perks of one Destiny 2 weapon or armour piece, in socket order.
// `tables` is { items, plugSets, sandboxPerks, ordinaryNames }; for the
// catalysts also { objectives, stats, statGroups, finishedCatalysts }.
export function destiny2PerksOf(item, tables) {
  const perks = [];
  for (const socketEntry of listOf(item.sockets, "socketEntries")) {
    const plugs = plugsOfSocket(socketEntry, tables.items, tables.plugSets);
    for (const plug of plugs) {
      const name = nameOf(plug);
      let ordinaryCount = tables.ordinaryNames.get(name);
      if (ordinaryCount === undefined) {
        ordinaryCount = 0;
      }
      // The trait an exotic comes with is always its own, even when others
      // share the name (Izanagi's Burden's "Honed Edge" is a sword part too).
      const isBuiltIn = plug.hash === socketEntry.singleInitialItemHash && plugCategoryOf(plug) === "intrinsics";
      const isOrdinary = ordinaryCount >= ORDINARY_COUNT && !isBuiltIn;
      if (!PERK_CATEGORIES.has(plugCategoryOf(plug)) || NOT_EXOTIC_PERKS.has(name) || isOrdinary) {
        continue;
      }
      if (/^Spirit of /.test(name)) {
        return classItemPerks(item, tables);
      }
      addPerk(perks, { name: withoutLevel(name), text: perkTextOf(plug, tables.sandboxPerks), icon: iconOf(plug) });
    }
  }
  return perks;
}

// The perks an exotic class item (Relativism, Stoicism, Solipsism) can roll.
// Its sockets name only one perk each, so the rest come from the perks
// themselves: Bungie numbered them in runs, one run for each class and one
// that all three share, and in each run the perks of the first column carry
// armour stats and those of the second carry none.
function classItemPerks(classItem, tables) {
  const spiritPerks = Object.values(tables.items)
    .filter((plug) => {
      return plugCategoryOf(plug) === "intrinsics" && /^Spirit of /.test(nameOf(plug));
    })
    .sort((firstPlug, secondPlug) => {
      return firstPlug.hash - secondPlug.hash;
    });
  const runs = [];
  for (const plug of spiritPerks) {
    const lastRun = runs[runs.length - 1];
    if (lastRun !== undefined && plug.hash - lastRun[lastRun.length - 1].hash < 16) {
      lastRun.push(plug);
    } else {
      runs.push([plug]);
    }
  }
  const ownHashes = plugHashesOf(classItem, tables);
  const allClassItemHashes = new Set();
  for (const item of Object.values(tables.items)) {
    if (item.itemType === 2 && item.inventory && item.inventory.tierTypeName === "Exotic") {
      for (const hash of plugHashesOf(item, tables)) {
        allClassItemHashes.add(hash);
      }
    }
  }
  const firstColumn = [];
  const secondColumn = [];
  for (const run of runs) {
    const isOwnRun = run.some((plug) => {
      return ownHashes.has(plug.hash);
    });
    const isAnyonesRun = run.some((plug) => {
      return allClassItemHashes.has(plug.hash);
    });
    // The run no class item names is the shared one. A perk standing alone is
    // something else that happens to be called "Spirit of ...".
    if (!isOwnRun && (isAnyonesRun || run.length < 2)) {
      continue;
    }
    for (const plug of run) {
      const perk = { name: nameOf(plug), text: cleanDestiny2Text(descriptionOf(plug)), icon: iconOf(plug) };
      if (listOf(plug, "investmentStats").length) {
        addPerk(firstColumn, { ...perk, column: 1 });
      } else {
        addPerk(secondColumn, { ...perk, column: 2 });
      }
    }
  }
  return [...firstColumn, ...secondColumn];
}

// The hashes of every "Spirit of ..." perk an item's sockets name.
function plugHashesOf(item, tables) {
  const hashes = new Set();
  for (const socketEntry of listOf(item.sockets, "socketEntries")) {
    for (const plug of plugsOfSocket(socketEntry, tables.items, tables.plugSets)) {
      if (/^Spirit of /.test(nameOf(plug))) {
        hashes.add(plug.hash);
      }
    }
  }
  return hashes;
}

// ---------------------------------------------------------------------------
// Destiny 2: catalysts
// ---------------------------------------------------------------------------

// Paragraphs every catalyst shares, which say nothing about this one.
const CATALYST_FILLER = /^(Upgrades this weapon to a Masterwork|The weapon will gain a tracker|An Exotic catalyst can be inserted|Check the Exotic catalysts section|No perk currently selected|More perks become available)/i;

// True for a plug that is a catalyst, or one part of an old one. Empty
// sockets and the kill trackers share its slot.
function isCatalystPlug(plug) {
  const category = plugCategoryOf(plug);
  if (category !== "catalysts" && !/masterwork$/.test(category)) {
    return false;
  }
  return !/^Empty /i.test(nameOf(plug)) && !/empty|tracker/.test(category);
}

// The start of the text on a finished catalyst (see finishedCatalystsOf).
const FINISHED_CATALYST_TEXT = /^When upgraded to a Masterwork/i;

// Where a finished catalyst is kept in finishedCatalystsOf's Map.
function finishedCatalystKey(plug) {
  return `${plugCategoryOf(plug)}/${nameOf(plug)}`;
}

// The first exotics' catalysts exist once more as a finished item, and only
// that one always names the perks. No socket lists it, so it is found by its
// slot and its name together: some weapons share a slot, so the slot alone
// would give one weapon another's catalyst.
// Returns Map("<slot>/<name>" -> item).
export function finishedCatalystsOf(items) {
  const finishedCatalysts = new Map();
  for (const item of Object.values(items)) {
    if (!item.redacted && isCatalystPlug(item) && FINISHED_CATALYST_TEXT.test(descriptionOf(item))) {
      finishedCatalysts.set(finishedCatalystKey(item), item);
    }
  }
  return finishedCatalysts;
}

// The number the game shows for a stat's stored value: Bungie gives points on
// that line, and the game draws straight between them.
function shownStatValue(points, storedValue) {
  const sortedPoints = [...points].sort((firstPoint, secondPoint) => {
    return firstPoint.value - secondPoint.value;
  });
  let previousPoint = sortedPoints[0];
  if (storedValue <= previousPoint.value) {
    return previousPoint.weight;
  }
  for (const point of sortedPoints.slice(1)) {
    if (storedValue <= point.value) {
      const share = (storedValue - previousPoint.value) / (point.value - previousPoint.value);
      return Math.round(previousPoint.weight + (point.weight - previousPoint.weight) * share);
    }
    previousPoint = point;
  }
  return previousPoint.weight;
}

// A weapon's stored value for a stat as it drops: its own and its first
// plugs' together.
function baseStatOf(weapon, statHash, items) {
  const holders = [weapon];
  for (const socketEntry of listOf(weapon.sockets, "socketEntries")) {
    holders.push(items[socketEntry.singleInitialItemHash]);
  }
  let total = 0;
  for (const holder of holders) {
    for (const stat of listOf(holder, "investmentStats")) {
      if (stat.statTypeHash === statHash && !stat.isConditionallyActive) {
        total += stat.value;
      }
    }
  }
  return total;
}

// The stat changes a catalyst plug gives this weapon: { "Stability": 20 }.
// Stats the weapon does not show are left out. The ones shown as a bar are
// stored as the game shows them; the ones shown as a number (magazine size,
// charge time) are stored on another scale, so those are worked out as the
// difference the game would show on this weapon. A stat with a condition is
// left out, except on a finished catalyst (`isFinished`), where the condition
// is only that the catalyst is complete.
function catalystStats(plug, weapon, tables, isFinished = false) {
  const stats = {};
  let statGroupHash = null;
  if (weapon.stats) {
    statGroupHash = weapon.stats.statGroupHash;
  }
  const scaledStats = listOf(tables.statGroups[statGroupHash], "scaledStats");
  for (const stat of listOf(plug, "investmentStats")) {
    const statName = nameOf(tables.stats[stat.statTypeHash]);
    const scaledStat = scaledStats.find((candidate) => {
      return candidate.statHash === stat.statTypeHash;
    });
    const isLeftOut = stat.isConditionallyActive && !isFinished;
    if (!statName || !scaledStat || !stat.value || isLeftOut) {
      continue;
    }
    let change = stat.value;
    const points = listOf(scaledStat, "displayInterpolation");
    if (scaledStat.displayAsNumeric && points.length) {
      const base = baseStatOf(weapon, stat.statTypeHash, tables.items);
      change = shownStatValue(points, base + stat.value) - shownStatValue(points, base);
    }
    if (change) {
      stats[statName] = change;
    }
  }
  return stats;
}

// How a catalyst is finished: the paragraphs of its text that are about
// that, without the ones every catalyst shares or that repeat its perk.
function catalystTask(plug, perks) {
  return cleanDestiny2Text(descriptionOf(plug))
    .split(/\n{2,}/)
    .filter((paragraph) => {
      if (CATALYST_FILLER.test(paragraph)) {
        return false;
      }
      return !perks.some((perk) => {
        return perk.text.includes(paragraph) || perk.name === paragraph;
      });
    })
    .join("\n\n");
}

// A catalyst's goals: [{ text: "Targets defeated", count: 500 }].
function catalystGoals(plug, objectives) {
  const goals = [];
  for (const objectiveHash of listOf(plug.objectives, "objectiveHashes")) {
    const objective = objectives[objectiveHash];
    if (!objective) {
      continue;
    }
    const text = cleanDestiny2Text(objective.progressDescription);
    if (text && objective.completionValue > 0) {
      goals.push({ text, count: objective.completionValue });
    }
  }
  return goals;
}

// Folds one catalyst into another that is the same one told in parts.
function mergeCatalyst(target, addition) {
  for (const perk of addition.perks) {
    addPerk(target.perks, perk);
  }
  target.stats = { ...addition.stats, ...target.stats };
  if (!target.how) {
    target.how = addition.how;
  }
  if (!target.goals.length) {
    target.goals = addition.goals;
  }
  if (!/Catalyst$/.test(target.name) && /Catalyst$/.test(addition.name)) {
    target.name = addition.name;
  }
}

// Adds what the finished item says to a catalyst: the perks its other parts
// leave out, and its stats in place of theirs. The two only differ on The
// Prospector, whose "Upgrade Masterwork" still has the bonus from before its
// catalyst was changed.
function addFinishedCatalyst(catalyst, finishedPlug, weapon, tables) {
  for (const perk of grantedPerksOf(finishedPlug, tables.sandboxPerks)) {
    addPerk(catalyst.perks, perk);
  }
  const stats = catalystStats(finishedPlug, weapon, tables, true);
  if (Object.keys(stats).length) {
    catalyst.stats = stats;
  }
}

// The catalysts of one Destiny 2 weapon, in socket order: usually one, or
// several to choose from.
function catalystsOfWeapon(weapon, tables) {
  const catalysts = [];
  for (const socketEntry of listOf(weapon.sockets, "socketEntries")) {
    // The first exotics tell theirs in three plugs: an empty one and a full
    // one, both named "... Catalyst", and "Upgrade Masterwork", which has the
    // task and the stats. The perks are on a fourth, finished item.
    const plugs = plugsOfSocket(socketEntry, tables.items, tables.plugSets).filter(isCatalystPlug);
    const isToldInParts = plugs.some((plug) => {
      return nameOf(plug) === "Upgrade Masterwork";
    });
    for (const plug of plugs) {
      let perks = grantedPerksOf(plug, tables.sandboxPerks);
      const goals = catalystGoals(plug, tables.objectives);
      const isUpgradeText = /^(Upgrades this weapon|An Exotic catalyst)/i.test(descriptionOf(plug));
      if (!perks.length && !goals.length && !isUpgradeText) {
        perks = [];
        addPerk(perks, { name: nameOf(plug), text: cleanDestiny2Text(descriptionOf(plug)), icon: iconOf(plug) });
      }
      const catalyst = {
        name: cleanDestiny2Text(nameOf(plug)),
        perks,
        stats: catalystStats(plug, weapon, tables),
        how: "",
        goals,
      };
      if (goals.length) {
        catalyst.how = catalystTask(plug, perks);
      }
      // Two catalysts carry only the weapon's name.
      if (catalyst.name === nameOf(weapon)) {
        catalyst.name = `${catalyst.name} Catalyst`;
      }
      const sameCatalyst = catalysts.find((known) => {
        return isToldInParts || known.name === catalyst.name;
      });
      if (sameCatalyst) {
        mergeCatalyst(sameCatalyst, catalyst);
      } else {
        catalysts.push(catalyst);
      }
    }
    // After the merging, so that a catalyst told in parts has its real name.
    for (const plug of plugs) {
      const finishedPlug = tables.finishedCatalysts.get(finishedCatalystKey(plug));
      const catalyst = catalysts.find((known) => {
        return known.name === cleanDestiny2Text(nameOf(plug));
      });
      if (finishedPlug !== undefined && catalyst !== undefined) {
        addFinishedCatalyst(catalyst, finishedPlug, weapon, tables);
      }
    }
  }
  return catalysts;
}

// A catalyst as it is stored: without its empty parts.
function storedCatalyst(catalyst) {
  const stored = { name: catalyst.name };
  if (catalyst.perks.length) {
    stored.perks = catalyst.perks;
  }
  if (Object.keys(catalyst.stats).length) {
    stored.stats = catalyst.stats;
  }
  if (catalyst.how) {
    stored.how = catalyst.how;
  }
  if (catalyst.goals.length) {
    stored.goals = catalyst.goals;
  }
  return stored;
}

// ---------------------------------------------------------------------------
// Destiny 2: an exotic and its versions
// ---------------------------------------------------------------------------

// The perks and catalysts of an exotic, from every version of it (Bungie
// keeps a reissue or a craftable copy as an item of its own), the version the
// info base shows first: { perks, catalysts }, both lists. A perk or catalyst
// is listed once; when each version has just one catalyst it is the same one.
export function destiny2ExoticDetails(versions, tables) {
  const perks = [];
  const catalysts = [];
  for (const version of versions) {
    for (const perk of destiny2PerksOf(version, tables)) {
      addPerk(perks, perk);
    }
    if (version.itemType !== 3) {
      continue;
    }
    const versionCatalysts = catalystsOfWeapon(version, tables);
    for (const catalyst of versionCatalysts) {
      const sameCatalyst = catalysts.find((known) => {
        return known.name === catalyst.name || (catalysts.length === 1 && versionCatalysts.length === 1);
      });
      if (sameCatalyst) {
        mergeCatalyst(sameCatalyst, catalyst);
      } else {
        catalysts.push(catalyst);
      }
    }
  }
  return { perks, catalysts: catalysts.map(storedCatalyst) };
}

// ---------------------------------------------------------------------------
// Destiny 1
// ---------------------------------------------------------------------------

// The perk every Destiny 1 exotic class item shares, so it would not count as
// special by the rule below.
const SHARED_EXOTIC_STEPS = new Set(["The Life Exotic"]);

// Exotic perks that a legendary has as well: Black Spindle's from Black
// Hammer, and two of the Wrath of the Machine exotics' own.
const EXOTIC_STEPS_ON_LEGENDARIES = new Set(["White Nail", "Focused Firefly", "Sign of Four"]);

// Steps only one exotic has that are still not perks: the sights, firing
// modes and rates of fire to pick from on the Khvostov 7G-0X, which has no
// exotic perk in Destiny 1.
const NOT_EXOTIC_STEPS = new Set([
  "Modernized Scope", "Classic Scope", "Automatic", "Semi-Auto", "Burst Fire", "450 RPM", "900 RPM",
]);

// A step on more exotics than this is an ordinary one (a reload speed perk).
const MOST_EXOTICS_SHARING = 3;

// Every step (perk) of a Destiny 1 talent grid that has a name.
function stepsOfGrid(grid) {
  const steps = [];
  for (const node of listOf(grid, "nodes")) {
    for (const step of listOf(node, "steps")) {
      if (typeof step.nodeStepName === "string" && step.nodeStepName.trim()) {
        steps.push(step);
      }
    }
  }
  return steps;
}

// Which Destiny 1 perks belong to exotics: a perk no weapon or armour piece
// below exotic has, on at most three exotics. The manifest does not mark
// them, and this finds them without a list. Returns a Set of names.
// `gridsByHash` is Map(talentGridHash -> grid).
export function destiny1ExoticStepNames(items, gridsByHash) {
  const ordinaryNames = new Set();
  const exoticHolders = new Map();
  for (const item of items) {
    if (item.itemType !== 2 && item.itemType !== 3) {
      continue;
    }
    for (const step of stepsOfGrid(gridsByHash.get(item.talentGridHash))) {
      const name = step.nodeStepName.trim();
      if (item.tierTypeName !== "Exotic") {
        ordinaryNames.add(name);
        continue;
      }
      if (!exoticHolders.has(name)) {
        exoticHolders.set(name, new Set());
      }
      exoticHolders.get(name).add(item.itemName);
    }
  }
  const names = new Set();
  for (const [name, holders] of exoticHolders) {
    const isRare = holders.size <= MOST_EXOTICS_SHARING && !ordinaryNames.has(name) && !NOT_EXOTIC_STEPS.has(name);
    if (isRare || SHARED_EXOTIC_STEPS.has(name) || EXOTIC_STEPS_ON_LEGENDARIES.has(name)) {
      names.add(name);
    }
  }
  return names;
}

// The exotic perks of one Destiny 1 exotic. `versions` are its items, each
// year's re-release being one of its own; the newest one that has any is
// used (only the later ones can be infused, which their grid says), so a perk
// that was renamed is not listed twice.
export function destiny1PerksOf(versions, gridsByHash, exoticStepNames) {
  const newestFirst = [...versions].sort((firstItem, secondItem) => {
    return Number(canBeInfused(secondItem, gridsByHash)) - Number(canBeInfused(firstItem, gridsByHash));
  });
  for (const item of newestFirst) {
    const perks = [];
    for (const step of stepsOfGrid(gridsByHash.get(item.talentGridHash))) {
      const name = step.nodeStepName.trim();
      const text = cleanDestiny1Text(step.nodeStepDescription);
      const isOrnament = /^(Applies an Ornament|Adorn your)/i.test(text);
      if (exoticStepNames.has(name) && !isOrnament) {
        addPerk(perks, { name, text, icon: usableIcon(step.icon) });
      }
    }
    if (perks.length) {
      return perks;
    }
  }
  return [];
}

// True when a Destiny 1 item's grid has the Infuse step, which came with The
// Taken King: the way to tell a year two or three version from the first.
function canBeInfused(item, gridsByHash) {
  return stepsOfGrid(gridsByHash.get(item.talentGridHash)).some((step) => {
    return step.nodeStepName.trim() === "Infuse";
  });
}
