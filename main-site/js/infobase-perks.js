// Exotic perks and exotic catalysts on the info base's weapon and armour
// pages, and finding a weapon or armour piece by one of their names.
//
// The sync stores them in a row's details (scripts/exotic-perks.mjs says how
// they are shaped):
//
//   details.perks     { d2: [{ name, text, icon, column }], d1: [...] }
//   details.catalysts [{ name, perks, stats, how, goals }]
//
// A copy saved on the device before they existed has neither, and a row that
// is not exotic never does. Everything here then gives empty lists and empty
// text, so those pages look as they always did.
//
// js/infobase.js draws the blocks and searches with this file;
// js/search-suggest.js uses the names. Nothing here touches the page itself, so
// scripts/test-exotic-perks.mjs can check it.

import { escapeHtml } from "./ui.js";

// The games perks are shown for, in order, with their labels.
const PERK_GAMES = [["d2", "Destiny 2"], ["d1", "Destiny 1"]];

// The words in front of a name that says why a row was found.
const KIND_LABELS = { perk: "perk", catalyst: "catalyst" };

// The buttons a perk's text can name, in square brackets.
const BUTTON_PATTERN = /\[([A-Z][A-Za-z ]+)\]/g;

// ---------------------------------------------------------------------------
// Reading a row
// ---------------------------------------------------------------------------

// True for text with something in it.
function hasText(value) {
  return typeof value === "string" && value.trim() !== "";
}

// A value that should be a list of objects: anything else gives an empty list.
function objectsOf(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((entry) => {
    return entry !== null && typeof entry === "object";
  });
}

// The perks in a stored list that have a name and a text.
function readPerks(storedPerks) {
  return objectsOf(storedPerks).filter((perk) => {
    return hasText(perk.name) && hasText(perk.text);
  });
}

// A row's details, or an empty object when it has none.
function detailsOf(row) {
  if (row.details === null || typeof row.details !== "object") {
    return {};
  }
  return row.details;
}

// A row's exotic perks by game: { d2: [...], d1: [...] }, both always lists.
export function perksByGameOf(row) {
  const storedPerks = detailsOf(row).perks;
  const perksByGame = { d2: [], d1: [] };
  if (storedPerks === null || typeof storedPerks !== "object") {
    return perksByGame;
  }
  for (const [game] of PERK_GAMES) {
    perksByGame[game] = readPerks(storedPerks[game]);
  }
  return perksByGame;
}

// A row's exotic catalysts, each with every part there: { name, perks: [],
// stats: [["Stability", 20]], how: "", goals: [] }.
export function catalystsOf(row) {
  return objectsOf(detailsOf(row).catalysts)
    .filter((catalyst) => {
      return hasText(catalyst.name);
    })
    .map((catalyst) => {
      let stats = [];
      if (catalyst.stats !== null && typeof catalyst.stats === "object") {
        stats = Object.entries(catalyst.stats).filter(([, change]) => {
          return Number.isFinite(change) && change !== 0;
        });
      }
      let how = "";
      if (hasText(catalyst.how)) {
        how = catalyst.how;
      }
      const goals = objectsOf(catalyst.goals).filter((goal) => {
        return hasText(goal.text) && Number.isFinite(goal.count);
      });
      return { name: catalyst.name, perks: readPerks(catalyst.perks), stats, how, goals };
    });
}

// ---------------------------------------------------------------------------
// Finding a row by a perk or catalyst
// ---------------------------------------------------------------------------

// Every perk and catalyst name of a row, once each: [{ kind, name }], kind
// "perk" or "catalyst". The perks a catalyst gives count as "catalyst".
export function perkNamesOf(row) {
  const found = [];
  const seenNames = new Set();
  const add = (kind, name) => {
    if (!seenNames.has(name)) {
      seenNames.add(name);
      found.push({ kind, name });
    }
  };
  const perksByGame = perksByGameOf(row);
  for (const [game] of PERK_GAMES) {
    for (const perk of perksByGame[game]) {
      add("perk", perk.name);
    }
  }
  for (const catalyst of catalystsOf(row)) {
    for (const perk of catalyst.perks) {
      add("catalyst", perk.name);
    }
    add("catalyst", catalyst.name);
  }
  return found;
}

// Why a row was found: "perk: Memento Mori".
export function perkReason({ kind, name }) {
  return `${KIND_LABELS[kind]}: ${name}`;
}

// The perk or catalyst a search found a row by: the first with the whole
// search in its name, else the first with one of the search's words that the
// row's own text (its name, summary, type ...) does not have. null when that
// text has every word, so the row needs no explaining. Both texts are in
// lower case.
export function perkFoundBy(row, query, ownText) {
  const missingWords = query.split(/\s+/).filter((word) => {
    return !ownText.includes(word);
  });
  if (!missingWords.length) {
    return null;
  }
  const names = perkNamesOf(row);
  let foundBy = names.find((entry) => {
    return entry.name.toLowerCase().includes(query);
  });
  if (foundBy === undefined) {
    foundBy = names.find((entry) => {
      return missingWords.some((word) => {
        return entry.name.toLowerCase().includes(word);
      });
    });
  }
  if (foundBy === undefined) {
    return null;
  }
  return foundBy;
}

// ---------------------------------------------------------------------------
// The blocks on a row's page
// ---------------------------------------------------------------------------

// A perk's text as html: its line breaks are kept by the style sheet, and the
// buttons it names are drawn as keys.
export function perkTextHtml(text) {
  return escapeHtml(text).replace(BUTTON_PATTERN, "<kbd>$1</kbd>");
}

