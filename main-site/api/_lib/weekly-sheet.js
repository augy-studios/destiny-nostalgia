// Reads the "weekly reset" schedule out of the public Google Sheet that
// Court made for Llama (see README, "Weekly reset"). The sheet is somebody
// else's work and is treated as untrusted text: this file only ever reads
// names out of it, never follows anything written in it, and hands on short
// plain strings (the pages escape them again when they draw them).
//
// The sheet is found by header words, not by column numbers, so a column that
// moves does not break it. When the sheet does not look like the schedule any
// more, parseWeeklySheet throws a WeeklySheetError and the endpoint answers
// 503, so the pages hide the card instead of showing something wrong.
//
// Exports: parseCsv (text -> rows of cells) and parseWeeklySheet.

// The reset hour (UTC) is shared with the daily games.
import { RESET_HOUR_UTC } from "./daily.js";

// The credit that every place showing the schedule must carry.
export const WEEKLY_CREDIT = {
  text: "Schedule from Llama's Sheets, made by Court",
  url: "https://docs.google.com/spreadsheets/d/1_rsLAIFeGL3idS6b12zpBcLWu-9Er0slMjraNT8k4xI/edit?gid=1728967379#gid=1728967379",
};

// The address of the sheet's CSV export (the tab with the schedule).
export const WEEKLY_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1_rsLAIFeGL3idS6b12zpBcLWu-9Er0slMjraNT8k4xI/gviz/tq?tqx=out:csv&gid=1728967379";

// The most weeks after the current one that are sent: every week the sheet
// has (it runs about a year ahead), with a cap so a runaway sheet cannot make
// the reply huge.
const UPCOMING_WEEKS = 104;

// A week lasts this long (the reset is every Tuesday 17:00 UTC).
const WEEK_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

// No text from the sheet is kept longer than this.
const LONGEST_TEXT = 120;

// The most weapons kept for one Iron Banner group.
const LONGEST_WEAPON_LIST = 20;

// The star that marks a Master difficulty.
const MASTER_STAR = "★";

// The error for a sheet that no longer looks like the schedule.
export class WeeklySheetError extends Error {
  constructor(message) {
    super(message);
    this.name = "WeeklySheetError";
  }
}

// Splits CSV text into rows of cells. Handles quoted cells that hold commas,
// line breaks and doubled quotes ("" is one quote). Blank trailing lines are
// dropped. Returns an array of arrays of strings.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let isInsideQuotes = false;
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (isInsideQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell = cell + '"';
          index = index + 1;
        } else {
          isInsideQuotes = false;
        }
      } else {
        cell = cell + character;
      }
    } else if (character === '"') {
      isInsideQuotes = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") {
        index = index + 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell = cell + character;
    }
    index = index + 1;
  }
  if (isInsideQuotes) {
    throw new WeeklySheetError("unterminated quote");
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// One line of sheet text made safe to pass on: control characters removed,
// whitespace squeezed and the length capped.
function cleanText(value) {
  let text = "";
  if (value !== null && value !== undefined) {
    text = String(value);
  }
  text = text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, " ");
  text = text.replace(/\s+/g, " ").trim();
  return text.slice(0, LONGEST_TEXT);
}

// One schedule cell's value, as cleanText makes it, without the sheet's
// footnote marks ("Pit of Heresy ^^" -> "Pit of Heresy") and with
// placeholders such as "-" or "n/a" read as empty.
function cleanValue(value) {
  const text = cleanText(value).replace(/\s*[\^†‡]+$/, "").trim();
  if (/^(?:[-–—]+|n\/?a|tbc|tbd|tba)$/i.test(text)) {
    return "";
  }
  return text;
}

// The non-empty trimmed lines of one cell.
function cellLines(value) {
  let text = "";
  if (value !== null && value !== undefined) {
    text = String(value);
  }
  return text
    .split(/\r?\n/)
    .map((line) => {
      return line.trim();
    })
    .filter((line) => {
      return line !== "";
    });
}

// The words that identify each column, matched against the lines of a header
// cell (a header cell can also carry a note on its earlier lines). Each
// pattern is tested against one whole line, in lower case.
const COLUMN_PATTERNS = [
  ["weekNumber", /^week$/],
  ["strike", /^featured grandmaster alert strike$/],
  ["shinyWeapon", /^"?shiny"? gm weapon$/],
  ["focusWeapon", /^bonus focus gm weapon$/],
  ["pvp", /^pvp event$/],
  ["raidOne", /^raid 1$/],
  ["raidTwo", /^raid 2$/],
  ["dungeonOne", /^dungeon 1$/],
  ["dungeonTwo", /^dungeon 2$/],
  ["reprise", /^reprise$/],
  ["encore", /^encore$/],
];

