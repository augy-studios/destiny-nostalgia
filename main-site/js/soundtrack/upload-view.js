// The admin's Soundtrack page: drop in MP3s, check which track each one is,
// and send them to the server in one go. js/account.js loads this file only
// when an admin opens the tab.
//
//   openSoundtrackUpload(place, { confirmDialog, signedOut })
//     Puts the page inside the element `place`. confirmDialog(title, text,
//     button) asks "are you sure?" and signedOut(error) handles a 401; both
//     come from js/account.js. Called every time the tab is drawn: there is
//     only one page, which moves along, so an upload keeps going while the
//     person looks at something else.
//   forgetSoundtrackUpload()
//     Stops everything and empties the page, for when somebody signs out.
//
// How one file travels: read its tags and frames here (mp3.js), match it to a
// track (match.js), then for each file ask our API for an upload address, PUT
// the MP3 there, and tell our API what is in it. The session token only goes
// to our own API, through call(), and never to the upload address.

import { call, errorText } from "../api.js";
import { closeModal, copyText, escapeHtml, hydrateIcons, openModal, toast } from "../ui.js";
import { QUESTIONS } from "../games/soundtrack.js";
import { RELEASES } from "../games/soundtrack-catalogue.js";
import { TRACKS } from "../games/soundtrack-tracks.js";
import { loudnessLevels, Mp3Error, readMp3 } from "./mp3.js";
import { clockText, compareComposers, differencesReport, differenceText, foldText, matchFile, releaseBySlug, trackById } from "./match.js";

const API_PATH = "/api/admin/soundtrack";
const STYLE_PATH = "/css/soundtrack-admin.css";
const PICKER_ID = "soundtrackPicker";
const LARGEST_FILE_BYTES = 40 * 1024 * 1024;
// How many files travel at the same time.
const UPLOADS_AT_ONCE = 2;
// How often one file is tried, and how long to wait before each new try.
const RETRY_WAITS_MILLISECONDS = [1500, 5000];
const LOUDNESS_SAMPLE_RATE = 8000;
const LONGEST_UPLOAD_MILLISECONDS = 15 * 60 * 1000;

const SURENESS_LABELS = { sure: "Sure", likely: "Pretty sure", ask: "Not sure", picked: "Your pick" };
const SURENESS_KINDS = { sure: "ok", likely: "", ask: "warn", picked: "ok" };

// The error used inside an upload that the person stopped.
class StoppedError extends Error {}

let root = null; // the page's one element, or null before it is first opened
let confirmDialog = null; // from js/account.js
let handleSignedOut = null; // from js/account.js

// The files the person added. A row:
//   id, file, path      the browser's File, and its folders and name
//   problem             why the file can't be used, or ""
//   sound               { tags, durationMilliseconds, offsets }, null while unread
//   match               what matchFile said, null while unread
//   trackId             the track it will be uploaded as, or null
//   isPicked            whether the person chose the track by hand
//   isLeftOut           whether the person took it out of this upload
//   stage               "waiting", "uploading", "done" or "failed"
//   progress            0 to 100 while uploading
//   note                what is happening, or what went wrong
let rows = [];
let nextRowId = 1;
let uploadedFiles = null; // track id -> what the server has, null while unknown
// Every upload and removal so far, as { trackId, file } (file null when the
// track was removed), so a list asked for before one of them still counts it.
let uploadedChanges = [];
let loadError = "";
let addedNote = ""; // about files that were not added
let isReading = false;
let isUploading = false;
let isStopping = false;
let shouldReplace = false;
let batch = { total: 0, finished: 0 }; // the upload that is running
let activeRequests = new Set(); // the uploads in flight, so they can be stopped
let wakeSleepers = new Set(); // ends the waits before a new try early
let loudnessQueue = Promise.resolve(); // one file is decoded at a time

// ---------------------------------------------------------------- small helpers

// An icon from icons.js, filled in by hydrateIcons.
function icon(name) {
  return `<span data-icon="${name}" aria-hidden="true"></span>`;
}

// One element of the page.
function find(selector) {
  return root.querySelector(selector);
}

// Puts html into an element, but only when it differs from what we put there
// last, so buttons keep their focus and nothing flickers.
function setHtml(element, html) {
  if (element.shownHtml === html) {
    return;
  }
  element.shownHtml = html;
  element.innerHTML = html;
  hydrateIcons(element);
}

