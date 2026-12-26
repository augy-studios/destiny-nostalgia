// Checks the patch notes: PATCHNOTES.md, the page's data made from it, that
// the version in sw.js has its entry, and that sw.js fetches the data from the
// network first. Also checks the reader itself.
// Run: node scripts/test-patch-notes.mjs
// (with a path, it checks that file instead of PATCHNOTES.md)

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DATE_IN_TEXT, NOTES_DATA, NOTES_SOURCE, newestSmallVersions, parsePatchNotes, patchNotesData, shownVersions,
} from "./build-patch-notes.mjs";

let passed = 0;

// Runs one named check and counts it.
function check(name, run) {
  run();
  passed += 1;
  console.log(`ok   ${name}`);
}

let sourcePath = NOTES_SOURCE;
if (process.argv[2] !== undefined) {
  sourcePath = resolve(process.argv[2]);
}

const dataText = readFileSync(NOTES_DATA, "utf8").replaceAll("\r\n", "\n");
const pageData = JSON.parse(dataText);
const serviceWorker = readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
const notesFile = parsePatchNotes(readFileSync(sourcePath, "utf8"));
// Every version in the notes, small ones too.
const versions = notesFile.days.flatMap((day) => {
  return day.versions;
});

// A small set of notes that reads well, to break one line of at a time.
const GOOD_NOTES = [
  "# Patch notes", "What's new.", "", "## 2 March 2026", "", "### v2", "- **Fishing:** more fish.", "- Tidier.",
  "", "## 1 March 2026", "", "### v1", "- First.", "", "### Before v1", "- The start.", "",
];

// Expects the good notes with one line changed to be refused, for a reason
// that matches the pattern.
function expectRefused(lineIndex, newLine, pattern) {
  const lines = [...GOOD_NOTES];
  lines[lineIndex] = newLine;
  assert.throws(() => {
    parsePatchNotes(lines.join("\n"));
  }, pattern);
}

check("the reader takes good notes apart, with Windows line ends too", () => {
  const notes = parsePatchNotes(GOOD_NOTES.join("\r\n"));
  assert.deepEqual(notes.days[0], {
    date: "2026-03-02",
    dateText: "2 March 2026",
    versions: [{ number: 2, name: "v2", isSmall: false, changes: [[{ text: "Fishing:", isBold: true }, { text: " more fish." }], [{ text: "Tidier." }]] }],
  });
  assert.equal(notes.days[1].versions[1].number, 0);
});

check("the reader refuses what the page can't show, and says where", () => {
  expectRefused(0, "# Notes", /line 1: the first line/);
  expectRefused(3, "## 31 February 2026", /line 4: .* is not a date/);
  expectRefused(3, "## 1 March 2026", /line 10: .* must be earlier/);
  expectRefused(5, "### v1", /line 12: v1 must be lower/);
  expectRefused(5, "### 2", /line 6: "2" is not a version/);
  expectRefused(5, "### v2 (tiny)", /line 6: .* is not a version/);
  expectRefused(12, "- Behind the scenes: tidying.", /line 12: v1 has nothing for players/);
  expectRefused(7, "- Fixed on 1 March.", /line 8: .*no dates/);
  expectRefused(12, "", /line 12: v1 has no changes/);
  expectRefused(7, "  - Nested.", /line 8: no lists inside a list/);
  expectRefused(7, "- A `word`.", /line 8: .*code/);
  expectRefused(7, "- See https://example.com", /line 8: .*links/);
  expectRefused(7, "- **Half bold.", /line 8: .*bold/);
  expectRefused(7, "- One \u2014 two.", /line 8: .*em dash/);
  expectRefused(7, "- See GitHub.", /line 8: .*GitHub/);
  expectRefused(7, "- Made in 4b0c53b.", /line 8: .*hashes/);
  expectRefused(7, "Loose words.", /line 8: "Loose words\."/);
});

check("small versions, dates and lines not for players stay off the page", () => {
  const lines = [...GOOD_NOTES];
  lines[12] = "- First.\n- Behind the scenes: tidying.\n- Admin: a new list.\n- **Admin:** another.";
  lines[14] = "### Before v1 (small)";
  const notes = parsePatchNotes(lines.join("\n"));
  assert.deepEqual(shownVersions(notes)[1], { number: 1, name: "v1", changes: [[{ text: "First." }]] });
  assert.equal(shownVersions(notes).length, 2);
  assert.doesNotMatch(patchNotesData(notes), /March|2026/);
});

check("only the newest small versions are named, by number", () => {
  const lines = [...GOOD_NOTES];
  assert.deepEqual(newestSmallVersions(parsePatchNotes(lines.join("\n"))), []);
  // An old small one is not named.
  lines[11] = "### v1 (small)";
  assert.deepEqual(newestSmallVersions(parsePatchNotes(lines.join("\n"))), []);
  lines[5] = "### v3 (small)\n- Tiny secret words.\n\n### v2 (small)";
  const notes = parsePatchNotes(lines.join("\n"));
  assert.deepEqual(newestSmallVersions(notes), [3, 2, 1]);
  assert.deepEqual(JSON.parse(patchNotesData(notes)).smallVersions, [3, 2, 1]);
  assert.doesNotMatch(patchNotesData(notes), /Tiny secret words/);
});

check("the page's data matches the notes file", () => {
  assert.ok(dataText === patchNotesData(notesFile), "patch-notes.json is out of date: run node scripts/build-patch-notes.mjs");
  assert.deepEqual(pageData, { smallVersions: newestSmallVersions(notesFile), versions: shownVersions(notesFile) });
});

check("the page's data holds no date", () => {
  assert.doesNotMatch(dataText, DATE_IN_TEXT);
  for (const version of pageData.versions) {
    assert.deepEqual(Object.keys(version), ["number", "name", "changes"]);
  }
});

check("versions fall, and each stands once, in the notes and on the page", () => {
  for (const list of [versions, pageData.versions]) {
    for (let index = 1; index < list.length; index += 1) {
      assert.ok(list[index].number < list[index - 1].number, `${list[index].name} comes after ${list[index - 1].name}`);
    }
  }
});

check("dates fall in the notes", () => {
  const { days } = notesFile;
  for (let index = 1; index < days.length; index += 1) {
    assert.ok(days[index].date < days[index - 1].date, `${days[index].dateText} is out of place`);
  }
});

check("the version in sw.js has an entry", () => {
  const match = /^const VERSION = "destinycorridors-v(\d+)";/m.exec(serviceWorker);
  assert.ok(match !== null, "sw.js has a VERSION");
  const hasEntry = versions.some((version) => {
    return version.number === Number(match[1]);
  });
  assert.ok(hasEntry, `add v${match[1]} to PATCHNOTES.md, then run node scripts/build-patch-notes.mjs`);
});

// Somebody who sees the update bar still runs the old worker, so a cache first
// answer would show them the old notes.
check("sw.js answers the notes from the network first, and keeps a copy", () => {
  assert.match(serviceWorker, /^ {2}"\/patch-notes\.json",$/m);
  assert.match(serviceWorker, /url\.pathname === PATCH_NOTES_FILE\) \{\n\s+answer\(event, patchNotes\(event\)\)/);
  const hosting = JSON.parse(readFileSync(new URL("../main-site/vercel.json", import.meta.url), "utf8"));
  const rule = hosting.headers.find((entry) => {
    return entry.source === "/patch-notes.json";
  });
  assert.deepEqual(rule.headers, [{ key: "Cache-Control", value: "no-cache" }]);
});

console.log(`\nAll ${passed} checks passed.`);
