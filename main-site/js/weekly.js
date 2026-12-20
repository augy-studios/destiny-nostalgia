// The weekly reset schedule: what the home card and the info base's "Weekly
// reset" page both show. The data comes from /api/weekly, which reads a public
// Google Sheet made by Court for Llama. Every place that shows it carries the
// credit and its link. Everything in the reply is text from that sheet, so it
// is escaped each time it is drawn.
//
// The first good reply is saved in the browser (localStorage), so both work
// offline. Which week is "this week" is worked out here from the weeks'
// reset times, not taken from the server, so a saved copy (or a reply the
// edge kept from just before a reset) still moves on at each Tuesday reset.
//
// Exports: loadWeekly, creditHtml, renderHomeWeek, mountWeeklyPage.

import { call } from "./api.js";
import { escapeHtml, hydrateIcons } from "./ui.js";

// How long a reply is reused before asking again, in milliseconds. The server
// keeps its own copy for about a minute too.
const REUSE_MILLISECONDS = 60000;

// The path of the full page.
export const WEEKLY_PATH = "/infobase/weekly-reset";

// The credit links only go to the sheet's own address.
const CREDIT_URL_PATTERN = /^https:\/\/docs\.google\.com\/spreadsheets\//;

// Where the latest good reply is saved for offline use.
const SAVED_SCHEDULE_KEY = "destinycorridors.weeklySchedule";

// One week, in milliseconds.
const WEEK_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

// The latest good reply: { data, checkedAt } (checkedAt is a time in ms).
let latest = null;

// The schedule the full page is drawing: the latest reply, or the saved copy
// when the server could not be reached.
let shownSchedule = null;

// Which week the full page shows, counted from this week (0 is this week,
// 1 next week, ...). Kept while the person moves between pages.
let shownWeekOffset = 0;

// The request that is running now, shared by everyone who asks meanwhile.
let pending = null;

// Fetches the schedule, or returns the one fetched less than a minute ago.
// `force` asks again whatever its age. Resolves to { data, checkedAt,
// isSaved }. When the server cannot be reached (or fails), the copy saved on
// an earlier visit is used instead, with isSaved true and `error` set. Throws
// when there is neither, or the saved copy has run out of weeks.
export async function loadWeekly({ force = false } = {}) {
  if (!force && latest && Date.now() - latest.checkedAt < REUSE_MILLISECONDS) {
    return latest;
  }
  if (pending) {
    return pending;
  }
  pending = fetchWeekly();
  return pending;
}

// Does the request for loadWeekly: asks the server, checks the reply has the
// parts the pages use, and keeps it as the latest good one. Clears `pending`
// whether it worked or not.
async function fetchWeekly() {
  try {
    const data = await call("GET", "/api/weekly", undefined, { timeout: 10000 });
    let isShapeRight = false;
    if (data !== null && data !== undefined) {
      if (data.current && data.credit && Array.isArray(data.upcoming) && data.notes) {
        isShapeRight = true;
      }
    }
    if (!isShapeRight) {
      throw new Error("bad schedule");
    }
    latest = { data, checkedAt: Date.now(), isSaved: false };
    saveSchedule(latest);
    return latest;
  } catch (error) {
    const saved = readSavedSchedule();
    if (saved !== null) {
      if (scheduleWeeks(saved.data, Date.now()) !== null) {
        return { data: saved.data, checkedAt: saved.checkedAt, isSaved: true, error };
      }
      // Marked so the page can say the saved copy is too old, rather than
      // that nothing was ever saved.
      if (error !== null && typeof error === "object") {
        error.savedHasRunOut = true;
      }
    }
    throw error;
  } finally {
    pending = null;
  }
}

// Saves a good reply for offline use. A full or blocked storage is ignored:
// the schedule then only works online.
function saveSchedule(schedule) {
  try {
    localStorage.setItem(SAVED_SCHEDULE_KEY, JSON.stringify({ data: schedule.data, checkedAt: schedule.checkedAt }));
  } catch {
    // Nothing to do: saving is a nice-to-have.
  }
}

// The saved reply, { data, checkedAt }, or null when there is none or it is
// not the expected shape.
function readSavedSchedule() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_SCHEDULE_KEY));
    if (saved === null || typeof saved !== "object" || typeof saved.checkedAt !== "number") {
      return null;
    }
    const data = saved.data;
    if (data === null || typeof data !== "object" || !data.current || !data.credit || !Array.isArray(data.upcoming) || !data.notes) {
      return null;
    }
    return { data, checkedAt: saved.checkedAt };
  } catch {
    return null;
  }
}

