// Makes the Patch notes page's data (main-site/patch-notes.json) from
// PATCHNOTES.md. The site is served from main-site, so it cannot read a file
// in the project root. The format is checked strictly, and every problem is
// listed with its line number. The data is a plain file, not a module, because
// sw.js fetches it from the network first: somebody who sees the update bar
// still runs the old version, and should read what the new one brings.
//
// Run from anywhere, after changing PATCHNOTES.md:
//   node scripts/build-patch-notes.mjs            reads PATCHNOTES.md
//   node scripts/build-patch-notes.mjs other.md   reads another file
//
// The format, newest first:
//
//   # Patch notes
//   One short line about the page.
//
//   ## 26 December 2026
//
//   ### v182
//   - **Fishing:** one change, in plain words.
//
//   ### v181 (small)
//   - A tiny fix.
//
// The page shows version numbers and no dates. It leaves out the versions
// marked "(small)" (it only gets the numbers of the newest ones), and, in
// every version, the lines that start with "Behind the scenes:" or "Admin:".
// A version with only such lines must be marked "(small)". Work from before
// versions were counted goes under "### Before v1", at the end.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectFolder = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const NOTES_SOURCE = resolve(projectFolder, "PATCHNOTES.md");
export const NOTES_DATA = resolve(projectFolder, "main-site/patch-notes.json");

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const BEFORE_VERSIONS = "Before v1";
const SMALL_MARK = " (small)";
const BEHIND_THE_SCENES = "Behind the scenes:";
const ADMIN = "Admin:";

// A date in a sentence, such as "26 December", "December 26", "December 2026"
// or "2026-12-26".
const MONTH_CHOICE = MONTH_NAMES.join("|");
export const DATE_IN_TEXT = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)? (?:${MONTH_CHOICE})\\b|\\b(?:${MONTH_CHOICE}) \\d|\\b\\d{4}-\\d{2}-\\d{2}\\b`);

// Things a bullet may not hold, each with what to say about it.
const FORBIDDEN_IN_TEXT = [
  { pattern: /`/, problem: "takes no `code`" },
  { pattern: /\]\(|https?:\/\//, problem: "takes no links" },
  { pattern: /\u2014/, problem: "takes no em dash; use a comma or a full stop" },
  { pattern: /github|\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/i, problem: "takes no GitHub mentions or commit hashes" },
  { pattern: /[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/u, problem: "takes no emoji" },
];

// Reads a date heading, "26 December 2026", as "2026-12-26", or null when
// it is no real date.
function readDate(text) {
  const match = /^([1-9]\d?) ([A-Z][a-z]+) (\d{4})$/.exec(text);
  if (match === null) {
    return null;
  }
  const monthIndex = MONTH_NAMES.indexOf(match[2]);
  if (monthIndex === -1) {
    return null;
  }
  const date = new Date(Date.UTC(Number(match[3]), monthIndex, Number(match[1])));
  if (date.getUTCDate() !== Number(match[1])) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

// Reads a version heading, "v182" or "Before v1", as a number (0 for the
// time before versions), or null when it is neither.
function readVersionNumber(text) {
  if (text === BEFORE_VERSIONS) {
    return 0;
  }
  const match = /^v([1-9]\d*)$/.exec(text);
  if (match === null) {
    return null;
  }
  return Number(match[1]);
}

// Cuts a bullet into plain and bold pieces: "**Fishing:** more fish" gives
// [{ text: "Fishing:", isBold: true }, { text: " more fish" }]. Returns null
// when the ** do not come in pairs with words between them.
function readPieces(text) {
  const parts = text.split("**");
  if (parts.length % 2 === 0) {
    return null;
  }
  const pieces = [];
  for (let index = 0; index < parts.length; index += 1) {
    const isBold = index % 2 === 1;
    const part = parts[index];
    if (part.includes("*") || (isBold && part.trim() !== part) || (isBold && part === "")) {
      return null;
    }
    if (part === "") {
      continue;
    }
    if (isBold) {
      pieces.push({ text: part, isBold: true });
    } else {
      pieces.push({ text: part });
    }
  }
  return pieces;
}

// The words of a change, without its bold marks.
function plainText(change) {
  return change.map((piece) => {
    return piece.text;
  }).join("");
}

// Reads the whole text of PATCHNOTES.md. Returns { days }, where each day is
// { date, dateText, versions }, each version { number, name, isSmall, changes }
// and each change a list of pieces. Throws one error that lists every problem.
export function parsePatchNotes(markdown) {
  const problems = [];
  const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/);
  const days = [];
  let hasIntro = false;
  let hasTitle = false;
  let currentDay = null;
  let currentVersion = null;
  let lastVersionNumber = Infinity;

  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trimEnd();
    // Notes what is wrong with this line.
    const complain = (problem) => {
      problems.push(`line ${lineIndex + 1}: ${problem}`);
    };
    if (line === "") {
      return;
    }

    if (!hasTitle) {
      if (line !== "# Patch notes") {
        complain('the first line must be "# Patch notes"');
      }
      hasTitle = true;
      return;
    }

    if (line.startsWith("## ")) {
      const dateText = line.slice(3);
      const date = readDate(dateText);
      if (date === null) {
        complain(`"${dateText}" is not a date like "26 December 2026"`);
      } else if (days.length > 0 && date >= days[days.length - 1].date) {
        complain(`${dateText} must be earlier than the day above it, ${days[days.length - 1].dateText}`);
      }
      let sortableDate = "";
      if (date !== null) {
        sortableDate = date;
      }
      currentDay = { date: sortableDate, dateText, versions: [], line: lineIndex + 1 };
      currentVersion = null;
      days.push(currentDay);
      return;
    }

    if (line.startsWith("### ")) {
      let name = line.slice(4);
      const isSmall = name.endsWith(SMALL_MARK);
      if (isSmall) {
        name = name.slice(0, -SMALL_MARK.length);
      }
      const number = readVersionNumber(name);
      if (currentDay === null) {
        complain(`${name} stands before the first date`);
        return;
      }
      if (number === null) {
        complain(`"${name}" is not a version like "v182" or "v182 (small)" (or "${BEFORE_VERSIONS}")`);
      } else {
        if (number >= lastVersionNumber) {
          complain(`${name} must be lower than the version above it; versions fall and each stands once`);
        }
        lastVersionNumber = number;
      }
      currentVersion = { number, name, isSmall, changes: [], line: lineIndex + 1 };
      currentDay.versions.push(currentVersion);
      return;
    }

    if (line.startsWith("- ")) {
      const text = line.slice(2).trim();
      if (currentVersion === null) {
        complain("this change stands under no version");
        return;
      }
      for (const { pattern, problem } of FORBIDDEN_IN_TEXT) {
        if (pattern.test(text)) {
          complain(`a change ${problem}`);
        }
      }
      const pieces = readPieces(text);
      if (pieces === null) {
        complain("a change takes only **bold** words, with no space inside the stars, and no other *");
      } else if (pieces.length === 0) {
        complain("this change is empty");
      } else {
        currentVersion.changes.push(pieces);
        if (!currentVersion.isSmall && isForPlayers(pieces) && DATE_IN_TEXT.test(plainText(pieces))) {
          complain("the page shows no dates, so this change can't name one");
        }
      }
      return;
    }

    if (days.length === 0 && !hasIntro && /^[A-Za-z]/.test(line)) {
      hasIntro = true;
      return;
    }
    if (/^\s+[-*]/.test(line)) {
      complain("no lists inside a list");
      return;
    }
    complain(`"${line.slice(0, 40)}" is not a "## date", a "### version" or a "- change" (keep each change on one line)`);
  });

  if (!hasTitle) {
    problems.push("the file is empty");
  }
  if (!hasIntro) {
    problems.push("a short line about the page is missing under the title");
  }
  if (days.length === 0) {
    problems.push("there are no days");
  }
  for (const day of days) {
    if (day.versions.length === 0) {
      problems.push(`line ${day.line}: ${day.dateText} has no versions`);
    }
    for (const version of day.versions) {
      if (version.changes.length === 0) {
        problems.push(`line ${version.line}: ${version.name} has no changes`);
      } else if (!version.isSmall && !version.changes.some(isForPlayers)) {
        problems.push(`line ${version.line}: ${version.name} has nothing for players, so mark it "### ${version.name}${SMALL_MARK}"`);
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`The patch notes need a look:\n  ${problems.join("\n  ")}`);
  }

  return {
    days: days.map((day) => {
      return {
        date: day.date,
        dateText: day.dateText,
        versions: day.versions.map((version) => {
          return { number: version.number, name: version.name, isSmall: version.isSmall, changes: version.changes };
        }),
      };
    }),
  };
}

