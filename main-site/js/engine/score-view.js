// The page behind a shared score link, /s/<7 characters>, drawn into
// <section id="view-score">. It takes the page over while open, as the replay
// viewer does (the views that were showing are hidden and come back when it
// closes). The server works the score page out when the link is made
// (GET /api/score?id=): a Destinillion link shows the flight log, any other
// game its own look back and "How it adds up", and each has a "Play this
// game" button. Today's Daily prompts and answers are held back by the
// server until the 17:00 UTC reset, so the page shows what it was given.
// Pictures follow the site's hidden picture rules (docs/hide-images-spec.md):
// the reply names them by picture token only, and anything drawn here asks
// for its picture with data-picture, which js/image-blob.js shows as blob:.

import { call } from "../api.js";
import { ensureStylesheet, escapeHtml, hydrateIcons } from "../ui.js";
import { showPictures } from "../image-blob.js";
import { getGame } from "../games/index.js";
import { unpackLog } from "./record.js";
import { evaluate } from "./rules.js";
import { parseSeed } from "./seed.js";

const UNKNOWN_GAME = "This score is for a game this version of the site doesn't have yet. Try reloading the page.";

// The views that were showing before the score page took over.
let hiddenSections = [];
// What the page's play module drew and needs to stop ({ destroy }), or null.
let boundParts = null;
// Counts opens, so a slow answer for a link that was left is dropped.
let openCount = 0;

// The <section id="view-score"> the page is drawn into. It is created on
// first use and added to the main area (or the page body).
function section() {
  let scoreElement = document.getElementById("view-score");
  if (!scoreElement) {
    scoreElement = document.createElement("section");
    scoreElement.id = "view-score";
    scoreElement.className = "score-view";
    scoreElement.hidden = true;
    let parent = document.getElementById("main");
    if (parent === null || parent === undefined) {
      parent = document.body;
    }
    parent.append(scoreElement);
  }
  return scoreElement;
}

// Shows the score section and hides the views that were showing,
// remembering them so closeScoreView can bring them back.
function takeOver(scoreElement) {
  if (!hiddenSections.length) {
    hiddenSections = [...document.querySelectorAll("#main > section")].filter((candidate) => {
      return candidate !== scoreElement && !candidate.hidden;
    });
    for (const hiddenSection of hiddenSections) {
      hiddenSection.hidden = true;
    }
  }
  scoreElement.hidden = false;
}

// Stops the timers and listeners of what the page drew.
function teardown() {
  if (boundParts !== null) {
    boundParts.destroy();
  }
  boundParts = null;
}

// Whether the score page is showing.
export function isScoreViewOpen() {
  const scoreElement = document.getElementById("view-score");
  return scoreElement !== null && !scoreElement.hidden;
}

// Closes the page and puts the views that were showing back.
export function closeScoreView() {
  openCount += 1;
  const scoreElement = section();
  teardown();
  scoreElement.hidden = true;
  scoreElement.innerHTML = "";
  const sectionsToRestore = hiddenSections;
  hiddenSections = [];
  for (const restoredSection of sectionsToRestore) {
    restoredSection.hidden = false;
  }
}

// Shows a problem in place of the score, with a way on to the games.
function showProblem(scoreElement, text) {
  teardown();
  takeOver(scoreElement);
  scoreElement.innerHTML = `<div class="play stack score-page">
    <header class="page-head"><div><p class="section-label">Shared score</p><h1 class="page-title">Score</h1></div></header>
    <section class="panel"><div class="panel-body">
    <p class="replay-problem" role="alert">${escapeHtml(text)}</p>
    <div class="row"><a class="btn btn-primary" href="/games"><span data-icon="play"></span>See the games</a></div></div></section></div>`;
  hydrateIcons(scoreElement);
}

// The words for a failed load of the page (see openScoreLink).
function problemText(error) {
  if (error.code === "offline") {
    return "You need a connection to open this score.";
  }
  if (error.status === 404) {
    return "We couldn't find that score. The link might be cut off.";
  }
  return "That score didn't load. Give it another go in a moment.";
}

// What a game's own look back needs from a finished run, rebuilt from the
// seed, context and packed log the page carries: the run object the play
// module's summaryHtml reads. Its session stands in for the finished one: the
// final state, the log and the path of states it went through (Oracles reads
// each shot's time from them), and elapsed(), a clock stopped at the last
// move, which is when the game ended. Throws when the game can't be replayed
// (a much older game).
async function rebuiltRun(definition, page) {
  const seed = parseSeed(page.seed);
  const log = await unpackLog(page.packed);
  if (seed === null || log === null) {
    throw new Error("bad_score");
  }
  const { traceResult } = evaluate(definition, seed, page.context, log);
  const finalState = traceResult.path[traceResult.path.length - 1].state;
  return {
    definition: definition,
    seed: seed,
    context: page.context,
    session: {
      state: finalState,
      turnCount: definition.turnCount(finalState),
      log: log,
      path: traceResult.path,
      // The time of the last move: the game was over from then on.
      elapsed() {
        return traceResult.endTime;
      },
    },
    ticket: null,
    custom: true,
    party: false,
  };
}