// One perk: its small picture, name and text. `tools` holds js/infobase.js's
// own { pictureHtml(token, cssClass), copyHtml(text, label) }. Without
// `showName` only the text (for a catalyst's perk named like the catalyst).
function perkHtml(perk, tools, showName = true) {
  let nameHtml = "";
  let copiedText = perk.text;
  if (showName) {
    nameHtml = `<h4 class="ib-perk-name">${escapeHtml(perk.name)}</h4>`;
    copiedText = `${perk.name}: ${perk.text}`;
  }
  return `
    <div class="ib-perk ib-line">
      <span class="ib-perk-body">
        ${tools.pictureHtml(perk.icon, "ib-perk-icon")}
        <span class="ib-perk-words">${nameHtml}<span class="ib-perk-text">${perkTextHtml(perk.text)}</span></span>
      </span>
      ${tools.copyHtml(copiedText, perk.name)}
    </div>`;
}

// A list of perks as html. Perks that come in two columns (the exotic class
// items) are shown column by column.
function perkListHtml(perks, tools) {
  const draw = (perk) => {
    return perkHtml(perk, tools);
  };
  const hasColumns = perks.some((perk) => {
    return perk.column === 2;
  });
  if (!hasColumns) {
    return perks.map(draw).join("");
  }
  const columnsHtml = [[1, "First column"], [2, "Second column"]]
    .map(([column, label]) => {
      const columnPerks = perks.filter((perk) => {
        return perk.column === column;
      });
      return `<div class="ib-perk-column"><p class="ib-perk-label">${label}</p>${columnPerks.map(draw).join("")}</div>`;
    })
    .join("");
  return `<p class="muted ib-perk-note">Yours has one perk from each column.</p><div class="ib-perk-columns">${columnsHtml}</div>`;
}

// The "Exotic perk" block: every perk, each game apart when the item is in
// both. Empty text when the row has none.
function perksBlockHtml(row, tools) {
  const perksByGame = perksByGameOf(row);
  const gamesWithPerks = PERK_GAMES.filter(([game]) => {
    return perksByGame[game].length > 0;
  });
  if (!gamesWithPerks.length) {
    return "";
  }
  let isInBothGames = gamesWithPerks.length > 1;
  if (Array.isArray(row.games) && row.games.length > 1) {
    isInBothGames = true;
  }
  let perkCount = 0;
  const gamesHtml = gamesWithPerks
    .map(([game, label]) => {
      perkCount += perksByGame[game].length;
      let labelHtml = "";
      if (isInBothGames) {
        labelHtml = `<p class="ib-perk-label">${label}</p>`;
      }
      return labelHtml + perkListHtml(perksByGame[game], tools);
    })
    .join("");
  let heading = "Exotic perk";
  if (perkCount > 1) {
    heading = "Exotic perks";
  }
  return `<section class="ib-exotic"><h3 class="section-label">${heading}</h3>${gamesHtml}</section>`;
}

// "+20 Stability" or "-100 Draw Time", with a real minus sign.
function statChangeText([statName, change]) {
  if (change < 0) {
    return `\u2212${Math.abs(change)} ${statName}`;
  }
  return `+${change} ${statName}`;
}

// One catalyst: its name, what it gives and how to finish it.
function catalystHtml(catalyst, tools) {
  const perksHtml = catalyst.perks
    .map((perk) => {
      return perkHtml(perk, tools, perk.name !== catalyst.name);
    })
    .join("");
  let statsHtml = "";
  if (catalyst.stats.length) {
    const chipsHtml = catalyst.stats
      .map((stat) => {
        return `<li>${escapeHtml(statChangeText(stat))}</li>`;
      })
      .join("");
    statsHtml = `<ul class="ib-stats" aria-label="Stat bonuses">${chipsHtml}</ul>`;
  }
  let howHtml = "";
  if (catalyst.how || catalyst.goals.length) {
    let taskHtml = "";
    if (catalyst.how) {
      taskHtml = `<p class="ib-perk-text">${perkTextHtml(catalyst.how)}</p>`;
    }
    const goalsHtml = catalyst.goals
      .map((goal) => {
        return `<li>${escapeHtml(goal.text)}: <strong>${goal.count.toLocaleString("en-GB")}</strong></li>`;
      })
      .join("");
    let goalListHtml = "";
    if (goalsHtml) {
      goalListHtml = `<ul class="ib-goals">${goalsHtml}</ul>`;
    }
    howHtml = `<div class="ib-how"><p class="ib-perk-label">How to finish it</p>${taskHtml}${goalListHtml}</div>`;
  }
  return `<div class="ib-catalyst"><h4 class="ib-catalyst-name">${escapeHtml(catalyst.name)}</h4>${perksHtml}${statsHtml}${howHtml}</div>`;
}

// The "Exotic catalyst" block, with every catalyst when there are several to
// choose from. Empty text when the row has none.
function catalystsBlockHtml(row, tools) {
  const catalysts = catalystsOf(row);
  if (!catalysts.length) {
    return "";
  }
  let heading = "Exotic catalyst";
  let noteHtml = "";
  if (catalysts.length > 1) {
    heading = "Exotic catalysts";
    noteHtml = `<p class="muted ib-perk-note">There are ${catalysts.length} to pick from, one at a time.</p>`;
  }
  const catalystsHtml = catalysts
    .map((catalyst) => {
      return catalystHtml(catalyst, tools);
    })
    .join("");
  return `<section class="ib-exotic"><h3 class="section-label">${heading}</h3>${noteHtml}${catalystsHtml}</section>`;
}

// Both blocks of a weapon's or armour piece's page, or empty text.
export function exoticBlocksHtml(row, tools) {
  return perksBlockHtml(row, tools) + catalystsBlockHtml(row, tools);
}