// Whether a change is one for players. Lines about work behind the scenes and
// about the admin pages stay in PATCHNOTES.md only.
function isForPlayers(change) {
  const text = plainText(change);
  return !text.startsWith(BEHIND_THE_SCENES) && !text.startsWith(ADMIN);
}

// What the page shows: the versions not marked small, newest first, each with
// its changes for players. The dates are left out on purpose.
export function shownVersions({ days }) {
  const shown = [];
  for (const day of days) {
    for (const version of day.versions) {
      if (!version.isSmall) {
        shown.push({ number: version.number, name: version.name, changes: version.changes.filter(isForPlayers) });
      }
    }
  }
  return shown;
}

// The numbers of the small versions newer than every version shown, newest
// first. The page says one line about these, so that somebody who has just
// seen a Reload button for one of them doesn't find nothing.
export function newestSmallVersions({ days }) {
  const numbers = [];
  for (const day of days) {
    for (const version of day.versions) {
      if (!version.isSmall) {
        return numbers;
      }
      numbers.push(version.number);
    }
  }
  return numbers;
}

// The text of patch-notes.json, one change on a line:
//   smallVersions  the numbers of the newest versions, when they are small
//   versions       what the page lists, each change a list of pieces
export function patchNotesData(notes) {
  const versionTexts = shownVersions(notes).map((version) => {
    const changeTexts = version.changes.map((change) => {
      return `      ${JSON.stringify(change)}`;
    });
    return `    { "number": ${version.number}, "name": ${JSON.stringify(version.name)}, "changes": [\n${changeTexts.join(",\n")}\n    ] }`;
  });
  return `{\n  "smallVersions": ${JSON.stringify(newestSmallVersions(notes))},\n  "versions": [\n${versionTexts.join(",\n")}\n  ]\n}\n`;
}

// Reads the notes, checks them and writes the data file.
function build() {
  let sourcePath = NOTES_SOURCE;
  if (process.argv[2] !== undefined) {
    sourcePath = resolve(process.argv[2]);
  }
  if (!existsSync(sourcePath)) {
    console.error(`There is no file at ${sourcePath}.`);
    process.exitCode = 1;
    return;
  }
  try {
    const notes = parsePatchNotes(readFileSync(sourcePath, "utf8"));
    writeFileSync(NOTES_DATA, patchNotesData(notes));
    const versionCount = notes.days.reduce((count, day) => {
      return count + day.versions.length;
    }, 0);
    console.log(`Wrote ${NOTES_DATA}: ${shownVersions(notes).length} of ${versionCount} versions are on the page.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build();
}
