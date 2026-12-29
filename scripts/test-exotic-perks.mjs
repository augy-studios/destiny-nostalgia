// Checks the info base's exotic perks and catalysts: how the sync cleans
// their texts and shapes them (scripts/exotic-perks.mjs), against a few real
// manifest entries (scripts/fixtures/exotic-manifest.json), and how the page
// reads and draws them (main-site/js/infobase-perks.js).
// Run: node scripts/test-exotic-perks.mjs

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  cleanDestiny1Text,
  cleanDestiny2Text,
  countOrdinaryPlugNames,
  destiny1ExoticStepNames,
  destiny1PerksOf,
  destiny2ExoticDetails,
  finishedCatalystsOf,
} from "./exotic-perks.mjs";
import {
  catalystsOf,
  exoticBlocksHtml,
  perkFoundBy,
  perkNamesOf,
  perkReason,
  perksByGameOf,
  perkTextHtml,
} from "../main-site/js/infobase-perks.js";

const fixturePath = fileURLToPath(new URL("./fixtures/exotic-manifest.json", import.meta.url));
const manifest = JSON.parse(readFileSync(fixturePath, "utf8"));

let passedCount = 0;
let failedCount = 0;

// Records one check: prints it and counts it.
function check(description, isTrue) {
  if (isTrue) {
    passedCount += 1;
    console.log(`ok   ${description}`);
  } else {
    failedCount += 1;
    console.log(`FAIL ${description}`);
  }
}

// Records a check that two values are the same, and shows both when not.
function checkSame(description, actual, expected) {
  const isSame = JSON.stringify(actual) === JSON.stringify(expected);
  check(description, isSame);
  if (!isSame) {
    console.log(`       got      ${JSON.stringify(actual)}\n       expected ${JSON.stringify(expected)}`);
  }
}

// The names in a list of perks or catalysts.
function namesOf(entries) {
  return entries.map((entry) => {
    return entry.name;
  });
}

// ---- texts ----

checkSame(
  "weapon and effect pictures are taken out, with their spaces",
  cleanDestiny2Text("Strong against [Shield-Piercing] Barrier Champions. [Rocket Launcher] kills [Stagger] stun ."),
  "Strong against Barrier Champions. kills stun.",
);
checkSame("a picture stuck to a word goes too", cleanDestiny2Text("Create [Solar]Firesprites."), "Create Firesprites.");
checkSame(
  "buttons stay, evenly spaced",
  cleanDestiny2Text("[Alternate Weapon Action]  : Swap modes.\r\nHold[Reload]to vent."),
  "[Alternate Weapon Action]: Swap modes.\nHold [Reload] to vent.",
);
checkSame("an element that starts a bullet stays as a word", cleanDestiny2Text("Effects:\n  •  [Arc] Blinds targets."), "Effects:\n• Arc: Blinds targets.");
checkSame("the game's own brackets stay", cleanDestiny2Text("This [weapon|instrument|topology] adapts."), "This [weapon|instrument|topology] adapts.");
checkSame("a number the game fills in goes with its brackets", cleanDestiny2Text("Kills heal you (up to {var:12} times). Ends."), "Kills heal you. Ends.");
checkSame("or with its sentence", cleanDestiny2Text("Kills heal you. Lasts {var:12} seconds. Ends."), "Kills heal you. Ends.");
checkSame("a missing text is empty", [cleanDestiny2Text(undefined), cleanDestiny2Text(null), cleanDestiny1Text(undefined)], ["", "", ""]);
checkSame("Destiny 1's lost buttons leave a whole sentence", cleanDestiny1Text("Use  to guard."), "Guard.");
checkSame("also in the middle", cleanDestiny1Text("Press ,  while airborne to evade."), "Press while airborne to evade.");

// ---- Destiny 2 ----

const { items, plugSets, objectives, stats, statGroups, sandboxPerks } = manifest.destiny2;
const tables = {
  items, plugSets, objectives, stats, statGroups, sandboxPerks,
  ordinaryNames: countOrdinaryPlugNames(items, plugSets),
  finishedCatalysts: finishedCatalystsOf(items),
};

// An exotic's perks and catalysts, from every version of it in the fixture.
function detailsOfExotic(name, usedTables = tables) {
  const versions = Object.values(items).filter((item) => {
    return item.displayProperties.name === name && item.inventory !== undefined && item.inventory.tierTypeName === "Exotic";
  });
  return destiny2ExoticDetails(versions, usedTables);
}