// The score panel: the heading with the Ranked badge, the total, the line
// about a game our server never saw, and the Play this game button.
function scorePanelHtml(definition, page, hostModule) {
  let heading = "Score";
  if (definition.scoreLabel === "Distance") {
    heading = "Journey";
  }
  let badgeHtml = `<span class="badge">Not ranked</span>`;
  if (page.ranked) {
    badgeHtml = `<span class="badge ok">Ranked</span>`;
  }
  let uncheckedHtml = "";
  if (!page.checked && page.kind !== "flight") {
    uncheckedHtml = `<p class="muted dn-unchecked-note">This one was played offline or in a party, so our server didn't check it.</p>`;
  }
  return `
      <section class="panel play-score">
        <h2 class="panel-head play-score-heading" tabindex="-1">${heading} ${badgeHtml}</h2>
        <div class="panel-body">
          <p class="play-total">${hostModule.scoreTotalHtml(definition, page.score, { isShared: true })}</p>
          ${uncheckedHtml}
          <div class="row play-actions">
            <a class="btn btn-primary" href="/games/${encodeURIComponent(page.game)}"><span data-icon="play"></span>Play this game</a>
          </div>
        </div>
      </section>`;
}

// Draws a score page. Returns nothing; sets boundParts for the flight log's
// countdown. reload() fetches the page again (when the reset has passed);
// isCurrent() says whether this page is still the one that was asked for.
async function drawPage(scoreElement, page, reload, isCurrent) {
  if (page.kind === "trip") {
    await drawTrip(scoreElement, page.trip, isCurrent);
    return;
  }
  const definition = getGame(page.game);
  if (!definition) {
    showProblem(scoreElement, UNKNOWN_GAME);
    return;
  }
  const hostModule = await import("../play/host.js");
  const playModule = await hostModule.loadPlayModule(page.game);
  let summaryPartHtml = "";
  let workingPartHtml = "";
  let flightModule = null;
  if (page.kind === "flight") {
    if (playModule !== null && typeof playModule.sharedSummaryHtml === "function") {
      summaryPartHtml = playModule.sharedSummaryHtml(page);
      flightModule = playModule;
    }
  } else {
    workingPartHtml = hostModule.workingHtml(definition, page.breakdown, { isShared: true });
    let problemHtml = "";
    if (playModule !== null && typeof playModule.summaryHtml === "function") {
      try {
        const run = await rebuiltRun(definition, page);
        summaryPartHtml = playModule.summaryHtml(run, { isShared: true });
      } catch {
        problemHtml = `<p class="muted dn-unchecked-note">We couldn't show every question for this one, but the score is the one our server worked out.</p>`;
      }
    }
    summaryPartHtml = `${problemHtml}${summaryPartHtml}`;
  }
  if (!isCurrent()) {
    return;
  }
  teardown();
  takeOver(scoreElement);
  scoreElement.innerHTML = `
    <div class="play stack score-page">
      <header class="page-head"><div><p class="section-label">Shared score</p><h1 class="page-title">${escapeHtml(definition.title)}</h1></div></header>
      ${scorePanelHtml(definition, page, hostModule)}
      ${summaryPartHtml}
      ${workingPartHtml}
    </div>`;
  hydrateIcons(scoreElement);
  showPictures(scoreElement);
  if (flightModule !== null) {
    boundParts = flightModule.bindSharedSummary(scoreElement, page, { onReveal: reload });
  }
  scoreElement.querySelector(".play-score-heading").focus({ preventScroll: true });
}

// Draws a shared fishing trip, the same page its long link opens.
async function drawTrip(scoreElement, code, isCurrent) {
  const [{ readTrip }, { sharedTripHtml }] = await Promise.all([import("../fishing/trip.js"), import("../fishing/trip-view.js"), ensureStylesheet("/css/fishing.css")]);
  if (!isCurrent()) {
    return;
  }
  teardown();
  takeOver(scoreElement);
  scoreElement.innerHTML = `<div class="fishing">${sharedTripHtml(readTrip(code))}</div>`;
  hydrateIcons(scoreElement);
  scoreElement.querySelector(".page-title").focus({ preventScroll: true });
}

// Opens the score page for a link id: a loading card, then the page the
// server worked out when the link was made. A problem is shown in place of
// the page. Returns whether a page was shown.
export async function openScoreLink(id) {
  openCount += 1;
  const thisOpen = openCount;
  const scoreElement = section();
  teardown();
  takeOver(scoreElement);
  scoreElement.innerHTML = `<div class="play stack score-page"><div class="card glass"><p class="muted" role="status"><span class="spinner"></span> Loading the score</p></div></div>`;
  let page = null;
  try {
    page = await call("GET", `/api/score?id=${encodeURIComponent(id)}`);
  } catch (error) {
    if (thisOpen === openCount) {
      showProblem(scoreElement, problemText(error));
    }
    return false;
  }
  if (thisOpen !== openCount) {
    return false;
  }
  try {
    await drawPage(
      scoreElement,
      page,
      () => {
        return openScoreLink(id);
      },
      () => {
        return thisOpen === openCount;
      },
    );
  } catch (error) {
    console.warn("score page failed:", error);
    if (thisOpen === openCount) {
      showProblem(scoreElement, "That score didn't load. Give it another go in a moment.");
    }
    return false;
  }
  return true;
}

// Shows the broken-link message for an address like /s/abc.
export function showBrokenScoreLink() {
  openCount += 1;
  showProblem(section(), "That score link looks broken or cut off.");
}
