// The Patch notes view (#view-patch-notes): what changed on the site, newest
// version first, with a small card for each. It is where somebody who wonders
// why there is a Reload button finds out: when a newer version is ready, its
// changes stand in a group of their own at the top, with the button.
//
// The words come from /patch-notes.json, which scripts/build-patch-notes.mjs
// makes from PATCHNOTES.md; versions players wouldn't notice are not in it.
// The service worker fetches that file from the network first, so this page
// can be older than the notes it shows. The newest cards show first and a
// button adds older ones. An address such as /patch-notes#v150 goes to that
// version, or to the nearest older one shown.
//
// Exports: mount(container), show().

import { onRoute, routeParts } from "./router.js";
import { ensureStylesheet } from "./ui.js";
import { acceptUpdate, checkForUpdate, isUpdateWaiting } from "./update-bar.js";

const STYLESHEET_URL = "/css/patch-notes.css";
const NOTES_URL = "/patch-notes.json";
const VIEW_PATH = "patch-notes";
// How many versions show at first, and how many each press of the button adds.
const VERSIONS_AT_A_TIME = 15;
// How long the service worker gets to say which version it is.
const VERSION_WAIT_MILLISECONDS = 3000;

// The parts of the page that change, set in mount.
let heading = null;
let runningLine = null;
let smallLine = null;
let newerGroup = null;
let listHeading = null;
let versionList = null;
let olderButton = null;
let failedNote = null;

// What patch-notes.json holds, or null until it has loaded:
//   smallVersions  the numbers of the newest versions, when those are small
//   versions       the versions to show, newest first
let notes = null;
// The number of the version this page runs, or null when that isn't known.
let runningNumber = null;
// The versions newer than the one running, and all the others. The first go
// in the group at the top, the others in the list.
let newerVersions = [];
let listedVersions = [];
// What the group and the list were last drawn from, as text, so that they are
// only drawn again when something changed.
let drawnGroup = "";
let drawnList = "";

// Makes an element with a class and, if given, some text.
function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className !== "") {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

// One line of a version's list. A change is a row of pieces, plain or bold.
function makeChange(change) {
  const item = document.createElement("li");
  for (const piece of change) {
    if (piece.isBold === true) {
      item.append(makeElement("strong", "", piece.text));
    } else {
      item.append(piece.text);
    }
  }
  return item;
}

// The card of one version: its number and what changed in it. Its id is what
// a link to it ends with (#v150). The heading level is "h2", or "h3" when the
// card stands under a heading of its own.
function makeVersionCard(version, headingLevel) {
  const card = makeElement("article", "patch-version");
  card.id = `v${version.number}`;
  // So that a link or the older versions button can put the focus here.
  card.tabIndex = -1;
  const name = makeElement(headingLevel, "patch-version-name", version.name);
  name.id = `${card.id}-name`;
  card.setAttribute("aria-labelledby", name.id);
  const list = makeElement("ul", "patch-changes");
  for (const change of version.changes) {
    list.append(makeChange(change));
  }
  card.append(name, list);
  return card;
}

// Adds cards to the list until the given number of versions show, and hides
// the button when there are no older ones left.
function showVersionsUpTo(wantedCount) {
  let headingLevel = "h2";
  if (newerVersions.length > 0) {
    headingLevel = "h3";
  }
  const newCards = listedVersions.slice(versionList.children.length, wantedCount).map((version) => {
    return makeVersionCard(version, headingLevel);
  });
  versionList.append(...newCards);
  olderButton.hidden = versionList.children.length >= listedVersions.length;
}

// Adds the next older versions and moves the focus to the first of them, so
// that a keyboard or a screen reader carries on reading from there. The page
// itself stays where it is.
function showOlderVersions() {
  const shownCount = versionList.children.length;
  showVersionsUpTo(shownCount + VERSIONS_AT_A_TIME);
  const firstNewCard = versionList.children[shownCount];
  if (firstNewCard !== undefined) {
    firstNewCard.focus({ preventScroll: true });
  }
}

// Asks the service worker running this page which version it is, and returns
// the number. The worker answers by itself, without the network. Returns null
// when there is no worker (a first visit) or it does not answer.
function findRunningVersion() {
  if (!("serviceWorker" in navigator) || navigator.serviceWorker.controller === null) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    // Reads the worker's answer, "destinycorridors-v182", and stops listening.
    const onMessage = (event) => {
      if (event.data === null || typeof event.data !== "object" || event.data.type !== "version") {
        return;
      }
      navigator.serviceWorker.removeEventListener("message", onMessage);
      const match = /-v(\d+)$/.exec(String(event.data.version));
      if (match === null) {
        resolve(null);
      } else {
        resolve(Number(match[1]));
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.controller.postMessage({ type: "version" });
    window.setTimeout(() => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      resolve(null);
    }, VERSION_WAIT_MILLISECONDS);
  });
}