const ace = detailsOfExotic("Ace of Spades");
checkSame("Ace of Spades has Memento Mori, and not Firefly, which ordinary guns roll", namesOf(ace.perks), ["Memento Mori"]);
check("with the game's text and a picture", ace.perks[0].text.startsWith("Reloading after a kill loads magazine") && ace.perks[0].icon.endsWith(".png"));
checkSame("its catalyst gives Funeral Pyre", namesOf(ace.catalysts[0].perks), ["Funeral Pyre"]);
checkSame("and says how to finish it", [ace.catalysts[0].how, ace.catalysts[0].goals], [
  "Defeat targets using this weapon to unlock this upgrade.",
  [{ text: "Targets defeated", count: 500 }],
]);
check("the empty socket and the kill trackers are not catalysts", ace.catalysts.length === 1);
check("empty parts are not stored", !("stats" in ace.catalysts[0]));

const whisper = detailsOfExotic("Whisper of the Worm");
checkSame("Whisper of the Worm's versions give one White Nail", namesOf(whisper.perks), ["White Nail"]);
checkSame("and one catalyst, Whispered Breathing", [namesOf(whisper.catalysts), namesOf(whisper.catalysts[0].perks)], [["Whisper Catalyst"], ["Whispered Breathing"]]);
checkSame("with its stat bonus", whisper.catalysts[0].stats, { "Reload Speed": 30 });

const coldheart = detailsOfExotic("Coldheart");
checkSame("an old catalyst told in three plugs is one", [namesOf(coldheart.catalysts), coldheart.catalysts[0].stats], [["Coldheart Catalyst"], { Stability: 20, "Reload Speed": 20 }]);
checkSame("with the perk that only its finished copy names", namesOf(coldheart.catalysts[0].perks), ["Supercharged Magazine"]);
check("and still says how to finish it", coldheart.catalysts[0].how.startsWith("Defeat enemies using Coldheart"));
const prospector = detailsOfExotic("The Prospector").catalysts[0];
checkSame("The Prospector's finished catalyst has the last word on its stats", [namesOf(prospector.perks), prospector.stats], [["Danger Zone"], { "Reload Speed": 50, "Blast Radius": 40 }]);
const otherNames = new Map([...tables.finishedCatalysts].map(([key, plug]) => {
  return [key.replace("Coldheart", "Sweet Business"), plug];
}));
const coldheartAlone = detailsOfExotic("Coldheart", { ...tables, finishedCatalysts: otherNames }).catalysts[0];
check("another weapon's finished catalyst in the same slot is not taken", !("perks" in coldheartAlone));
checkSame("and stats alone are fine", coldheartAlone.stats, { Stability: 20, "Reload Speed": 20 });
checkSame("Gjallarhorn's magazine bonus is the number the game shows", detailsOfExotic("Gjallarhorn").catalysts[0].stats, { Magazine: 1 });
check("Izanagi's Burden keeps Honed Edge", namesOf(detailsOfExotic("Izanagi's Burden").perks).includes("Honed Edge"));
const barrow = detailsOfExotic("Barrow-Dyad");
checkSame("Barrow-Dyad lists all its catalysts", namesOf(barrow.catalysts), ["High-Impact Reserves Refit", "Hatchling Refit", "One for All Refit", "Target Lock Refit"]);

for (const [classItem, ownPerk, otherPerk] of [
  ["Relativism", "Spirit of Galanor", "Spirit of the Stag"],
  ["Solipsism", "Spirit of the Stag", "Spirit of Hoarfrost"],
  ["Stoicism", "Spirit of Hoarfrost", "Spirit of Galanor"],
]) {
  const perks = detailsOfExotic(classItem).perks;
  const columnSizes = [1, 2].map((column) => {
    return perks.filter((perk) => {
      return perk.column === column;
    }).length;
  });
  checkSame(`${classItem} can roll eight perks in each column`, columnSizes, [8, 8]);
  check(`${classItem} has its own class's perks and the shared ones`, namesOf(perks).includes(ownPerk) && namesOf(perks).includes("Spirit of Verity") && !namesOf(perks).includes(otherPerk));
}
checkSame("without the plug, stat and perk definitions nothing breaks", destiny2ExoticDetails([Object.values(items)[0]], {
  items: {}, plugSets: {}, objectives: {}, stats: {}, statGroups: {}, sandboxPerks: {}, ordinaryNames: new Map(), finishedCatalysts: new Map(),
}), { perks: [], catalysts: [] });

// ---- Destiny 1 ----