// "1 file", "2 files".
function countText(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

// "12.4 MB", or "312 KB" for something small.
function sizeText(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.ceil(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// "Forsaken, track 12", with the disc when the release has several.
function trackPlaceText(track) {
  const hasSeveralDiscs = TRACKS.some((other) => {
    return other.release === track.release && other.disc !== track.disc;
  });
  let discText = "";
  if (hasSeveralDiscs) {
    discText = `disc ${track.disc}, `;
  }
  return `${releaseBySlug(track.release).name}, ${discText}track ${track.number}`;
}

// True when the server already has this track.
function isUploaded(trackId) {
  return uploadedFiles !== null && uploadedFiles.has(trackId);
}

// ---------------------------------------------------------------- opening

// Adds this page's stylesheet, once. Resolves when it is ready to use.
function loadStyles() {
  if (document.querySelector(`link[href="${STYLE_PATH}"]`)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = STYLE_PATH;
    link.addEventListener("load", resolve);
    link.addEventListener("error", resolve);
    document.head.appendChild(link);
  });
}

// Shows the page inside `place`. See the top of this file.
export async function openSoundtrackUpload(place, options) {
  confirmDialog = options.confirmDialog;
  handleSignedOut = options.signedOut;
  if (root === null) {
    root = document.createElement("div");
    root.className = "soundtrack-admin";
    root.innerHTML = frameHtml();
    hydrateIcons(root);
    addListeners();
  }
  await loadStyles();
  if (root === null || !place.isConnected) {
    return; // signed out, or drawn again, in the meantime
  }
  place.replaceChildren(root);
  refresh();
  await loadUploadedFiles();
}

// Empties the page and stops what it was doing.
export function forgetSoundtrackUpload() {
  stopUploading();
  if (root !== null) {
    root.remove();
  }
  root = null;
  rows = [];
  uploadedFiles = null;
  loadError = "";
  addedNote = "";
  shouldReplace = false;
}

// Notes that a track was uploaded (file is what the server saved) or removed
// (file is null).
function changeUploadedFile(trackId, file) {
  uploadedChanges.push({ trackId: trackId, file: file });
  if (uploadedFiles !== null) {
    applyUploadedChange(trackId, file);
  }
}

// Puts one upload or removal into the list of what the server has.
function applyUploadedChange(trackId, file) {
  if (file === null) {
    uploadedFiles.delete(trackId);
  } else {
    uploadedFiles.set(trackId, file);
  }
}

// Asks the server which tracks it has. An upload can finish while the answer
// is on its way, so whatever changed since we asked is put in again.
async function loadUploadedFiles() {
  const changesBefore = uploadedChanges.length;
  try {
    const answer = await call("GET", API_PATH, undefined, { auth: true, timeout: 30000 });
    uploadedFiles = new Map(
      answer.files.map((file) => {
        return [file.track_id, file];
      }),
    );
    for (const change of uploadedChanges.slice(changesBefore)) {
      applyUploadedChange(change.trackId, change.file);
    }
    loadError = "";
  } catch (error) {
    if (handleSignedOut(error)) {
      return;
    }
    loadError = errorText(error, "You need to be online to see what's uploaded.");
  }
  refresh();
}

// An empty list for every release, filled in by refreshReleases().
// openAttribute is "open" for lists that start unfolded, else "".
function releaseListsHtml(openAttribute) {
  return RELEASES.map((release) => {
    return `<details data-release="${release.slug}" ${openAttribute}><summary></summary><ul class="soundtrack-track-list"></ul></details>`;
  }).join("");
}

// The parts of the page that stay put. The rest is filled in by refresh().
function frameHtml() {
  return `
    <section class="panel">
      <h3 class="panel-head">Add music</h3>
      <div class="panel-body">
        <p>Drop your soundtrack MP3s here. A handful of your favourites is fine, and so are whole albums. We'll work out which track each file is, and you can check it before anything gets uploaded.</p>
        <div class="soundtrack-drop" data-part="drop">
          <p>Drop files or folders here</p>
          <div class="row">
            <button class="btn" type="button" data-upload-action="choose-files">${icon("plus")} Choose files</button>
            <button class="btn" type="button" data-upload-action="choose-folder">${icon("list")} Choose a folder</button>
          </div>
          <input type="file" data-part="file-input" accept=".mp3,audio/mpeg" multiple hidden>
          <input type="file" data-part="folder-input" webkitdirectory multiple hidden>
        </div>
        <p class="hint muted">Only MP3s, up to 40 MB each. They're kept private, and players only ever get to hear a few seconds at a time.</p>
        <p class="hint" data-part="added-note" role="status"></p>
      </div>
    </section>
    <section class="panel" data-part="files-panel" hidden>
      <h3 class="panel-head">Your files</h3>
      <div class="panel-body">
        <p data-part="summary" role="status"></p>
        <div class="row" data-part="buttons"></div>
        <label class="check-row"><input type="checkbox" data-part="replace"> <span>Replace tracks that are already uploaded</span></label>
        <div data-part="differences"></div>
        <table class="soundtrack-files">
          <thead><tr><th scope="col">File</th><th scope="col">Track</th><th scope="col">How sure</th><th scope="col">Status</th></tr></thead>
          <tbody data-part="rows"></tbody>
        </table>
      </div>
    </section>
    <section class="panel">
      <h3 class="panel-head">What's uploaded</h3>
      <div class="panel-body">
        <div data-part="uploaded-summary"></div>
        <div class="soundtrack-releases" data-part="uploaded-releases">${releaseListsHtml("open")}</div>
        <details class="soundtrack-others" data-part="others">
          <summary>See the songs that aren't uploaded</summary>
          <div class="soundtrack-releases" data-part="other-releases">${releaseListsHtml("")}</div>
        </details>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- drawing

// Which files want the same track: track id -> how many. Files that are left
// out, done or unusable don't count.
function claimsByTrack() {
  const claims = new Map();
  for (const row of rows) {
    if (row.trackId === null || row.isLeftOut || row.stage === "done" || row.problem !== "") {
      continue;
    }
    let count = claims.get(row.trackId);
    if (count === undefined) {
      count = 0;
    }
    claims.set(row.trackId, count + 1);
  }
  return claims;
}

// Where a row stands: { name, label, kind, text }. The names are "problem",
// "reading", "done", "uploading", "left-out", "pick", "clash", "skip",
// "failed" and "ready". Only "ready" and "failed" rows get uploaded.
function standingOf(row, claims) {
  if (row.problem !== "") {
    return { name: "problem", label: "Can't use it", kind: "error", text: row.problem };
  }
  if (row.sound === null) {
    return { name: "reading", label: "Reading", kind: "", text: "" };
  }
  if (row.stage === "done") {
    return { name: "done", label: "Uploaded", kind: "ok", text: "" };
  }
  if (row.stage === "uploading") {
    return { name: "uploading", label: "Uploading", kind: "", text: row.note };
  }
  if (row.isLeftOut) {
    return { name: "left-out", label: "Left out", kind: "", text: "" };
  }
  if (row.trackId === null) {
    return { name: "pick", label: "Pick a track", kind: "warn", text: "" };
  }
  if (claims.get(row.trackId) > 1) {
    return { name: "clash", label: "Same track twice", kind: "warn", text: "Another file here is this track too. Leave one of them out, or pick a different track." };
  }
  if (isUploaded(row.trackId) && !shouldReplace) {
    return { name: "skip", label: "Already uploaded", kind: "", text: "We'll skip it." };
  }
  if (row.stage === "failed") {
    return { name: "failed", label: "Didn't upload", kind: "error", text: row.note };
  }
  return { name: "ready", label: "Ready", kind: "ok", text: row.note };
}

// Every row together with its standing.
function rowStandings() {
  const claims = claimsByTrack();
  return rows.map((row) => {
    return { row, standing: standingOf(row, claims) };
  });
}

// Draws everything that changed.
function refresh() {
  if (root === null) {
    return;
  }
  setHtml(find('[data-part="added-note"]'), escapeHtml(addedNote));
  refreshFiles();
  refreshReleases();
}

// The panel with the person's files.
function refreshFiles() {
  if (root === null) {
    return;
  }
  find('[data-part="files-panel"]').hidden = rows.length === 0;
  const standings = rowStandings();
  setHtml(find('[data-part="summary"]'), summaryHtml(standings));
  setHtml(find('[data-part="buttons"]'), buttonsHtml(standings));
  const replaceBox = find('[data-part="replace"]');
  replaceBox.checked = shouldReplace;
  replaceBox.disabled = isUploading;
  setHtml(find('[data-part="differences"]'), differencesHtml());

  const tableBody = find('[data-part="rows"]');
  const shownIds = rows.map((row) => {
    return String(row.id);
  });
  const currentIds = [...tableBody.children].map((tableRow) => {
    return tableRow.dataset.row;
  });
  if (shownIds.join() !== currentIds.join()) {
    // Rows came, went or moved: line them up again, reusing the ones we have.
    const existing = new Map(
      [...tableBody.children].map((tableRow) => {
        return [tableRow.dataset.row, tableRow];
      }),
    );
    const ordered = shownIds.map((id) => {
      let tableRow = existing.get(id);
      if (tableRow === undefined) {
        tableRow = document.createElement("tr");
        tableRow.dataset.row = id;
      }
      return tableRow;
    });
    tableBody.replaceChildren(...ordered);
  }
  standings.forEach(({ row, standing }, index) => {
    drawRow(tableBody.children[index], row, standing);
  });
}

// Draws one row of the table, a cell at a time.
function drawRow(tableRow, row, standing) {
  if (tableRow.children.length === 0) {
    tableRow.innerHTML = `<td></td><td data-label="Track"></td><td data-label="How sure"></td><td data-label="Status"></td>`;
  }
  const isPassive = ["left-out", "skip", "problem"].includes(standing.name);
  tableRow.classList.toggle("is-passive", isPassive);
  const [fileCell, trackCell, surenessCell, statusCell] = tableRow.children;
  setHtml(fileCell, fileCellHtml(row));
  setHtml(trackCell, trackCellHtml(row, standing));
  setHtml(surenessCell, surenessCellHtml(row));
  setHtml(statusCell, statusCellHtml(row, standing));
}

// The file's name, its folder, length and size.
function fileCellHtml(row) {
  const parts = row.path.split("/");
  const fileName = parts.pop();
  const facts = [];
  if (row.sound !== null) {
    facts.push(clockText(row.sound.durationMilliseconds / 1000));
  }
  facts.push(sizeText(row.file.size));
  let folderHtml = "";
  if (parts.length > 0) {
    folderHtml = `<span class="soundtrack-small muted">${escapeHtml(parts.join(" / "))}</span>`;
  }
  return `<span class="soundtrack-name">${escapeHtml(fileName)}</span>${folderHtml}<span class="soundtrack-small muted">${facts.join(", ")}</span>`;
}

// The matched track, with a button to change it, and the composer note.
function trackCellHtml(row, standing) {
  if (row.sound === null) {
    return "";
  }
  const canChange = !["done", "uploading"].includes(standing.name) && !isUploading;
  let changeButtonHtml = "";
  if (canChange) {
    let label = "Change";
    let look = "btn-quiet";
    if (row.trackId === null) {
      label = "Pick a track";
      look = "btn-primary";
    }
    changeButtonHtml = `<button class="btn small ${look}" type="button" data-upload-action="pick" data-row="${row.id}">${label}<span class="visually-hidden"> for ${escapeHtml(row.path)}</span></button>`;
  }
  if (row.trackId === null) {
    return changeButtonHtml;
  }
  const track = trackById(row.trackId);
  let differenceHtml = "";
  const difference = compareComposers(track, row.sound.tags);
  if (difference !== null) {
    differenceHtml = `<span class="soundtrack-small soundtrack-difference">${escapeHtml(differenceText(difference))}</span>`;
  }
  return `<span class="soundtrack-name">${escapeHtml(track.title)}</span><span class="soundtrack-small muted">${escapeHtml(trackPlaceText(track))}</span>${differenceHtml}${changeButtonHtml}`;
}

// How sure the match is, and why.
function surenessCellHtml(row) {
  if (row.match === null) {
    return "";
  }
  if (row.isPicked) {
    return `<span class="badge ${SURENESS_KINDS.picked}">${SURENESS_LABELS.picked}</span>`;
  }
  const sentences = [row.match.reason, ...row.match.warnings];
  return `<span class="badge ${SURENESS_KINDS[row.match.sureness]}">${SURENESS_LABELS[row.match.sureness]}</span><span class="soundtrack-small muted">${escapeHtml(sentences.join(" "))}</span>`;
}

// What is happening with the file, and the button that goes with it.
function statusCellHtml(row, standing) {
  let html = `<span class="badge ${standing.kind}">${standing.label}</span>`;
  if (standing.name === "uploading") {
    html += `<progress max="100" value="${row.progress}" aria-label="Upload progress">${row.progress}%</progress>`;
  }
  if (standing.text !== "") {
    html += `<span class="soundtrack-small muted">${escapeHtml(standing.text)}</span>`;
  }
  if (isUploading) {
    return html;
  }
  if (standing.name === "left-out") {
    html += `<button class="btn btn-quiet small" type="button" data-upload-action="put-back" data-row="${row.id}">Put it back<span class="visually-hidden">, ${escapeHtml(row.path)}</span></button>`;
  } else if (["ready", "pick", "clash", "failed"].includes(standing.name)) {
    html += `<button class="btn btn-quiet small" type="button" data-upload-action="leave-out" data-row="${row.id}">Leave it out<span class="visually-hidden">, ${escapeHtml(row.path)}</span></button>`;
  }
  return html;
}

// The line that says how the files are doing.
function summaryHtml(standings) {
  const countOf = (...names) => {
    return standings.filter(({ standing }) => {
      return names.includes(standing.name);
    }).length;
  };
  if (isReading) {
    const readCount = rows.length - countOf("reading");
    return `<span class="spinner" aria-hidden="true"></span> Reading your files, ${readCount} of ${rows.length}`;
  }
  if (isUploading) {
    if (isStopping) {
      return "Stopping.";
    }
    return `<strong>${batch.finished} of ${batch.total}</strong> uploaded. You can look around the site while this runs, just don't close the tab.`;
  }
  const sentences = [];
  const readyCount = countOf("ready");
  if (readyCount > 0) {
    sentences.push(`<strong>${countText(readyCount, "file")}</strong> ready to go.`);
  }
  const questionCount = countOf("pick", "clash");
  if (questionCount === 1) {
    sentences.push("1 file needs you to have a look, and won't be uploaded until then.");
  } else if (questionCount > 1) {
    sentences.push(`${questionCount} files need you to have a look, and won't be uploaded until then.`);
  }
  const failedCount = countOf("failed");
  if (failedCount > 0) {
    sentences.push(`${countText(failedCount, "file")} didn't upload. Press the button to try again.`);
  }
  const skippedCount = countOf("skip");
  if (skippedCount > 0) {
    sentences.push(`${skippedCount} already uploaded.`);
  }
  const doneCount = countOf("done");
  if (doneCount > 0) {
    sentences.push(`${doneCount} just uploaded.`);
  }
  const problemCount = countOf("problem");
  if (problemCount > 0) {
    sentences.push(`${countText(problemCount, "file")} we can't use.`);
  }
  if (sentences.length === 0) {
    return "Nothing to upload right now.";
  }
  return sentences.join(" ");
}

// The upload, stop and clear buttons.
function buttonsHtml(standings) {
  if (isUploading) {
    let disabledAttribute = "";
    if (isStopping) {
      disabledAttribute = "disabled";
    }
    return `<button class="btn" type="button" data-upload-action="stop" ${disabledAttribute}>${icon("x")} Stop</button>`;
  }
  const uploadCount = standings.filter(({ standing }) => {
    return standing.name === "ready" || standing.name === "failed";
  }).length;
  let uploadText = "Upload";
  let uploadDisabled = "";
  if (uploadCount > 0) {
    uploadText = `Upload ${countText(uploadCount, "file")}`;
  }
  if (uploadCount === 0 || isReading) {
    uploadDisabled = "disabled";
  }
  let clearDisabled = "";
  if (isReading) {
    clearDisabled = "disabled";
  }
  return `
    <button class="btn btn-primary" type="button" data-upload-action="upload" ${uploadDisabled}>${icon("upload")} ${uploadText}</button>
    <button class="btn btn-quiet" type="button" data-upload-action="clear" ${clearDisabled}>Clear the list</button>`;
}

// Every file whose composers differ from our list, for the note and the copy.
function composerDifferences() {
  const entries = [];
  for (const row of rows) {
    if (row.sound === null || row.trackId === null || row.isLeftOut) {
      continue;
    }
    const difference = compareComposers(trackById(row.trackId), row.sound.tags);
    if (difference !== null) {
      entries.push({ path: row.path, trackId: row.trackId, difference });
    }
  }
  return entries;
}

// The note about composers, with the copy button.
function differencesHtml() {
  const count = composerDifferences().length;
  if (count === 0 || isReading) {
    return "";
  }
  let text = `${count} files name different composers than our list does.`;
  if (count === 1) {
    text = "1 file names different composers than our list does.";
  }
  return `
    <div class="banner soundtrack-differences">
      <span>${text} You can still upload them. The game goes by our list, so it's worth finding out who's right.</span>
      <button class="btn small" type="button" data-upload-action="copy-differences">${icon("copy")} Copy the differences</button>
    </div>`;
}

// The songs that are uploaded, by release, and tucked away under them the
// ones that aren't. Nobody has to upload a whole album, so nothing here
// counts what is left.
function refreshReleases() {
  const summaryElement = find('[data-part="uploaded-summary"]');
  let summary = `<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  if (loadError !== "") {
    summary = `<div class="banner error" role="alert"><span>${escapeHtml(loadError)}</span> <button class="btn small" type="button" data-upload-action="reload">Try again</button></div>`;
  } else if (uploadedFiles !== null) {
    summary = `<p>${uploadedSummaryText()}</p>`;
  }
  setHtml(summaryElement, summary);
  const hasNoList = uploadedFiles === null;
  find('[data-part="uploaded-releases"]').hidden = hasNoList || uploadedFiles.size === 0;
  find('[data-part="others"]').hidden = hasNoList || uploadedFiles.size >= TRACKS.length;
  if (hasNoList) {
    return;
  }
  for (const release of RELEASES) {
    const tracks = TRACKS.filter((track) => {
      return track.release === release.slug;
    });
    const uploadedTracks = tracks.filter((track) => {
      return uploadedFiles.has(track.id);
    });
    const otherTracks = tracks.filter((track) => {
      return !uploadedFiles.has(track.id);
    });
    refreshRelease("uploaded-releases", release, uploadedTracks);
    refreshRelease("other-releases", release, otherTracks);
  }
}

// How many songs are in the game, and what that means for it.
function uploadedSummaryText() {
  const count = uploadedFiles.size;
  if (count === 0) {
    return `No songs yet. The game opens once there are ${QUESTIONS}.`;
  }
  const uploadedText = `<strong>${countText(count, "song")} uploaded.</strong>`;
  if (count < QUESTIONS) {
    return `${uploadedText} The game opens once there are ${QUESTIONS}.`;
  }
  return `${uploadedText} The game picks from these.`;
}

// Fills one release's part of a list, and hides it when it has no songs.
function refreshRelease(listName, release, tracks) {
  const details = find(`[data-part="${listName}"] [data-release="${release.slug}"]`);
  details.hidden = tracks.length === 0;
  setHtml(details.querySelector("summary"), `${escapeHtml(release.name)}, ${countText(tracks.length, "song")}`);
  setHtml(details.querySelector("ul"), tracks.map(trackLineHtml).join(""));
}

// One track in either list: one that's uploaded has its length, size and a
// button to take it out again.
function trackLineHtml(track) {
  const file = uploadedFiles.get(track.id);
  let stateHtml = "";
  if (file !== undefined) {
    stateHtml = `<span class="soundtrack-small muted">${clockText(file.duration_ms / 1000)}, ${sizeText(file.bytes)}</span>
      <button class="icon-btn small" type="button" data-upload-action="remove" data-track="${track.id}" aria-label="Remove ${escapeHtml(track.title)}">${icon("trash")}</button>`;
  }
  let discText = "";
  if (track.disc > 1) {
    discText = `${track.disc}-`;
  }
  return `<li><span class="soundtrack-number muted">${discText}${track.number}</span><span class="soundtrack-name">${escapeHtml(track.title)}</span>${stateHtml}</li>`;
}

// ---------------------------------------------------------------- adding files

// Attaches the page's listeners, once.
function addListeners() {
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  const dropZone = find('[data-part="drop"]');
  // The whole page takes the drop, so a near miss doesn't open the MP3.
  root.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("is-over");
  });
  root.addEventListener("dragleave", (event) => {
    if (!root.contains(event.relatedTarget)) {
      dropZone.classList.remove("is-over");
    }
  });
  root.addEventListener("drop", async (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-over");
    addFiles(await droppedFiles(event.dataTransfer));
  });
  // Phones can't pick folders.
  const canPickFolders = "webkitdirectory" in document.createElement("input");
  find('[data-upload-action="choose-folder"]').hidden = !canPickFolders;
}

// Everything that was dropped, folders included, as [{ file, path }].
async function droppedFiles(dataTransfer) {
  // The list is emptied as soon as this event ends, so read it all first.
  const entries = [];
  const plainFiles = [];
  for (const item of dataTransfer.items) {
    if (item.kind !== "file") {
      continue;
    }
    let entry = null;
    if (typeof item.webkitGetAsEntry === "function") {
      entry = item.webkitGetAsEntry();
    }
    if (entry !== null) {
      entries.push(entry);
    } else {
      const file = item.getAsFile();
      if (file !== null) {
        plainFiles.push({ file, path: file.name });
      }
    }
  }
  const found = plainFiles;
  for (const entry of entries) {
    await collectEntry(entry, found);
  }
  return found;
}

// Adds a dropped file, or everything inside a dropped folder, to `found`.
async function collectEntry(entry, found) {
  try {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => {
        entry.file(resolve, reject);
      });
      found.push({ file, path: entry.fullPath.replace(/^\//, "") });
      return;
    }
    const reader = entry.createReader();
    let children = [];
    do {
      // A folder is handed over in pieces, and an empty piece is the end.
      children = await new Promise((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });
      for (const child of children) {
        await collectEntry(child, found);
      }
    } while (children.length > 0);
  } catch {
    // Something that can't be opened is left out, the rest still counts.
  }
}

// The chosen files of a file input as [{ file, path }].
function chosenFiles(input) {
  return [...input.files].map((file) => {
    let path = file.webkitRelativePath;
    if (!path) {
      path = file.name;
    }
    return { file, path };
  });
}

// Adds files to the list and reads them. Covers, hidden files and files that
// are in the list already are left out, with a word about it.
async function addFiles(candidates) {
  if (isUploading) {
    toast("Hold on until this upload is done, then add more.", { kind: "info" });
    return;
  }
  const knownFiles = new Set(rows.map(fileKey));
  let otherKinds = 0;
  let repeats = 0;
  for (const candidate of candidates) {
    const fileName = candidate.path.split("/").pop();
    if (fileName.startsWith(".")) {
      continue; // hidden files the computer makes itself
    }
    const isMp3 = /\.mp3$/i.test(fileName) || ["audio/mpeg", "audio/mp3"].includes(candidate.file.type);
    if (!isMp3) {
      otherKinds += 1;
      continue;
    }
    if (knownFiles.has(fileKey(candidate))) {
      repeats += 1;
      continue;
    }
    knownFiles.add(fileKey(candidate));
    const row = {
      id: nextRowId,
      file: candidate.file,
      path: candidate.path,
      problem: "",
      sound: null,
      match: null,
      trackId: null,
      isPicked: false,
      isLeftOut: false,
      stage: "waiting",
      progress: 0,
      note: "",
    };
    nextRowId += 1;
    if (candidate.file.size > LARGEST_FILE_BYTES) {
      row.problem = `It's ${sizeText(candidate.file.size)}, and 40 MB is the most we can take. A 320 kbps version will fit.`;
    }
    rows.push(row);
  }
  const notes = [];
  if (otherKinds > 0) {
    notes.push(`We left out ${countText(otherKinds, "file")} because we only take MP3s.`);
  }
  if (repeats === 1) {
    notes.push("1 file was in the list already.");
  } else if (repeats > 1) {
    notes.push(`${repeats} files were in the list already.`);
  }
  addedNote = notes.join(" ");
  refresh();
  await readRows();
}