// The reply's weeks in order, from this week on, as of `now` (a time in ms):
// { weeks, nextResetTime }, where weeks[0] is the week whose reset has most
// recently passed and nextResetTime (ms) is when it ends. Returns null when
// no listed week has started yet or the last one has already ended.
function scheduleWeeks(data, now) {
  const allWeeks = [data.current, ...data.upcoming]
    .filter((week) => {
      return week && typeof week.resetAt === "string" && Number.isFinite(Date.parse(week.resetAt));
    })
    .sort((firstWeek, secondWeek) => {
      return Date.parse(firstWeek.resetAt) - Date.parse(secondWeek.resetAt);
    });
  let currentIndex = -1;
  allWeeks.forEach((week, weekIndex) => {
    if (Date.parse(week.resetAt) <= now) {
      currentIndex = weekIndex;
    }
  });
  if (currentIndex === -1) {
    return null;
  }
  const weeks = allWeeks.slice(currentIndex);
  let nextResetTime = Date.parse(weeks[0].resetAt) + WEEK_MILLISECONDS;
  if (weeks.length > 1) {
    nextResetTime = Date.parse(weeks[1].resetAt);
  }
  if (nextResetTime <= now) {
    return null;
  }
  return { weeks, nextResetTime };
}

// The note shown when the schedule comes from the saved copy: why, and when
// it was saved.
function savedNoteText(schedule) {
  const savedDay = new Date(schedule.checkedAt).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  if (schedule.error && schedule.error.code === "offline") {
    return `You're offline. This is the schedule saved on ${savedDay}.`;
  }
  return `The schedule couldn't be checked just now. This is the copy saved on ${savedDay}.`;
}