const grids = new Map(manifest.destiny1.grids.map((grid) => {
  return [grid.gridHash, grid];
}));
const stepNames = destiny1ExoticStepNames(manifest.destiny1.items, grids);

// The Destiny 1 perks of an exotic in the fixture.
function destiny1PerksNamed(name) {
  const versions = manifest.destiny1.items.filter((item) => {
    return item.itemName === name;
  });
  return destiny1PerksOf(versions, grids, stepNames);
}

check("Destiny 1's Ace of Spades has Maverick", namesOf(destiny1PerksNamed("Ace of Spades")).includes("Maverick"));
check("Bad Juju's two versions give one String of Curses", namesOf(destiny1PerksNamed("Bad Juju")).filter((name) => {
  return name === "String of Curses";
}).length === 1);
check("Twilight Garrison's lost button reads right", destiny1PerksNamed("Twilight Garrison").some((perk) => {
  return perk.text === "Press while airborne to evade.";
}));
const khvostovNames = namesOf(destiny1PerksNamed("Khvostov 7G-0X"));
check("the Khvostov 7G-0X's sights and firing modes are not perks", ["450 RPM", "Burst Fire", "Classic Scope", "Semi-Auto"].every((name) => {
  return !khvostovNames.includes(name);
}));
checkSame("an item without a talent grid has no perks", destiny1PerksOf([{ talentGridHash: 1 }], grids, stepNames), []);

// ---- the page ----

const tools = {
  // Stands in for the info base's picture and copy button.
  pictureHtml: (token) => {
    if (token) {
      return `<img data-picture="${token}">`;
    }
    return "";
  },
  copyHtml: (text) => {
    return `<button data-copy="${text.length}"></button>`;
  },
};
const row = { name: "Ace of Spades", games: ["d1", "d2"], details: { perks: { d2: ace.perks, d1: [{ name: "Maverick", text: "Precision kills <b>" }] }, catalysts: ace.catalysts } };
const html = exoticBlocksHtml(row, tools);
check("both games are shown apart, Destiny 2 first", html.indexOf(">Destiny 2<") > 0 && html.indexOf(">Destiny 1<") > html.indexOf("Memento Mori"));
check("the catalyst comes after the perks, with its goal", html.indexOf("Funeral Pyre") > html.indexOf("Maverick") && html.includes("Targets defeated: <strong>500</strong>"));
check("the manifest's text is escaped", html.includes("&lt;b&gt;") && !html.includes("<b>"));
check("stat bonuses show with their sign", exoticBlocksHtml({ details: { catalysts: [{ name: "C", stats: { "Draw Time": -100, Range: 20 } }] } }, tools).includes("\u2212100 Draw Time</li><li>+20 Range"));
check("a class item shows its two columns", exoticBlocksHtml({ games: ["d2"], details: { perks: { d2: detailsOfExotic("Relativism").perks } } }, tools).includes("Second column"));
check("buttons are drawn as keys", perkTextHtml("[Reload] to vent") === "<kbd>Reload</kbd> to vent");
for (const [description, oldRow] of [
  ["no details", { details: null }],
  ["details from before", { details: { source: { d2: ["Somewhere"] } } }],
  ["details without the key at all", {}],
  ["details of another shape", { details: { perks: "x", catalysts: { a: 1 } } }],
  ["broken perks", { details: { perks: { d2: [null, { name: "x" }] }, catalysts: [null, {}] } }],
]) {
  check(`a row with ${description} shows nothing and finds nothing`, exoticBlocksHtml(oldRow, tools) === "" && perkNamesOf(oldRow).length === 0);
}
checkSame("reading gives every part", [perksByGameOf(row).d1.length, catalystsOf(row)[0].stats], [1, []]);
checkSame("the names to search by", perkNamesOf(row).map(perkReason), ["perk: Memento Mori", "perk: Maverick", "catalyst: Funeral Pyre", "catalyst: Ace of Spades Catalyst"]);
checkSame("a search in the row's own text needs no reason", perkFoundBy(row, "ace spades", "ace of spades hand cannon"), null);
checkSame("one that only a perk has names it", perkFoundBy(row, "memento mori", "ace of spades hand cannon"), { kind: "perk", name: "Memento Mori" });
checkSame("also when mixed with the row's own words", perkFoundBy(row, "ace pyre", "ace of spades hand cannon"), { kind: "catalyst", name: "Funeral Pyre" });

console.log(`\n${passedCount} checks passed, ${failedCount} failed`);
if (failedCount > 0) {
  process.exit(1);
}