// What makes two chosen files the same one.
function fileKey(entry) {
  return `${entry.path}|${entry.file.size}|${entry.file.lastModified}`;
}

// Reads every row that hasn't been read, one after the other, and matches it.
async function readRows() {
  if (isReading) {
    return; // the loop below picks up rows that were added meanwhile
  }
  isReading = true;
  let lastDrawn = 0;
  while (true) {
    const row = rows.find((candidate) => {
      return candidate.sound === null && candidate.problem === "";
    });
    if (row === undefined) {
      break;
    }
    try {
      const bytes = new Uint8Array(await row.file.arrayBuffer());
      const sound = readMp3(bytes);
      row.match = matchFile({ path: row.path, tags: sound.tags, seconds: sound.durationMilliseconds / 1000 });
      row.trackId = row.match.trackId;
      row.sound = sound;
    } catch (error) {
      row.problem = "We couldn't open this file. Has it moved?";
      if (error instanceof Mp3Error) {
        row.problem = error.message;
      }
    }
    if (performance.now() - lastDrawn > 250) {
      refreshFiles();
      lastDrawn = performance.now();
      // Let the browser draw and answer clicks between files.
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }
  isReading = false;
  putQuestionsFirst();
  refresh();
}

// Moves the files that need the person to the top, once, after reading.
function putQuestionsFirst() {
  const questionIds = new Set(
    rowStandings()
      .filter(({ standing }) => {
        return ["pick", "clash", "problem"].includes(standing.name);
      })
      .map(({ row }) => {
        return row.id;
      }),
  );
  const questions = rows.filter((row) => {
    return questionIds.has(row.id);
  });
  const others = rows.filter((row) => {
    return !questionIds.has(row.id);
  });
  // Two files on one track belong next to each other.
  questions.sort((first, second) => {
    return String(first.trackId).localeCompare(String(second.trackId));
  });
  rows = [...questions, ...others];
}

// ---------------------------------------------------------------- the picker

// Builds the "pick a track" window the first time it is needed.
function ensurePicker() {
  let picker = document.getElementById(PICKER_ID);
  if (picker) {
    return picker;
  }
  picker = document.createElement("div");
  picker.className = "modal-backdrop hidden";
  picker.id = PICKER_ID;
  picker.innerHTML = `
    <div class="modal glass ib-pick" role="dialog" aria-modal="true" aria-labelledby="soundtrackPickerTitle">
      <div class="modal-head">
        <h2 id="soundtrackPickerTitle">Which track is this?</h2>
        <button class="icon-btn small" type="button" data-close-modal="${PICKER_ID}" aria-label="Close">${icon("close")}</button>
      </div>
      <p class="soundtrack-picker-file" data-picker="file"></p>
      <div class="ib-pick-bar">
        <label class="ib-pick-search">
          <span class="visually-hidden">Search for a track</span>
          <span class="ib-pick-search-icon" data-icon="search" aria-hidden="true"></span>
          <input class="field" type="search" data-picker="search" placeholder="Search by title or release" autocomplete="off">
        </label>
      </div>
      <p class="muted ib-pick-count" data-picker="count" role="status"></p>
      <ul class="ib-pick-list" data-picker="list"></ul>
    </div>`;
  document.body.appendChild(picker);
  hydrateIcons(picker);
  return picker;
}

// Opens the picker for a row. Resolves to a track id, or null when it is
// closed without a choice.
function pickTrack(row) {
  const picker = ensurePicker();
  const searchInput = picker.querySelector('[data-picker="search"]');
  const countLine = picker.querySelector('[data-picker="count"]');
  const list = picker.querySelector('[data-picker="list"]');
  const seconds = row.sound.durationMilliseconds / 1000;
  picker.querySelector('[data-picker="file"]').textContent = `${row.path.split("/").pop()} (${clockText(seconds)})`;
  searchInput.value = "";

  // Redraws the list: our best guesses, or whatever the search finds.
  function draw() {
    const searchWords = foldText(searchInput.value).split(" ").filter(Boolean);
    let tracks = TRACKS;
    if (searchWords.length > 0) {
      tracks = TRACKS.filter((track) => {
        const searchable = `${foldText(track.title)} ${foldText(releaseBySlug(track.release).name)}`;
        return searchWords.every((word) => {
          return searchable.includes(word);
        });
      });
      countLine.textContent = countText(tracks.length, "track");
    } else if (row.match.suggestions.length > 0) {
      tracks = row.match.suggestions.map(trackById);
      countLine.textContent = "Our best guesses. Search to see every track.";
    } else {
      countLine.textContent = "Search by title, or scroll through all of them.";
    }
    list.innerHTML = tracks
      .map((track) => {
        let badgeHtml = "";
        if (isUploaded(track.id)) {
          badgeHtml = `<span class="badge">Uploaded</span>`;
        }
        let chosenClass = "";
        if (track.id === row.trackId) {
          chosenClass = " chosen";
        }
        return `<li><button class="ib-pick-row${chosenClass}" type="button" data-track="${track.id}">
          <span class="ib-pick-name">${escapeHtml(track.title)}</span>
          <span class="ib-pick-side">${badgeHtml}</span>
          <span class="ib-pick-meta">${escapeHtml(trackPlaceText(track))}, ${clockText(track.seconds)}</span>
        </button></li>`;
      })
      .join("");
    list.scrollTop = 0;
  }

  return new Promise((resolve) => {
    let isFinished = false;
    // Hands over the choice and tidies up. Only the first call counts.
    const finish = (trackId) => {
      if (isFinished) {
        return;
      }
      isFinished = true;
      observer.disconnect();
      searchInput.oninput = null;
      list.onclick = null;
      if (!picker.classList.contains("hidden")) {
        closeModal(PICKER_ID);
      }
      resolve(trackId);
    };
    // Closed with the X, Escape or a click beside it: nothing was chosen.
    const observer = new MutationObserver(() => {
      if (picker.classList.contains("hidden")) {
        finish(null);
      }
    });
    observer.observe(picker, { attributes: true, attributeFilter: ["class"] });
    searchInput.oninput = draw;
    list.onclick = (event) => {
      const button = event.target.closest("[data-track]");
      if (button) {
        finish(button.dataset.track);
      }
    };
    draw();
    openModal(PICKER_ID);
    searchInput.focus();
  });
}

// ---------------------------------------------------------------- uploading

// Asks before the tab is closed while files are on their way.
function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = "";
}

