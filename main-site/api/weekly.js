// The weekly reset schedule, read live from a public Google Sheet.
//
//   GET /api/weekly
//     -> { credit: { text, url },
//          notes: { alwaysFeatured, masterNote, ironBanner: { groupA, groupB } | null },
//          current: Week, upcoming: [Week, ...every later week in the sheet, up to 104] }
//   Week = { startsOn: "YYYY-MM-DD", resetAt: ISO time, weekNumber,
//            grandmaster: { strike, shinyWeapon, focusWeapon },
//            pvp: { name, detail } | null,
//            raids: [{ name, hasMaster }], dungeons: [{ name, hasMaster }],
//            pantheon: { reprise, encore } }
//
// The sheet is somebody else's work: it is fetched with a short timeout,
// parsed by api/_lib/weekly-sheet.js and only the fields above are sent on.
// The raw sheet never leaves the server. The edge keeps a reply for a minute
// (so the whole site asks the sheet about once a minute) and may serve a
// slightly older one while it fetches a new one. When anything goes wrong
// the reply is 503 { error } and is not cached, so the pages hide the card.

import { parseWeeklySheet, WEEKLY_CSV_URL } from "./_lib/weekly-sheet.js";

// How long to wait for Google before giving up, in milliseconds.
const FETCH_TIMEOUT = 5000;

// The largest sheet export accepted, in characters.
const LARGEST_SHEET = 2000000;

// Fresh for a minute at the edge, then up to two more minutes of the old
// answer while a new one is fetched.
const CACHE_HEADER = "public, s-maxage=60, stale-while-revalidate=120";
const FAILURE_CACHE_HEADER = "public, s-maxage=15";

// Downloads the sheet as CSV text. Throws when Google does not answer in
// time, answers with an error, or sends something too large.
async function fetchSheetText() {
  const abortController = new AbortController();
  const timer = setTimeout(() => {
    abortController.abort();
  }, FETCH_TIMEOUT);
  try {
    const response = await fetch(WEEKLY_CSV_URL, { signal: abortController.signal, redirect: "follow" });
    if (!response.ok) {
      throw new Error(`sheet answered ${response.status}`);
    }
    const text = await response.text();
    if (text.length > LARGEST_SHEET) {
      throw new Error("sheet too large");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

// The handler Vercel runs. Only GET is answered.
export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.setHeader("Cache-Control", "no-store");
    response.status(405).json({ error: "method_not_allowed" });
    return;
  }
  try {
    const sheetText = await fetchSheetText();
    const schedule = parseWeeklySheet(sheetText, new Date());
    response.setHeader("Cache-Control", CACHE_HEADER);
    response.status(200).json(schedule);
  } catch (error) {
    console.error("weekly reset unavailable:", error.message);
    // A failure is kept for 15 seconds, so a Google outage or a sheet that has
    // run out of weeks costs one request every 15 seconds, not one per visit.
    response.setHeader("Cache-Control", FAILURE_CACHE_HEADER);
    response.status(503).json({ error: "unavailable" });
  }
}