// The columns that must be found for the sheet to count as the schedule: the
// content a visitor reads. (The date column is found from the data below.)
const REQUIRED_COLUMNS = ["raidOne", "raidTwo", "dungeonOne", "dungeonTwo"];

// How many columns one header label covers: its own and the one after it
// (the sheet's labels sit over a pair of columns, and the data of some of
// them is in the second). A label never covers the column of another label.
const LABEL_WIDTH = 2;

// Finds which columns hold what, from the header row. Returns an object of
// column name -> { start, end }: the columns the label covers, where end is
// the first column after them.
function findColumns(headerRow) {
  const starts = {};
  for (let index = 0; index < headerRow.length; index = index + 1) {
    const lines = cellLines(headerRow[index]);
    for (const [name, pattern] of COLUMN_PATTERNS) {
      if (Object.hasOwn(starts, name)) {
        continue;
      }
      const isMatch = lines.some((line) => {
        return pattern.test(line.toLowerCase());
      });
      if (isMatch) {
        starts[name] = index;
      }
    }
  }
  const startValues = Object.values(starts);
  const columns = {};
  for (const [name, start] of Object.entries(starts)) {
    let end = start + LABEL_WIDTH;
    for (const otherStart of startValues) {
      if (otherStart > start && otherStart < end) {
        end = otherStart;
      }
    }
    columns[name] = { start, end };
  }
  return columns;
}

// A start date written dd/mm/yyyy as { year, month, day }, or null when the
// text is not a real calendar date.
function parseSheetDate(text) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(text).trim());
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

// Finds the column holding the start dates: the one whose cells are dates
// most often, in the rows under the header. Returns its index, or -1.
function findDateColumn(dataRows) {
  const counts = new Map();
  for (const row of dataRows) {
    for (let index = 0; index < row.length; index = index + 1) {
      if (parseSheetDate(row[index])) {
        let previousCount = counts.get(index);
        if (previousCount === undefined) {
          previousCount = 0;
        }
        counts.set(index, previousCount + 1);
      }
    }
  }
  let bestIndex = -1;
  let bestCount = 0;
  for (const [index, count] of counts) {
    if (count > bestCount) {
      bestIndex = index;
      bestCount = count;
    }
  }
  return bestIndex;
}

// Reads a cell of a data row by the column name: the first cell that is not
// empty among the columns the label covers. "" when there is no such column,
// the row is short or the cells are empty.
function readCell(row, columns, name) {
  if (!Object.hasOwn(columns, name)) {
    return "";
  }
  const { start, end } = columns[name];
  for (let index = start; index < end; index = index + 1) {
    const value = row[index];
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      return value;
    }
  }
  return "";
}

// A raid or dungeon cell, "Vow of the Disciple ★", as { name, hasMaster }.
// Returns null for an empty cell.
function parseActivity(value) {
  const hasMaster = String(value).includes(MASTER_STAR);
  const name = cleanValue(String(value).split(MASTER_STAR).join(" "));
  if (!name) {
    return null;
  }
  return { name, hasMaster };
}

// Turns a list of activity cells into the non-empty { name, hasMaster } ones.
function parseActivities(values) {
  const activities = [];
  for (const value of values) {
    const activity = parseActivity(value);
    if (activity) {
      activities.push(activity);
    }
  }
  return activities;
}

// The PvP cell, which can run over two lines ("Iron Banner" then "Group A"),
// as { name, detail }. The first line is the name, the others are the detail.
// Returns null for an empty cell.
function parsePvp(value) {
  const lines = cellLines(value);
  if (lines.length === 0) {
    return null;
  }
  const name = cleanValue(lines[0]);
  if (!name) {
    return null;
  }
  return { name, detail: cleanValue(lines.slice(1).join(" ")) };
}

// The Friday-to-Tuesday style notes in the header row. Returns
// { alwaysFeatured, masterNote, ironBanner } where ironBanner is
// { groupA: [names], groupB: [names] } only when both groups read cleanly,
// else null.
function parseNotes(headerRow) {
  let alwaysFeatured = "";
  let masterNote = "";
  const groups = {};
  for (const cell of headerRow) {
    for (const line of cellLines(cell)) {
      const lowerLine = line.toLowerCase();
      if (!alwaysFeatured && lowerLine.includes("always featured")) {
        alwaysFeatured = line;
      }
      if (!masterNote && line.includes(MASTER_STAR) && lowerLine.includes("master")) {
        masterNote = line;
      }
      const groupMatch = /^group ([ab]):\s*(.+)$/i.exec(line);
      if (groupMatch) {
        const weapons = groupMatch[2]
          .split(",")
          .map((weapon) => {
            return cleanText(weapon);
          })
          .filter((weapon) => {
            return weapon !== "";
          })
          .slice(0, LONGEST_WEAPON_LIST);
        groups[groupMatch[1].toLowerCase()] = weapons;
      }
    }
  }
  let ironBanner = null;
  if (groups.a && groups.b && groups.a.length > 0 && groups.b.length > 0) {
    ironBanner = { groupA: groups.a, groupB: groups.b };
  }
  return {
    alwaysFeatured: cleanText(alwaysFeatured),
    masterNote: cleanText(masterNote),
    ironBanner,
  };
}