// Uploads every file that is ready, a couple at a time.
async function uploadAll() {
  if (isUploading || isReading) {
    return;
  }
  const waiting = rowStandings()
    .filter(({ standing }) => {
      return standing.name === "ready" || standing.name === "failed";
    })
    .map(({ row }) => {
      return row;
    });
  if (waiting.length === 0) {
    return;
  }
  isUploading = true;
  isStopping = false;
  batch = { total: waiting.length, finished: 0 };
  let failedCount = 0;
  window.addEventListener("beforeunload", warnBeforeLeaving);
  refreshFiles();

  // One of these runs for each upload that may go on at the same time. They
  // take the next file from the same list until it is empty.
  const carryFiles = async () => {
    while (waiting.length > 0 && !isStopping) {
      const row = waiting.shift();
      const isDone = await uploadRow(row);
      if (isDone) {
        batch.finished += 1;
      } else if (row.stage === "failed") {
        failedCount += 1;
      }
      refresh();
    }
  };
  await Promise.all(Array.from({ length: UPLOADS_AT_ONCE }, carryFiles));

  window.removeEventListener("beforeunload", warnBeforeLeaving);
  const wasStopped = isStopping;
  isUploading = false;
  isStopping = false;
  refresh();
  if (root === null) {
    return; // signed out in the meantime
  }
  if (wasStopped) {
    toast(`Stopped. ${countText(batch.finished, "file")} made it.`, { kind: "info" });
  } else if (failedCount > 0) {
    toast(`${countText(failedCount, "file")} didn't upload. You can try again.`, { kind: "error" });
  } else {
    toast(`All done, ${countText(batch.finished, "file")} uploaded.`, { kind: "ok" });
  }
}

