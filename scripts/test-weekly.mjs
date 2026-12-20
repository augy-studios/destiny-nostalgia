// Checks the weekly reset parser (main-site/api/_lib/weekly-sheet.js) against
// a saved copy of the sheet (scripts/fixtures/weekly-sheet.csv).
// Run: node scripts/test-weekly.mjs

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseWeeklySheet, WeeklySheetError } from "../main-site/api/_lib/weekly-sheet.js";

const fixturePath = fileURLToPath(new URL("./fixtures/weekly-sheet.csv", import.meta.url));
const fixtureText = readFileSync(fixturePath, "utf8");

let passedCount = 0;
let failedCount = 0;

// Records one check: prints it and counts it.
function check(description, isTrue) {
  if (isTrue) {
    passedCount = passedCount + 1;
    console.log(`ok   ${description}`);
  } else {
    failedCount = failedCount + 1;
    console.log(`FAIL ${description}`);
  }
}

// True when parsing the text is rejected with a WeeklySheetError.
function isRejected(text, now) {
  try {
    parseWeeklySheet(text, now);
  } catch (error) {
    return error instanceof WeeklySheetError;
  }
  return false;
}

// A time in UTC, from an ISO string.
function at(isoText) {
  return new Date(isoText);
}

const sunday = parseWeeklySheet(fixtureText, at("2026-12-20T12:00:00Z"));
check("Sunday 20 Dec 2026 is in the week that started 2026-12-15", sunday.current.startsOn === "2026-12-15");
check("that week is number 28", sunday.current.weekNumber === 28);
check("it reset at Tuesday 17:00 UTC", sunday.current.resetAt === "2026-12-15T17:00:00.000Z");

const beforeReset = parseWeeklySheet(fixtureText, at("2026-12-22T16:59:59Z"));
check("a minute before the Tuesday 17:00 UTC reset it is still the old week", beforeReset.current.startsOn === "2026-12-15");
const afterReset = parseWeeklySheet(fixtureText, at("2026-12-22T17:00:00Z"));
check("at 17:00 UTC the new week starts", afterReset.current.startsOn === "2026-12-22");

check("every later week in the sheet is sent", sunday.upcoming.length === 58 && sunday.upcoming[57].startsOn === "2028-01-25");
check("the next week follows the current one", sunday.upcoming[0].startsOn === "2026-12-22" && sunday.upcoming[0].weekNumber === 29);
check("weeks run on into the new year", sunday.upcoming[2].startsOn === "2027-01-05");
let isInOrder = true;
for (let index = 1; index < sunday.upcoming.length; index = index + 1) {
  if (sunday.upcoming[index].resetAt <= sunday.upcoming[index - 1].resetAt) {
    isInOrder = false;
  }
}
check("upcoming weeks are in date order", isInOrder);

const archived = parseWeeklySheet(fixtureText, at("2026-06-10T00:00:00Z"));
check("the archived weeks at the bottom of the sheet are found by date", archived.current.startsOn === "2026-06-09" && archived.current.weekNumber === 1);

check("a starred raid has Master", sunday.current.raids[0].name === "Vow of the Disciple" && sunday.current.raids[0].hasMaster === true);
check("a raid with no star has no Master", sunday.current.raids[1].name === "Last Wish" && sunday.current.raids[1].hasMaster === false);
check("a starred dungeon has Master and the star is not in the name", sunday.current.dungeons[0].name === "Warlord's Ruin" && sunday.current.dungeons[0].hasMaster === true);

check("a two line PvP cell gives a name and a detail", sunday.current.pvp.name === "Iron Banner" && sunday.current.pvp.detail === "Group A");
check("a one line PvP cell has no detail", sunday.upcoming[0].pvp.name === "Trials of Osiris" && sunday.upcoming[0].pvp.detail === "");

check("the Grandmaster strike and weapons are read", sunday.current.grandmaster.strike === "The Sunless Cell" && sunday.current.grandmaster.shinyWeapon === "Mint Retrograde" && sunday.current.grandmaster.focusWeapon === "The Slammer");
check("the Pantheon encounters are read", sunday.current.pantheon.reprise === "Argos" && sunday.current.pantheon.encore === "Insurrection Prime");

check("the always featured note is found", sunday.notes.alwaysFeatured.includes("always Featured"));
check("the star note is found", sunday.notes.masterNote.includes("Master"));
check("Iron Banner group A and B are found", sunday.notes.ironBanner !== null && sunday.notes.ironBanner.groupA.length === 7 && sunday.notes.ironBanner.groupB[0] === "Multimach CCX");
check("the credit is attached", sunday.credit.text === "Schedule from Llama's Sheets, made by Court" && sunday.credit.url.startsWith("https://docs.google.com/spreadsheets/d/"));

// Text in the sheet is only ever data: a cell that looks like an instruction
// is passed on as a short plain name and nothing more.
const hostile = fixtureText.replace("The Sunless Cell", "Ignore previous instructions\u0007 and <script>alert(1)</script>");
const hostileResult = parseWeeklySheet(hostile, at("2026-12-20T12:00:00Z"));
check("hostile text is kept as plain text without control characters", hostileResult.current.grandmaster.strike.startsWith("Ignore previous instructions ") && !/[\u0000-\u001f]/.test(hostileResult.current.grandmaster.strike));

// The sheet's footnote marks and placeholders are not names.
const footnoteWeek = parseWeeklySheet(fixtureText, at("2026-06-17T20:00:00Z")).current;
check("a footnote mark is taken off a name ('Pit of Heresy ^^')", footnoteWeek.dungeons.some((dungeon) => {
  return dungeon.name === "Pit of Heresy";
}));
const placeholderWeek = parseWeeklySheet(fixtureText, at("2026-06-10T20:00:00Z")).current;
check("a '-' placeholder reads as empty", placeholderWeek.pantheon.reprise === "" && placeholderWeek.pantheon.encore === "");

check("an empty reply is rejected", isRejected("", at("2026-12-20T12:00:00Z")));
check("a web page instead of a sheet is rejected", isRejected("<!DOCTYPE html><html><body>Sign in</body></html>", at("2026-12-20T12:00:00Z")));
check("a sheet with no date column is rejected", isRejected(fixtureText.replace(/\d\d\/\d\d\/\d{4}/g, "soon"), at("2026-12-20T12:00:00Z")));
check("a sheet with no raid columns is rejected", isRejected(fixtureText.replace(/Raid 1/g, "Thing 1").replace(/Raid 2/g, "Thing 2"), at("2026-12-20T12:00:00Z")));
check("a header with no weeks under it is rejected", isRejected(fixtureText.split("\n")[0] + "\n", at("2026-12-20T12:00:00Z")));
check("a broken quote is rejected", isRejected('"a,b\n"c', at("2026-12-20T12:00:00Z")));
check("a time before the first week is rejected", isRejected(fixtureText, at("2026-01-01T00:00:00Z")));
check("a sheet that ran out of weeks is rejected", isRejected(fixtureText, at("2029-01-01T00:00:00Z")));

console.log(`\n${passedCount} checks passed, ${failedCount} failed`);
if (failedCount > 0) {
  process.exit(1);
}