// Builds one week from a data row, or null when the row has no usable date
// (or its date is not a Tuesday, so it cannot be a reset day).
function buildWeek(row, columns, dateColumn) {
  const date = parseSheetDate(row[dateColumn]);
  if (!date) {
    return null;
  }
  const resetTime = Date.UTC(date.year, date.month - 1, date.day, RESET_HOUR_UTC);
  if (new Date(resetTime).getUTCDay() !== 2) {
    return null;
  }
  const monthText = String(date.month).padStart(2, "0");
  const dayText = String(date.day).padStart(2, "0");
  let weekNumber = null;
  const weekText = String(readCell(row, columns, "weekNumber")).trim();
  if (/^\d{1,4}$/.test(weekText)) {
    weekNumber = Number(weekText);
  }
  return {
    resetTime,
    week: {
      startsOn: `${date.year}-${monthText}-${dayText}`,
      resetAt: new Date(resetTime).toISOString(),
      weekNumber,
      grandmaster: {
        strike: cleanValue(readCell(row, columns, "strike")),
        shinyWeapon: cleanValue(readCell(row, columns, "shinyWeapon")),
        focusWeapon: cleanValue(readCell(row, columns, "focusWeapon")),
      },
      pvp: parsePvp(readCell(row, columns, "pvp")),
      raids: parseActivities([readCell(row, columns, "raidOne"), readCell(row, columns, "raidTwo")]),
      dungeons: parseActivities([readCell(row, columns, "dungeonOne"), readCell(row, columns, "dungeonTwo")]),
      pantheon: {
        reprise: cleanValue(readCell(row, columns, "reprise")),
        encore: cleanValue(readCell(row, columns, "encore")),
      },
    },
  };
}

// Reads the whole schedule from the sheet's CSV text. `now` is a Date.
// Returns { credit, notes, current, upcoming }. The current week is the
// latest one whose reset (Tuesday 17:00 UTC) has passed, found from the
// dates and not from the row order, so archived weeks below the table or
// rows out of order do not matter. Throws a WeeklySheetError when the sheet
// does not look like the schedule, or does not cover this week.
export function parseWeeklySheet(csvText, now) {
  if (typeof csvText !== "string" || csvText.length === 0) {
    throw new WeeklySheetError("empty sheet");
  }
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    throw new WeeklySheetError("no rows");
  }
  const headerRow = rows[0];
  const dataRows = rows.slice(1);
  const columns = findColumns(headerRow);
  for (const name of REQUIRED_COLUMNS) {
    if (!Object.hasOwn(columns, name)) {
      throw new WeeklySheetError(`no ${name} column`);
    }
  }
  const dateColumn = findDateColumn(dataRows);
  if (dateColumn < 0) {
    throw new WeeklySheetError("no date column");
  }

  // Weeks by start date; when a date appears twice (an archive copy) the
  // first row wins.
  const weeksByDate = new Map();
  for (const row of dataRows) {
    const built = buildWeek(row, columns, dateColumn);
    if (built && !weeksByDate.has(built.week.startsOn)) {
      weeksByDate.set(built.week.startsOn, built);
    }
  }
  if (weeksByDate.size === 0) {
    throw new WeeklySheetError("no weeks");
  }
  const weeks = [...weeksByDate.values()].sort((first, second) => {
    return first.resetTime - second.resetTime;
  });

  // The current week: the latest reset that has already happened.
  const nowTime = now.getTime();
  let currentIndex = -1;
  for (let index = 0; index < weeks.length; index = index + 1) {
    if (weeks[index].resetTime <= nowTime) {
      currentIndex = index;
    }
  }
  if (currentIndex < 0) {
    throw new WeeklySheetError("no week has started yet");
  }
  const current = weeks[currentIndex];
  if (nowTime >= current.resetTime + WEEK_MILLISECONDS) {
    throw new WeeklySheetError("the sheet has no row for this week");
  }
  const upcoming = weeks.slice(currentIndex + 1, currentIndex + 1 + UPCOMING_WEEKS).map((item) => {
    return item.week;
  });
  const notes = parseNotes(headerRow);

  return {
    credit: { text: WEEKLY_CREDIT.text, url: WEEKLY_CREDIT.url },
    notes: {
      alwaysFeatured: notes.alwaysFeatured,
      masterNote: notes.masterNote,
      ironBanner: notes.ironBanner,
    },
    current: current.week,
    upcoming,
  };
}