// Stops the uploads. A file that has fully arrived is still saved.
function stopUploading() {
  if (!isUploading) {
    return;
  }
  isStopping = true;
  for (const request of activeRequests) {
    request.abort();
  }
  for (const wake of wakeSleepers) {
    wake();
  }
}

// Throws when the person pressed Stop.
function checkStopped() {
  if (isStopping) {
    throw new StoppedError();
  }
}

// Waits, unless the person presses Stop first.
function pause(milliseconds) {
  return new Promise((resolve) => {
    const wake = () => {
      clearTimeout(timer);
      wakeSleepers.delete(wake);
      resolve();
    };
    const timer = setTimeout(wake, milliseconds);
    wakeSleepers.add(wake);
  });
}

// Uploads one row, trying again when the connection or the server stumbles.
// Resolves to true when it worked. The row says what went wrong when not.
async function uploadRow(row) {
  row.stage = "uploading";
  row.progress = 0;
  row.note = "";
  for (let attempt = 0; ; attempt += 1) {
    try {
      checkStopped();
      row.note = "Listening to it";
      refreshFiles();
      const buffer = await row.file.arrayBuffer().catch(() => {
        throw new Mp3Error("We couldn't open this file any more. Has it moved?");
      });
      const levels = await measureLoudness(buffer, row.sound.offsets.length);
      checkStopped();
      const savedFile = await sendFile(row, levels);
      changeUploadedFile(row.trackId, savedFile);
      row.stage = "done";
      row.note = "";
      return true;
    } catch (error) {
      if (isStopping || error instanceof StoppedError) {
        row.stage = "waiting";
        row.note = "";
        return false;
      }
      if (attempt < RETRY_WAITS_MILLISECONDS.length && canTryAgain(error)) {
        row.note = "That didn't work, trying again in a moment.";
        refreshFiles();
        await pause(RETRY_WAITS_MILLISECONDS[attempt]);
        continue;
      }
      row.stage = "failed";
      row.note = errorText(error, "We lost the connection.");
      if (error.status === 401 || error.code === "not_ready") {
        // Every other file would hear the same, so stop here.
        stopUploading();
        if (!handleSignedOut(error)) {
          toast(row.note, { kind: "error" });
        }
      }
      return false;
    }
  }
}