// Fetches the notes. Returns null when they can't be had. "no-cache" makes
// the browser ask the server whether its own copy is still the newest.
async function loadNotes() {
  try {
    const response = await fetch(NOTES_URL, { cache: "no-cache" });
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch {
    return null;
  }
}

// The one line about versions with nothing big in them, from their numbers,
// newest first: "v183 and v184 only have small fixes." Empty for none.
function describeSmallVersions(numbers) {
  if (numbers.length === 0) {
    return "";
  }
  const newestName = `v${numbers[0]}`;
  const oldestName = `v${numbers[numbers.length - 1]}`;
  if (numbers.length === 1) {
    return `${newestName} only has small fixes.`;
  }
  if (numbers.length === 2) {
    return `${oldestName} and ${newestName} only have small fixes.`;
  }
  return `${oldestName} to ${newestName} only have small fixes.`;
}

// Draws the group at the top: the versions newer than the one running, with a
// Reload button once one of them is downloaded and waiting. newerSmall holds
// the numbers of the small ones among them.
function drawNewerGroup(newerSmall) {
  const isWaiting = isUpdateWaiting();
  const groupText = JSON.stringify([newerVersions, newerSmall, isWaiting]);
  if (groupText === drawnGroup) {
    return;
  }
  drawnGroup = groupText;

  const hasNewer = newerVersions.length > 0 || newerSmall.length > 0;
  newerGroup.replaceChildren();
  newerGroup.hidden = !hasNewer && !isWaiting;
  if (newerGroup.hidden) {
    return;
  }

  const groupHead = makeElement("div", "patch-newer-head");
  const groupHeading = makeElement("h2", "patch-newer-title", "Ready when you reload");
  groupHeading.id = "patch-newer-title";
  groupHead.append(groupHeading);
  newerGroup.append(groupHead);
  if (isWaiting) {
    const reloadButton = makeElement("button", "btn btn-primary patch-reload", "Reload");
    reloadButton.type = "button";
    reloadButton.setAttribute("data-sw-update", "");
    reloadButton.addEventListener("click", acceptUpdate);
    groupHead.append(reloadButton);
  } else {
    groupHeading.textContent = "On its way";
    newerGroup.append(makeElement("p", "patch-newer-line", "This isn't downloaded yet. You'll get a Reload button when it's ready."));
  }
  if (!hasNewer) {
    // The new version is here, but the notes are an older copy.
    newerGroup.append(makeElement("p", "patch-newer-line", "There's a new version, but its notes didn't load."));
  }
  if (newerSmall.length > 0) {
    newerGroup.append(makeElement("p", "patch-newer-line", describeSmallVersions(newerSmall)));
  }
  newerGroup.append(...newerVersions.map((version) => {
    return makeVersionCard(version, "h3");
  }));
}

// Draws everything below the title from the notes and the running version.
// Without a running version (a first visit) the page is as new as the notes,
// so there is no group.
function drawNotes() {
  let newerSmall = [];
  newerVersions = [];
  listedVersions = notes.versions;
  if (runningNumber !== null) {
    runningLine.textContent = `You're on v${runningNumber}.`;
    newerSmall = notes.smallVersions.filter((number) => {
      return number > runningNumber;
    });
    newerVersions = notes.versions.filter((version) => {
      return version.number > runningNumber;
    });
    listedVersions = notes.versions.slice(newerVersions.length);
  }

  drawNewerGroup(newerSmall);
  smallLine.textContent = "";
  if (newerGroup.hidden) {
    smallLine.textContent = describeSmallVersions(notes.smallVersions);
  }
  listHeading.hidden = newerVersions.length === 0;

  const listText = JSON.stringify([listHeading.hidden, listedVersions]);
  if (listText !== drawnList) {
    drawnList = listText;
    redrawList();
  }
}

// Draws the list anew, with as many versions as before if the reader had asked
// for older ones. The card a link pointed at stays marked, and the card with
// the focus keeps it.
function redrawList() {
  let linkedId = "";
  const linkedCard = versionList.querySelector(".is-linked");
  if (linkedCard !== null) {
    linkedId = linkedCard.id;
  }
  let focusedId = "";
  if (versionList.contains(document.activeElement)) {
    focusedId = document.activeElement.id;
  }
  const wantedCount = Math.max(versionList.children.length, VERSIONS_AT_A_TIME);

  versionList.replaceChildren();
  showVersionsUpTo(wantedCount);
  for (const card of versionList.children) {
    if (card.id === linkedId) {
      card.classList.add("is-linked");
    }
    if (card.id === focusedId) {
      card.focus({ preventScroll: true });
    }
  }
}

// Fetches the notes again and draws what changed. Runs every time the page
// opens, and when a new version has been downloaded while it is open.
async function refreshNotes() {
  const [loadedNotes, foundNumber] = await Promise.all([loadNotes(), findRunningVersion()]);
  if (foundNumber !== null) {
    runningNumber = foundNumber;
  }
  if (loadedNotes !== null) {
    notes = loadedNotes;
  }
  failedNote.hidden = notes !== null;
  if (notes === null) {
    return;
  }
  drawNotes();
  if (!newerGroup.hidden) {
    // The notes may be out before the browser has noticed the new version.
    checkForUpdate();
  }
}

// Goes to the version the address names (#v150), or to the nearest older one
// on the page when that was a small one. Returns whether the address named a
// version.
function openVersionFromAddress() {
  for (const linkedCard of document.querySelectorAll(".patch-version.is-linked")) {
    linkedCard.classList.remove("is-linked");
  }
  const match = /^#v(\d+)$/.exec(location.hash);
  if (match === null || notes === null || notes.versions.length === 0) {
    return false;
  }
  const wantedNumber = Number(match[1]);
  let version = notes.versions.find((candidate) => {
    return candidate.number <= wantedNumber;
  });
  if (version === undefined) {
    // Older than every version here: the oldest is the nearest.
    version = notes.versions[notes.versions.length - 1];
  }
  const position = listedVersions.indexOf(version);
  if (position >= versionList.children.length) {
    // Whole steps, so that a few older ones show below it too.
    showVersionsUpTo(Math.ceil((position + 2) / VERSIONS_AT_A_TIME) * VERSIONS_AT_A_TIME);
  }
  const card = document.getElementById(`v${version.number}`);
  card.classList.add("is-linked");
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: "start" });
  return true;
}