// The date of a reset in the visitor's own time, such as "Wed 23 Dec".
function resetDayText(time) {
  return time.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

// The time of day of a reset in the visitor's own time, such as "1:00 am".
function resetClockText(time) {
  return time.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// A week's start as the schedule's own calendar date (always a Tuesday, in
// UTC), such as "Tue 22 Dec". `startsOn` is "YYYY-MM-DD".
function weekStartText(startsOn) {
  const time = new Date(`${startsOn}T12:00:00Z`);
  return time.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

// The credit line: the sheet's credit text as a link to the sheet.
export function creditHtml(credit) {
  const text = escapeHtml(credit.text);
  if (typeof credit.url === "string" && CREDIT_URL_PATTERN.test(credit.url)) {
    return `<a href="${escapeHtml(credit.url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  }
  return text;
}

// A raid or dungeon name with its star. The star is a picture to the eye, and
// the words "Master available" are what a screen reader hears.
function activityHtml(activity) {
  const name = escapeHtml(activity.name);
  if (activity.hasMaster) {
    return `<span class="week-activity">${name}<span class="week-star" aria-hidden="true"> ★</span><span class="visually-hidden"> (Master difficulty available)</span></span>`;
  }
  return `<span class="week-activity">${name}</span>`;
}

// A list of activities, or a dash when there are none.
function activitiesHtml(activities) {
  if (activities.length === 0) {
    return `<span class="muted">Not listed</span>`;
  }
  return activities
    .map((activity) => {
      return activityHtml(activity);
    })
    .join(`<span class="week-sep">, </span>`);
}

// The Grandmaster line: the strike, then its shiny weapon and its bonus
// focus weapon, each when the sheet lists one.
function grandmasterHtml(grandmaster) {
  if (!grandmaster.strike) {
    return `<span class="muted">Not listed</span>`;
  }
  let html = escapeHtml(grandmaster.strike);
  if (grandmaster.shinyWeapon) {
    html = `${html}<span class="muted"> · shiny ${escapeHtml(grandmaster.shinyWeapon)}</span>`;
  }
  if (grandmaster.focusWeapon) {
    html = `${html}<span class="muted"> · focus ${escapeHtml(grandmaster.focusWeapon)}</span>`;
  }
  return html;
}

// The PvP line, such as "Iron Banner (Group A)".
function pvpHtml(pvp) {
  if (!pvp || !pvp.name) {
    return `<span class="muted">Not listed</span>`;
  }
  let html = escapeHtml(pvp.name);
  if (pvp.detail) {
    html = `${html} <span class="muted">(${escapeHtml(pvp.detail)})</span>`;
  }
  return html;
}

// The Pantheon line: the Reprise and Encore encounters.
function pantheonHtml(pantheon) {
  const parts = [];
  if (pantheon.reprise) {
    parts.push(`${escapeHtml(pantheon.reprise)} <span class="muted">(Reprise)</span>`);
  }
  if (pantheon.encore) {
    parts.push(`${escapeHtml(pantheon.encore)} <span class="muted">(Encore)</span>`);
  }
  if (parts.length === 0) {
    return `<span class="muted">Not listed</span>`;
  }
  return parts.join(`<span class="week-sep">, </span>`);
}

// The facts of one week as a description list: raids, dungeons, Grandmaster,
// PvP and Pantheon. `week` is one week of the reply.
function weekFactsHtml(week) {
  return `
    <dl class="week-facts">
      <div><dt>Raids</dt><dd>${activitiesHtml(week.raids)}</dd></div>
      <div><dt>Dungeons</dt><dd>${activitiesHtml(week.dungeons)}</dd></div>
      <div><dt>Grandmaster</dt><dd>${grandmasterHtml(week.grandmaster)}</dd></div>
      <div><dt>PvP</dt><dd>${pvpHtml(week.pvp)}</dd></div>
      <div><dt>Pantheon</dt><dd>${pantheonHtml(week.pantheon)}</dd></div>
    </dl>`;
}

// The title line of a week: "Week 28" when the sheet numbers it.
function weekTitleText(week) {
  if (week.weekNumber === null || week.weekNumber === undefined) {
    return "This week";
  }
  return `Week ${week.weekNumber}`;
}

// The loading placeholder of the home card.
export function homeWeekSkeletonHtml() {
  return `
    <span class="home-skel" style="width:45%"></span>
    <span class="home-skel"></span><span class="home-skel"></span>
    <span class="home-skel" style="width:70%"></span>`;
}

// Draws the home card into `slot`: the reset dates, this week's facts, a link
// to the full page and the credit. `schedule` is what loadWeekly gave. Throws
// when the schedule has no week for now, so the caller hides the card.
export function renderHomeWeek(slot, schedule) {
  const data = schedule.data;
  const view = scheduleWeeks(data, Date.now());
  if (view === null) {
    throw new Error("the schedule has no week for now");
  }
  const thisWeek = view.weeks[0];
  const nextReset = new Date(view.nextResetTime);
  const resetText = `${resetDayText(nextReset)}, ${resetClockText(nextReset)}`;
  let savedHtml = "";
  if (schedule.isSaved) {
    savedHtml = `<p class="week-saved">${escapeHtml(savedNoteText(schedule))}</p>`;
  }
  slot.innerHTML = `
    <p class="week-reset"><strong>${escapeHtml(weekTitleText(thisWeek))}</strong> <span class="muted">· Resets ${escapeHtml(resetText)}</span></p>
    ${savedHtml}
    ${weekFactsHtml(thisWeek)}
    <p class="week-links">
      <a class="btn btn-outline home-lore-go home-chip" href="${WEEKLY_PATH}"><span>See the full schedule</span><span data-icon="chevronRight"></span></a>
    </p>
    <p class="week-credit muted">${creditHtml(data.credit)}</p>`;
  hydrateIcons(slot);
}

// The notes under this week on the full page: what is always featured, what
// the star means and the two Iron Banner weapon groups. Each is shown only
// when the sheet had it.
function notesHtml(notes) {
  const parts = [];
  if (notes.alwaysFeatured) {
    parts.push(`<p>${escapeHtml(notes.alwaysFeatured)}.</p>`);
  }
  if (notes.masterNote) {
    parts.push(`<p>${escapeHtml(notes.masterNote)}</p>`);
  } else {
    parts.push(`<p>A ★ means Master difficulty is available.</p>`);
  }
  if (notes.ironBanner) {
    parts.push(`
      <p><strong>Iron Banner</strong> weapon bonus focus alternates between two groups each time it is active.</p>
      <ul class="week-groups">
        <li><strong>Group A:</strong> ${escapeHtml(notes.ironBanner.groupA.join(", "))}</li>
        <li><strong>Group B:</strong> ${escapeHtml(notes.ironBanner.groupB.join(", "))}</li>
      </ul>`);
  }
  return parts.join("");
}

// The label of a week in the page's week picker: "This week · Week 28" for
// the current one, "Week 29 · Tue 22 Dec" for the others.
function weekChoiceText(week, weekOffset) {
  if (weekOffset === 0) {
    return `This week · ${weekTitleText(week)}`;
  }
  return `${weekTitleText(week)} · ${weekStartText(week.startsOn)}`;
}

// The bar above the shown week: Previous, a picker of every listed week, and
// Next. `weeks` starts at this week; `weekOffset` is the one shown.
function pagerHtml(weeks, weekOffset) {
  const choicesHtml = weeks
    .map((week, choiceOffset) => {
      let selectedAttribute = "";
      if (choiceOffset === weekOffset) {
        selectedAttribute = " selected";
      }
      return `<option value="${choiceOffset}"${selectedAttribute}>${escapeHtml(weekChoiceText(week, choiceOffset))}</option>`;
    })
    .join("");
  let previousDisabled = "";
  if (weekOffset === 0) {
    previousDisabled = " disabled";
  }
  let nextDisabled = "";
  if (weekOffset === weeks.length - 1) {
    nextDisabled = " disabled";
  }
  return `
    <nav class="week-pager" aria-label="Choose a week">
      <button class="btn btn-quiet small" type="button" data-weekly-step="-1"${previousDisabled}><span data-icon="chevronLeft"></span><span>Previous week</span></button>
      <label class="visually-hidden" for="weeklyChoice">Week</label>
      <select class="field week-choice" id="weeklyChoice" data-weekly-choice>${choicesHtml}</select>
      <button class="btn btn-quiet small" type="button" data-weekly-step="1"${nextDisabled}><span>Next week</span><span data-icon="chevronRight"></span></button>
    </nav>`;
}

// The line under a week's title: when this week started and ends, or when a
// later week starts, in the visitor's own time.
function weekTimesHtml(view, weekOffset) {
  const week = view.weeks[weekOffset];
  const startTime = new Date(week.resetAt);
  const startText = `${resetDayText(startTime)}, ${resetClockText(startTime)}`;
  if (weekOffset === 0) {
    const nextReset = new Date(view.nextResetTime);
    return `Started ${escapeHtml(startText)} <span class="muted">· resets again ${escapeHtml(resetDayText(nextReset))}, ${escapeHtml(resetClockText(nextReset))}</span>`;
  }
  let weeksAwayText = `in ${weekOffset} weeks`;
  if (weekOffset === 1) {
    weeksAwayText = "next week";
  }
  return `Starts ${escapeHtml(startText)} <span class="muted">· ${weeksAwayText}</span>`;
}

// The whole page as HTML for a schedule, showing one week: the credit, when
// it was checked (or that it is the saved copy), the week picker, the week,
// and the notes. Returns null when the schedule has no week for now.
function pageHtml(schedule) {
  const view = scheduleWeeks(schedule.data, Date.now());
  if (view === null) {
    return null;
  }
  const weekOffset = Math.min(Math.max(shownWeekOffset, 0), view.weeks.length - 1);
  shownWeekOffset = weekOffset;
  const week = view.weeks[weekOffset];
  let statusHtml = "";
  if (schedule.isSaved) {
    statusHtml = `<p class="week-saved" role="status">${escapeHtml(savedNoteText(schedule))} <button class="btn btn-quiet small" type="button" data-weekly-refresh>Try again</button></p>`;
  } else {
    const checkedText = new Date(schedule.checkedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    statusHtml = `<p class="week-checked muted">Last checked ${escapeHtml(checkedText)}. <button class="btn btn-quiet small" type="button" data-weekly-refresh>Check again</button></p>`;
  }
  let panelTitle = `This week · ${weekTitleText(week)}`;
  if (weekOffset > 0) {
    panelTitle = `${weekTitleText(week)} · starts ${weekStartText(week.startsOn)}`;
  }
  return `
    <div class="week" data-weekly-page>
      <p class="week-credit">${creditHtml(schedule.data.credit)}</p>
      ${statusHtml}
      ${pagerHtml(view.weeks, weekOffset)}
      <section class="panel week-now" aria-labelledby="weekShownTitle">
        <h3 class="panel-head" id="weekShownTitle" aria-live="polite">${escapeHtml(panelTitle)}</h3>
        <div class="week-now-body">
          <p class="week-reset">${weekTimesHtml(view, weekOffset)}</p>
          ${weekFactsHtml(week)}
        </div>
      </section>
      <p class="muted week-footnote">Weeks begin on Tuesday at 17:00 UTC. Times are in your own time zone.</p>
      <section class="week-section" aria-labelledby="weekNotesTitle">
        <h3 class="section-label" id="weekNotesTitle">Good to know</h3>
        <div class="week-notes">${notesHtml(schedule.data.notes)}</div>
      </section>
    </div>`;
}

// The page while it waits for the schedule.
function loadingPageHtml() {
  return `
    <div class="week" data-weekly-page>
      <div class="empty"><span class="spinner" aria-hidden="true"></span><p>Loading this week's schedule</p></div>
    </div>`;
}

// The page when the schedule cannot be had: a clear message and a retry.
function failedPageHtml(error) {
  let messageText = "The weekly schedule isn't available right now. Try again in a little while.";
  let iconName = "alert";
  if (error && error.code === "offline") {
    if (error.savedHasRunOut) {
      messageText = "You're offline, and the schedule saved on this device has run out of weeks. It will update the next time you're online.";
    } else {
      messageText = "You're offline, and the weekly schedule hasn't been saved on this device yet. Open this page once while online and it will be kept for offline use.";
    }
    iconName = "wifiOff";
  }
  return `
    <div class="week" data-weekly-page>
      <div class="empty" role="status">
        <span data-icon="${iconName}"></span>
        <p>${escapeHtml(messageText)}</p>
        <button class="btn btn-quiet small" type="button" data-weekly-refresh>Try again</button>
      </div>
      <p class="week-credit muted">Schedule from <a href="https://docs.google.com/spreadsheets/d/1_rsLAIFeGL3idS6b12zpBcLWu-9Er0slMjraNT8k4xI/edit?gid=1728967379#gid=1728967379" target="_blank" rel="noopener noreferrer">Llama's Sheets, made by Court</a>.</p>
    </div>`;
}

// Draws one schedule into the page, or the failed page when it has no week
// for now. `focusSelector` (optional) is the control to focus afterwards,
// so the keyboard stays where it was when the shown week changes.
function drawPage(container, schedule, focusSelector) {
  const html = pageHtml(schedule);
  if (html === null) {
    container.innerHTML = failedPageHtml(new Error("the schedule has no week for now"));
  } else {
    container.innerHTML = html;
  }
  hydrateIcons(container);
  if (focusSelector) {
    const control = container.querySelector(focusSelector);
    if (control && !control.disabled) {
      control.focus();
    }
  }
}

// Draws the full page into `container` (the info base's cards area), then
// loads the schedule and draws it. If the container is drawn over by another
// category meanwhile, the late answer is dropped. `force` fetches afresh.
// The page shows one week at a time; Previous, Next and the week picker
// change it without asking the server again.
export function mountWeeklyPage(container, { force = false } = {}) {
  if (!force && latest) {
    shownSchedule = latest;
    drawPage(container, latest, null);
  } else {
    container.innerHTML = loadingPageHtml();
  }
  container.onclick = (event) => {
    if (event.target.closest("[data-weekly-refresh]")) {
      mountWeeklyPage(container, { force: true });
      return;
    }
    const stepButton = event.target.closest("[data-weekly-step]");
    if (stepButton && shownSchedule) {
      const step = Number(stepButton.dataset.weeklyStep);
      shownWeekOffset = shownWeekOffset + step;
      drawPage(container, shownSchedule, `[data-weekly-step="${step}"]`);
    }
  };
  container.onchange = (event) => {
    const choice = event.target.closest("[data-weekly-choice]");
    if (choice && shownSchedule) {
      shownWeekOffset = Number(choice.value);
      drawPage(container, shownSchedule, "[data-weekly-choice]");
    }
  };
  if (!force && latest && Date.now() - latest.checkedAt < REUSE_MILLISECONDS) {
    return;
  }
  loadWeekly({ force })
    .then((schedule) => {
      shownSchedule = schedule;
      if (container.querySelector("[data-weekly-page]")) {
        drawPage(container, schedule, null);
      }
    })
    .catch((error) => {
      if (container.querySelector("[data-weekly-page]")) {
        container.innerHTML = failedPageHtml(error);
        hydrateIcons(container);
      }
    });
}