// Whether a failed upload is worth another try: the connection dropped, the
// server was busy, or the file didn't arrive in one piece.
function canTryAgain(error) {
  if (error instanceof Mp3Error || error.code === "not_ready") {
    return false;
  }
  if (["not_uploaded", "bad_size", "storage"].includes(error.code)) {
    return true;
  }
  return error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;
}

// Sends one file: an address from our API, the MP3 to that address, then the
// details to our API. Returns what the server saved.
async function sendFile(row, levels) {
  row.note = "";
  const signed = await call("POST", API_PATH, { action: "sign", track_id: row.trackId }, { auth: true, timeout: 30000 });
  checkStopped();
  await putFile(signed.upload_url, row);
  row.note = "Nearly there";
  refreshFiles();
  const answer = await call(
    "POST",
    API_PATH,
    {
      action: "save",
      track_id: row.trackId,
      path: signed.path,
      bytes: row.file.size,
      duration_ms: row.sound.durationMilliseconds,
      offsets: row.sound.offsets,
      levels,
    },
    { auth: true, timeout: 60000 },
  );
  return answer.file;
}

// PUTs the MP3 to the upload address, which already holds its own permission.
// Nothing of ours goes along: no session token, no cookies. XMLHttpRequest is
// used because fetch can't say how much has been sent.
function putFile(uploadUrl, row) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    // An error in the shape the rest of this file expects.
    const fail = (status, message) => {
      const error = new Error(message);
      error.status = status;
      error.code = "storage";
      reject(error);
    };
    activeRequests.add(request);
    request.open("PUT", uploadUrl);
    request.timeout = LONGEST_UPLOAD_MILLISECONDS;
    request.setRequestHeader("Content-Type", "audio/mpeg");
    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }
      const progress = Math.floor((event.loaded / event.total) * 100);
      if (progress !== row.progress) {
        row.progress = progress;
        refreshFiles();
      }
    });
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        fail(request.status, "The file store didn't take this one.");
      }
    });
    request.addEventListener("error", () => {
      fail(0, "We lost the connection.");
    });
    request.addEventListener("timeout", () => {
      fail(0, "This one took too long.");
    });
    request.addEventListener("abort", () => {
      reject(new StoppedError());
    });
    request.addEventListener("loadend", () => {
      activeRequests.delete(request);
    });
    request.send(row.file);
  });
}