// Whether a link that opens this page, in the tray or the update bar, has the
// focus: then the page was opened from it.
function isOpenedFromLink() {
  const focused = document.activeElement;
  return focused !== null && focused.matches("#link-patch-notes, .update-notice-link");
}

// Shows the page from the top, with the focus on its heading, so a screen
// reader says where it is now. Drops the version an earlier link named (#v150),
// so that a reload doesn't go back to it. Done here because navigate() leaves
// an address alone when only its # part differs.
function goToTop() {
  if (location.hash !== "") {
    history.replaceState(null, "", `/${VIEW_PATH}`);
  }
  openVersionFromAddress();
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

// Draws the parts of the page that stay. Called once, the first time the view
// opens; show() fills in the notes.
export async function mount(container) {
  await ensureStylesheet(STYLESHEET_URL);
  const page = makeElement("div", "patch-notes narrow");
  const head = makeElement("header", "page-head");
  heading = makeElement("h1", "page-title", "Patch notes");
  heading.tabIndex = -1;
  runningLine = makeElement("p", "patch-running");
  smallLine = makeElement("p", "patch-small");
  const statusLines = makeElement("div", "patch-status");
  statusLines.append(runningLine, smallLine);
  head.append(heading, makeElement("p", "page-sub", "What's new in Destiny Corridors, newest first."), statusLines);
  newerGroup = makeElement("section", "patch-newer");
  newerGroup.setAttribute("aria-labelledby", "patch-newer-title");
  newerGroup.hidden = true;
  listHeading = makeElement("h2", "patch-list-title", "What you already have");
  listHeading.hidden = true;
  versionList = makeElement("div", "patch-versions");
  olderButton = makeElement("button", "btn patch-older", "Show older versions");
  olderButton.type = "button";
  olderButton.hidden = true;
  olderButton.addEventListener("click", showOlderVersions);
  failedNote = makeElement("p", "patch-failed", "The patch notes didn't load. Check your connection and open this page again.");
  failedNote.setAttribute("role", "status");
  failedNote.hidden = true;
  page.append(head, newerGroup, listHeading, versionList, olderButton, failedNote);
  container.replaceChildren(page);

  // A link to another version while the page is already open.
  onRoute(() => {
    if (routeParts()[0] === VIEW_PATH && !container.hidden) {
      openVersionFromAddress();
    }
  });
  // A new version finished downloading while the page is open.
  document.addEventListener("dct:update-ready", () => {
    if (!container.hidden) {
      refreshNotes();
    }
  });
  // "What's new" pressed while the page is already open, perhaps scrolled far
  // down. The router has taken the click by now, unless it was one for a new
  // tab, but it does nothing for an address that is already open.
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented && !container.hidden && event.target instanceof Element && event.target.closest(".update-notice-link") !== null) {
      goToTop();
    }
  });
}

// Called every time the view comes on screen, and when the tray's link is
// pressed while it already is. Coming from a link in the tray or the update
// bar, the page starts at the top.
export async function show() {
  if (isOpenedFromLink()) {
    goToTop();
    await refreshNotes();
    return;
  }
  if (location.hash === "") {
    window.scrollTo(0, 0);
  }
  await refreshNotes();
  // Not when the reader has gone elsewhere while the notes loaded.
  if (routeParts()[0] === VIEW_PATH) {
    openVersionFromAddress();
  }
}