// How loud each second of the file is, for the server to skip quiet parts.
// An empty list when the browser can't play the file: the game copes. One
// file at a time, because a decoded track takes a lot of memory.
function measureLoudness(buffer, count) {
  const measure = async () => {
    try {
      const audioContext = new OfflineAudioContext(1, 1, LOUDNESS_SAMPLE_RATE);
      const decoded = await audioContext.decodeAudioData(buffer);
      const channels = Array.from({ length: decoded.numberOfChannels }, (unused, index) => {
        return decoded.getChannelData(index);
      });
      return loudnessLevels(channels, decoded.sampleRate, count);
    } catch {
      return [];
    }
  };
  const result = loudnessQueue.then(measure);
  loudnessQueue = result;
  return result;
}

// ---------------------------------------------------------------- events

// The row a button belongs to.
function rowOfButton(button) {
  return rows.find((row) => {
    return String(row.id) === button.dataset.row;
  });
}

// Moves the focus to a row's button after the row was drawn again.
function focusRowButton(row) {
  const button = root.querySelector(`tr[data-row="${row.id}"] button`);
  if (button !== null) {
    button.focus();
  }
}

// Every click on the page. Buttons say what they do in data-upload-action.
async function onClick(event) {
  const button = event.target.closest("[data-upload-action]");
  if (!button) {
    return;
  }
  const row = rowOfButton(button);
  switch (button.dataset.uploadAction) {
    case "choose-files":
      find('[data-part="file-input"]').click();
      return;
    case "choose-folder":
      find('[data-part="folder-input"]').click();
      return;
    case "pick": {
      const trackId = await pickTrack(row);
      if (trackId !== null) {
        row.trackId = trackId;
        row.isPicked = true;
        row.isLeftOut = false;
        row.stage = "waiting";
        row.note = "";
        refreshFiles();
        focusRowButton(row);
      }
      return;
    }
    case "leave-out":
    case "put-back":
      row.isLeftOut = button.dataset.uploadAction === "leave-out";
      refreshFiles();
      focusRowButton(row);
      return;
    case "upload":
      if (uploadedFiles === null) {
        toast("We need to know what's uploaded first. Give it a second.", { kind: "info" });
        await loadUploadedFiles();
        return;
      }
      await uploadAll();
      return;
    case "stop":
      stopUploading();
      refreshFiles();
      return;
    case "clear":
      rows = [];
      addedNote = "";
      refresh();
      return;
    case "copy-differences":
      if (await copyText(differencesReport(composerDifferences()))) {
        toast("Copied. Paste it wherever you like.", { kind: "ok" });
      } else {
        toast("Your browser wouldn't let us copy that.", { kind: "error" });
      }
      return;
    case "reload":
      await loadUploadedFiles();
      return;
    case "remove":
      await removeTrack(button.dataset.track);
      return;
  }
}

// Files were chosen, or the "Replace" box was ticked.
function onChange(event) {
  const part = event.target.dataset.part;
  if (part === "file-input" || part === "folder-input") {
    const chosen = chosenFiles(event.target);
    event.target.value = ""; // so the same files can be chosen again
    addFiles(chosen);
  } else if (part === "replace") {
    shouldReplace = event.target.checked;
    refreshFiles();
  }
}

// Takes one track off the server, after asking.
async function removeTrack(trackId) {
  const track = trackById(trackId);
  const isCertain = await confirmDialog(`Remove ${track.title}?`, "The game won't play it any more, until you upload it again.", "Remove");
  if (!isCertain) {
    return;
  }
  try {
    await call("DELETE", `${API_PATH}?track_id=${encodeURIComponent(trackId)}`, undefined, { auth: true });
    changeUploadedFile(trackId, null);
    refresh();
    toast(`${track.title} is gone.`, { kind: "ok" });
  } catch (error) {
    if (!handleSignedOut(error)) {
      toast(errorText(error), { kind: "error" });
      await loadUploadedFiles();
    }
  }
}
