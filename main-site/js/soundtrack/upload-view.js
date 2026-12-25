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
//
// A file can also bring something the list doesn't have: another composer on
// a song, or a song of its own. The person sees what the file says and adds
// it with a press (nothing is added by itself, because tags are often wrong).
// The server keeps the additions and match.js puts them in the list.

import { call, errorText } from "../api.js";
import { closeModal, copyText, escapeHtml, hydrateIcons, openModal, toast } from "../ui.js";
import { QUESTIONS } from "../games/soundtrack.js";
import { placesOfTrack } from "../games/soundtrack-places.js";
import { ALBUM_LINKS } from "./album-links.js";
import { FIRST_YEARS, LONGEST_COMPOSER_NAME, LONGEST_RELEASE_NAME, LONGEST_TITLE, NO_ADDITIONS } from "../games/soundtrack-additions.js";
import { loudnessLevels, Mp3Error, readMp3 } from "./mp3.js";
import {
  allReleases,
  allTracks,
  clockText,
  compareComposers,
  composerById,
  composersInText,
  differencesReport,
  differenceText,
  foldText,
  matchFile,
  newSongFrom,
  releaseBySlug,
  trackById,
  useAdditions,
} from "./match.js";

const API_PATH = "/api/admin/soundtrack";
const STYLE_PATH = "/css/soundtrack-admin.css";
const PICKER_ID = "soundtrackPicker";
const NEW_SONG_ID = "soundtrackNewSong";
// What the picker answers when the track isn't in it.
const NOT_LISTED = "not listed";
// The value of "a new release" in the new song form.
const NEW_RELEASE = "+";
const BUSY_TEXT = "Hold on, we're still changing the list. Try again in a second.";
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
//   ignoredNames        composers in its tags the person doesn't want to hear about
let rows = [];
let nextRowId = 1;
let uploadedFiles = null; // track id -> what the server has, null while unknown
// Every upload and removal so far, as { trackId, file } (file null when the
// track was removed), so a list asked for before one of them still counts it.
let uploadedChanges = [];
// What was added to the list, as the server gives it, or null while we don't
// know or the database has no place for it (then nothing can be added).
let additions = null;
let additionsChanges = 0; // counts the changes, so an older answer isn't used
let isChangingList = false; // an addition is on its way to the server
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
  const releaseName = releaseBySlug(track.release).name;
  if (track.number === null) {
    return releaseName;
  }
  const hasSeveralDiscs = allTracks().some((other) => {
    return other.release === track.release && other.disc !== track.disc;
  });
  let discText = "";
  if (hasSeveralDiscs) {
    discText = `disc ${track.disc}, `;
  }
  return `${releaseName}, ${discText}track ${track.number}`;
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
  additions = null;
  useAdditions(NO_ADDITIONS);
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
// is on its way, so whatever changed since we asked is put in again. isRecheck:
// only looks again after a problem the person was told about already, so it
// doesn't keep them waiting long or say so when it fails.
async function loadUploadedFiles({ isRecheck = false } = {}) {
  const page = root;
  let timeout = 30000;
  if (isRecheck) {
    timeout = 6000;
  }
  const changesBefore = uploadedChanges.length;
  const additionsBefore = additionsChanges;
  try {
    const answer = await call("GET", API_PATH, undefined, { auth: true, timeout: timeout });
    if (root !== page) {
      return; // signed out in the meantime
    }
    uploadedFiles = new Map(
      answer.files.map((file) => {
        return [file.track_id, file];
      }),
    );
    for (const change of uploadedChanges.slice(changesBefore)) {
      applyUploadedChange(change.trackId, change.file);
    }
    if (additionsChanges === additionsBefore) {
      takeAdditions(answer.additions);
    }
    loadError = "";
  } catch (error) {
    if (root !== page || handleSignedOut(error)) {
      return;
    }
    if (!isRecheck || uploadedFiles === null) {
      loadError = errorText(error, "You need to be online to see what's uploaded.");
    }
  }
  refresh();
}

// Takes in what the server says was added, and looks again at the files that
// had no track, or whose track has just gone.
function takeAdditions(newAdditions) {
  additions = newAdditions;
  additionsChanges += 1;
  if (additions === null) {
    useAdditions(NO_ADDITIONS);
  } else {
    useAdditions(additions);
  }
  for (const row of rows) {
    if (row.sound === null) {
      continue;
    }
    if (row.trackId !== null && trackById(row.trackId) === null) {
      row.trackId = null;
      row.isPicked = false;
      row.stage = "waiting";
    }
    if (row.trackId === null) {
      matchRow(row);
    }
  }
}

// Works out which track a file that has been read is.
function matchRow(row) {
  row.match = matchFile({ path: row.path, tags: row.sound.tags, seconds: row.sound.durationMilliseconds / 1000 });
  row.trackId = row.match.trackId;
}

// An empty list for every release, filled in by refreshReleases().
// openAttribute is "open" for lists that start unfolded, else "".
function releaseListsHtml(openAttribute) {
  return allReleases().map((release) => {
    return `<details data-release="${release.slug}" ${openAttribute}><summary></summary>${albumLinksHtml(release)}<ul class="soundtrack-track-list"></ul></details>`;
  }).join("");
}

// The line in a release's list that says where its album is online. Nothing
// for a release the admin added.
function albumLinksHtml(release) {
  if (!Object.hasOwn(ALBUM_LINKS, release.slug)) {
    return "";
  }
  const links = ALBUM_LINKS[release.slug];
  if (links === null) {
    return `<p class="soundtrack-album-links muted">This one isn't on Spotify or YouTube Music.</p>`;
  }
  const linkHtml = (address, name) => {
    if (address === undefined) {
      return "";
    }
    return `<a href="${address}" target="_blank" rel="noopener noreferrer">${name}<span class="visually-hidden">, ${escapeHtml(release.name)}, opens in a new tab</span></a>`;
  };
  return `<p class="soundtrack-album-links"><span class="muted">Album on</span> ${linkHtml(links.spotify, "Spotify")} ${linkHtml(links.youtubeMusic, "YouTube Music")} ${linkHtml(links.appleMusic, "Apple Music")} ${linkHtml(links.amazon, "Amazon")}</p>`;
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
        <p class="hint muted">Only MP3s, up to 40 MB each. Players only get to hear a few seconds at a time, except for the background music, which plays in full: orbit music in Destinillion, and each place's own music at its pond in Fishing.</p>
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
      <h3 class="panel-head" data-part="uploaded-heading" tabindex="-1">What's uploaded</h3>
      <div class="panel-body">
        <div data-part="uploaded-summary"></div>
        <div class="soundtrack-releases" data-part="uploaded-releases"></div>
        <details class="soundtrack-others" data-part="others">
          <summary>See the songs that aren't uploaded</summary>
          <div class="soundtrack-releases" data-part="other-releases"></div>
        </details>
      </div>
    </section>
    <section class="panel" data-part="additions-panel" hidden>
      <h3 class="panel-head" data-part="additions-heading" tabindex="-1">What you've added to the list</h3>
      <div class="panel-body" data-part="additions"></div>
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
  refreshAdditions();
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
    let newSongButtonHtml = "";
    if (canChange && additions !== null) {
      newSongButtonHtml = `<button class="btn small" type="button" data-upload-action="new-song" data-row="${row.id}">Add as a new song<span class="visually-hidden">, ${escapeHtml(row.path)}</span></button>`;
    }
    return `${changeButtonHtml}${newSongButtonHtml}`;
  }
  const track = trackById(row.trackId);
  return `<span class="soundtrack-name">${escapeHtml(track.title)}</span><span class="soundtrack-small muted">${escapeHtml(trackPlaceText(track))}</span>${composerNoteHtml(row, track)}${changeButtonHtml}`;
}

// What a file's composer tags say that our list doesn't:
// { difference, extra }, extra being the names nobody has decided on yet. Null
// when there is nothing (left) to say.
function openDifference(row) {
  const difference = compareComposers(trackById(row.trackId), row.sound.tags);
  if (difference === null) {
    return null;
  }
  const extra = difference.extra.filter((name) => {
    return !row.ignoredNames.includes(name);
  });
  if (extra.length === 0 && row.ignoredNames.length > 0) {
    return null; // the person had a look and moved on
  }
  return { difference, extra };
}

// A button that adds or ignores a name on a row's track.
function nameButtonHtml(row, action, name, label, look) {
  let disabledAttribute = "";
  if (isUploading || isChangingList) {
    disabledAttribute = "disabled";
  }
  return `<button class="btn small ${look}" type="button" data-upload-action="${action}" data-row="${row.id}" data-name="${escapeHtml(name)}" ${disabledAttribute}>${label}</button>`;
}

// The question about one name the file has and our list doesn't.
function extraNameHtml(row, track, name) {
  const [person] = composersInText(name);
  const isLookalikeThere =
    person.lookalike !== null &&
    track.composers.some((composerId) => {
      return composerNameOf(composerId) === person.lookalike;
    });
  let text = `The file also names <strong>${escapeHtml(name)}</strong>.`;
  let buttons = nameButtonHtml(row, "add-composer", name, `Add ${escapeHtml(name)}`, "");
  if (isLookalikeThere) {
    text += ` That looks like a slip for ${escapeHtml(person.lookalike)}, who's on this song already.`;
    buttons = nameButtonHtml(row, "add-composer", name, "Add anyway", "btn-quiet");
  } else if (person.lookalike !== null) {
    text += ` Is that ${escapeHtml(person.lookalike)}?`;
    buttons = `${nameButtonHtml(row, "add-composer", person.lookalike, `Yes, add ${escapeHtml(person.lookalike)}`, "")}${nameButtonHtml(row, "add-composer", name, `No, add ${escapeHtml(name)}`, "btn-quiet")}`;
  } else if (person.isNew) {
    text += " They're new to the game.";
  }
  return `<div class="soundtrack-credit"><span class="soundtrack-small">${text}</span><div class="row">${buttons}${nameButtonHtml(row, "ignore-composer", name, `Ignore<span class="visually-hidden"> ${escapeHtml(name)}</span>`, "btn-quiet")}</div></div>`;
}

// The composer notes under a file's track.
function composerNoteHtml(row, track) {
  const open = openDifference(row);
  if (open === null) {
    return "";
  }
  if (additions === null) {
    return `<span class="soundtrack-small soundtrack-difference">${escapeHtml(differenceText(open.difference))}</span>`;
  }
  let html = open.extra
    .map((name) => {
      return extraNameHtml(row, track, name);
    })
    .join("");
  const remarks = [];
  if (open.difference.missing.length > 0) {
    remarks.push(`The file doesn't name ${open.difference.missing.join(", ")}, but our list does.`);
  }
  if (open.difference.source === "artist") {
    remarks.push("This is from the artist tag, because there's no composer tag, so don't trust it too much.");
  }
  if (remarks.length > 0) {
    html += `<span class="soundtrack-small muted">${escapeHtml(remarks.join(" "))}</span>`;
  }
  return html;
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
  if (uploadCount === 0 || isReading || isChangingList) {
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
    const open = openDifference(row);
    if (open !== null) {
      entries.push({ path: row.path, trackId: row.trackId, difference: open.difference });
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
  let advice = "You can add the names below, or ignore them. Tags are often wrong and the game goes by our list, so only add the ones you're sure of.";
  if (additions === null) {
    advice = "You can still upload them. The game goes by our list, so it's worth finding out who's right.";
  }
  return `
    <div class="banner soundtrack-differences">
      <span>${text} ${advice}</span>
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
  find('[data-part="others"]').hidden = hasNoList || uploadedFiles.size >= allTracks().length;
  if (hasNoList) {
    return;
  }
  // These only draw again when a release was added or taken out.
  setHtml(find('[data-part="uploaded-releases"]'), releaseListsHtml("open"));
  setHtml(find('[data-part="other-releases"]'), releaseListsHtml(""));
  for (const release of allReleases()) {
    const tracks = allTracks().filter((track) => {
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
    return `No songs yet. The game opens once you've ticked ${QUESTIONS}.`;
  }
  const uploadedText = `<strong>${countText(count, "song")} uploaded.</strong>`;
  // Before migration 018 there are no ticks, and every song is in the game.
  const files = [...uploadedFiles.values()];
  const inGameCount = files.filter((file) => {
    return file.is_in_game !== false;
  }).length;
  const hasTicks = files.some((file) => {
    return typeof file.is_in_game === "boolean";
  });
  if (count < QUESTIONS) {
    return `${uploadedText} The game opens once you've ticked ${QUESTIONS}.`;
  }
  if (inGameCount < QUESTIONS) {
    return `${uploadedText} Only ${inGameCount} ticked, and the game needs ${QUESTIONS}, so it's closed until you tick more.`;
  }
  if (!hasTicks) {
    return `${uploadedText} The game picks from these.`;
  }
  return `${uploadedText} The game picks from the ${inGameCount} you've ticked. New songs start unticked, and unticked ones still play as background music.`;
}

// Fills one release's part of a list, and hides it when it has no songs.
function refreshRelease(listName, release, tracks) {
  const details = find(`[data-part="${listName}"] [data-release="${release.slug}"]`);
  details.hidden = tracks.length === 0;
  setHtml(details.querySelector("summary"), `${escapeHtml(release.name)}, ${countText(tracks.length, "song")}`);
  setHtml(details.querySelector("ul"), tracks.map(trackLineHtml).join(""));
}

// One track in either list, with its tags. One that's uploaded has its length,
// size, a tick for whether the game asks about it, and a button to take it out
// again after them, at the far right. No tick before migration 018.
function trackLineHtml(track) {
  const file = uploadedFiles.get(track.id);
  let stateHtml = "";
  let lineClass = "";
  if (file !== undefined) {
    let tickHtml = "";
    if (typeof file.is_in_game === "boolean") {
      let checkedAttribute = "";
      if (file.is_in_game) {
        checkedAttribute = "checked";
      } else {
        lineClass = "is-left-out";
      }
      tickHtml = `<label class="soundtrack-tick" title="Use it in the Soundtrack game"><input type="checkbox" data-in-game="${track.id}" ${checkedAttribute} aria-label="Use ${escapeHtml(track.title)} in the Soundtrack game"></label>`;
    }
    stateHtml = `<span class="soundtrack-length muted">${clockText(file.duration_ms / 1000)}</span>
      <span class="soundtrack-size muted">${sizeText(file.bytes)}</span>
      ${tickHtml}
      <button class="icon-btn small" type="button" data-upload-action="remove" data-track="${track.id}" aria-label="Remove ${escapeHtml(track.title)}">${icon("trash")}</button>`;
  }
  let numberText = "";
  if (track.number !== null) {
    numberText = String(track.number);
    if (track.disc > 1) {
      numberText = `${track.disc}-${track.number}`;
    }
  }
  return `<li class="${lineClass}"><span class="soundtrack-number muted">${numberText}</span><span class="soundtrack-name">${escapeHtml(track.title)}</span>${placeTagsHtml(track)}${stateHtml}</li>`;
}

// The tags at the end of a track's line that say where in the games it plays.
function placeTagsHtml(track) {
  const found = placesOfTrack(track.id);
  if (found === null) {
    return `<span class="soundtrack-places"><span class="soundtrack-place is-unknown">Not sure where</span></span>`;
  }
  const tags = found.places.map((place) => {
    if (found.isSure) {
      return `<span class="soundtrack-place">${escapeHtml(place)}</span>`;
    }
    return `<span class="soundtrack-place is-guess" title="Probably, but we couldn't confirm it">Probably ${escapeHtml(place)}</span>`;
  });
  return `<span class="soundtrack-places"><span class="visually-hidden">Plays in: </span>${tags.join("")}</span>`;
}

// A release with its year, when it has one: "Lightfall (2023)".
function releaseText(release) {
  if (release.year === null) {
    return release.name;
  }
  return `${release.name} (${release.year})`;
}

// The songs and composers that were added, each with a button that takes it
// back. Says what is missing when the database has no place for them.
function refreshAdditions() {
  const panel = find('[data-part="additions-panel"]');
  if (uploadedFiles === null) {
    panel.hidden = true;
    return;
  }
  if (additions === null) {
    panel.hidden = false;
    setHtml(find('[data-part="additions"]'), `<p class="muted">You can't add new songs or composers yet. Run migration 017 on the database first.</p>`);
    return;
  }
  let disabledAttribute = "";
  if (isUploading || isChangingList) {
    disabledAttribute = "disabled";
  }
  const songLines = additions.tracks
    .map((addition) => {
      return trackById(addition.id);
    })
    .filter((track) => {
      return track !== null;
    })
    .map((track) => {
      const release = releaseBySlug(track.release);
      const composers = track.composers.map(composerNameOf).join(", ");
      return `<li><span class="soundtrack-name">${escapeHtml(track.title)}<span class="soundtrack-small muted">New song, ${escapeHtml(releaseText(release))}, by ${escapeHtml(composers)}</span></span>
        <button class="icon-btn small" type="button" data-upload-action="remove-song" data-track="${track.id}" aria-label="Take ${escapeHtml(track.title)} off the list" ${disabledAttribute}>${icon("trash")}</button></li>`;
    });
  const creditLines = additions.credits
    .filter((credit) => {
      return trackById(credit.track_id) !== null;
    })
    .map((credit) => {
      const track = trackById(credit.track_id);
      const name = composerNameOf(credit.composer);
      return `<li><span class="soundtrack-name">${escapeHtml(name)}<span class="soundtrack-small muted">Composer on ${escapeHtml(track.title)}, ${escapeHtml(releaseBySlug(track.release).name)}</span></span>
        <button class="icon-btn small" type="button" data-upload-action="remove-credit" data-track="${track.id}" data-composer="${credit.composer}" aria-label="Take ${escapeHtml(name)} off ${escapeHtml(track.title)}" ${disabledAttribute}>${icon("trash")}</button></li>`;
    });
  const lines = [...songLines, ...creditLines];
  panel.hidden = lines.length === 0;
  setHtml(find('[data-part="additions"]'), `<ul class="soundtrack-track-list soundtrack-additions">${lines.join("")}</ul>`);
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
      ignoredNames: [],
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
      row.sound = readMp3(bytes);
      matchRow(row);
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
      <button class="btn soundtrack-not-listed" type="button" data-picker="not-listed">${icon("plus")} It's not here, add it as a new song</button>
    </div>`;
  document.body.appendChild(picker);
  hydrateIcons(picker);
  return picker;
}

// Opens the picker for a row. Resolves to a track id, to NOT_LISTED, or to
// null when it is closed without a choice.
function pickTrack(row) {
  const picker = ensurePicker();
  const searchInput = picker.querySelector('[data-picker="search"]');
  const countLine = picker.querySelector('[data-picker="count"]');
  const list = picker.querySelector('[data-picker="list"]');
  const notListedButton = picker.querySelector('[data-picker="not-listed"]');
  notListedButton.hidden = additions === null;
  const seconds = row.sound.durationMilliseconds / 1000;
  picker.querySelector('[data-picker="file"]').textContent = `${row.path.split("/").pop()} (${clockText(seconds)})`;
  searchInput.value = "";

  // One of them may have been taken off the list since.
  const guesses = row.match.suggestions.map(trackById).filter((track) => {
    return track !== null;
  });

  // Redraws the list: our best guesses, or whatever the search finds.
  function draw() {
    const searchWords = foldText(searchInput.value).split(" ").filter(Boolean);
    let tracks = allTracks();
    if (searchWords.length > 0) {
      tracks = allTracks().filter((track) => {
        const searchable = `${foldText(track.title)} ${foldText(releaseBySlug(track.release).name)}`;
        return searchWords.every((word) => {
          return searchable.includes(word);
        });
      });
      countLine.textContent = countText(tracks.length, "track");
    } else if (guesses.length > 0) {
      tracks = guesses;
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
      notListedButton.onclick = null;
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
    notListedButton.onclick = () => {
      finish(NOT_LISTED);
    };
    draw();
    openModal(PICKER_ID);
    searchInput.focus();
  });
}

// ---------------------------------------------------------------- adding to the list

// The name of a composer id on the list, or the id when it is gone.
function composerNameOf(composerId) {
  const composer = composerById(composerId);
  if (composer === null) {
    return composerId;
  }
  return composer.name;
}

// Tells the person what went wrong, in the corner of the page.
function toastError(message) {
  toast(message, { kind: "error" });
}

// Asks the server to change what was added, and takes in the answer. Returns
// the answer, or null when it didn't work (the person has been told, with
// showProblem). Only one change at a time, and none while files are on their
// way. After an error the list is asked for again: the change may have been
// made and only its answer lost, or somebody else may have made it.
async function changeList(run, showProblem = toastError) {
  if (isUploading) {
    toast("Hold on until this upload is done, then try again.", { kind: "info" });
    return null;
  }
  if (isChangingList) {
    toast(BUSY_TEXT, { kind: "info" });
    return null;
  }
  isChangingList = true;
  refresh();
  const page = root;
  let answer = null;
  try {
    answer = await run();
  } catch (error) {
    // Nothing to say or redraw when they signed out in the meantime.
    if (root === page && !handleSignedOut(error)) {
      showProblem(errorText(error, "We lost the connection. Check the list before you try again, in case it went through."));
      await loadUploadedFiles({ isRecheck: true });
    }
  }
  isChangingList = false;
  if (root !== page) {
    return null;
  }
  if (answer !== null) {
    takeAdditions(answer.additions);
  }
  refresh();
  return answer;
}

// Puts one more composer on a row's track.
async function addComposer(row, name) {
  const track = trackById(row.trackId);
  const answer = await changeList(() => {
    return call("POST", API_PATH, { action: "add-credit", track_id: track.id, name: name }, { auth: true });
  });
  if (answer !== null) {
    toast(`${name} is on ${track.title} now.`, { kind: "ok" });
  }
  if (isFocusLost()) {
    focusRowButton(row);
  }
}

// Takes back a composer that was added to a track.
async function takeBackComposer(trackId, composerId) {
  const name = composerNameOf(composerId);
  const answer = await changeList(() => {
    const query = new URLSearchParams({ credit_track: trackId, composer: composerId });
    return call("DELETE", `${API_PATH}?${query}`, undefined, { auth: true });
  });
  if (answer !== null) {
    toast(`${name} is off ${trackById(trackId).title} again.`, { kind: "ok" });
  }
  focusAdditions();
}

// Takes a song that was added off the list, after asking.
async function takeBackSong(trackId) {
  const { title } = trackById(trackId);
  const isCertain = await confirmDialog(`Take ${title} off the list?`, "If its MP3 is uploaded, that goes too. Games that were already played keep it.", "Take it off");
  if (!isCertain) {
    return;
  }
  const answer = await changeList(() => {
    return call("DELETE", `${API_PATH}?added_track=${encodeURIComponent(trackId)}`, undefined, { auth: true });
  });
  if (answer !== null) {
    changeUploadedFile(trackId, null);
    refresh();
    toast(`${title} is gone.`, { kind: "ok" });
  }
  focusAdditions();
}

// Moves the focus back to the list of additions after its buttons were drawn
// again. To the heading: on the next button, a second press of Enter would
// take back something else.
function focusAdditions() {
  if (root === null || !isFocusLost()) {
    return;
  }
  if (find('[data-part="additions-panel"]').hidden) {
    find('[data-part="uploaded-heading"]').focus();
  } else {
    find('[data-part="additions-heading"]').focus();
  }
}

// The row the new song window was opened for last.
let newSongRow = null;

// Builds the new song window the first time it is needed.
function ensureNewSongForm() {
  let backdrop = document.getElementById(NEW_SONG_ID);
  if (backdrop) {
    return backdrop;
  }
  const nextYear = new Date().getFullYear() + 1;
  backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop hidden";
  backdrop.id = NEW_SONG_ID;
  backdrop.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="soundtrackNewSongTitle">
      <div class="modal-head">
        <h2 id="soundtrackNewSongTitle">Add a new song</h2>
        <button class="icon-btn small" type="button" data-close-modal="${NEW_SONG_ID}" aria-label="Close">${icon("close")}</button>
      </div>
      <form class="stack soundtrack-new-song" novalidate>
        <p class="soundtrack-picker-file" data-song="file"></p>
        <p class="muted">This is what the file says about itself. Check it and fill in what's missing before you add it, because these are the answers players get marked on.</p>
        <label class="field-label" for="stSongTitle">Title</label>
        <input class="field" id="stSongTitle" name="title" maxlength="${LONGEST_TITLE}" autocomplete="off">
        <label class="field-label" for="stSongRelease">Which release is it from?</label>
        <select class="field" id="stSongRelease" name="release"></select>
        <fieldset class="stack soundtrack-new-release" data-song="new-release">
          <legend class="field-label">The new release</legend>
          <label class="field-label" for="stReleaseName">Name</label>
          <input class="field" id="stReleaseName" name="release_name" maxlength="${LONGEST_RELEASE_NAME}" autocomplete="off">
          <label class="field-label" for="stReleaseGame">Game</label>
          <select class="field" id="stReleaseGame" name="release_game"><option value="d2">Destiny 2</option><option value="d1">Destiny 1</option></select>
          <label class="field-label" for="stReleaseYear">Year its soundtrack came out</label>
          <input class="field" id="stReleaseYear" name="release_year" type="text" inputmode="numeric" maxlength="8" data-latest="${nextYear}" autocomplete="off" aria-describedby="stReleaseYearHint">
          <p class="hint muted" id="stReleaseYearHint">Leave this empty if there isn't a clear year, and the game won't ask for it.</p>
        </fieldset>
        <label class="field-label" for="stSongComposers">Composers, with commas between them</label>
        <textarea class="field" id="stSongComposers" name="composers" rows="2" aria-describedby="stSongPeople"></textarea>
        <p class="hint muted" id="stSongPeople" data-song="people" role="status"></p>
        <p class="form-error" data-song="error" role="alert" hidden></p>
        <button class="btn btn-primary" type="submit">${icon("plus")} Add this song</button>
      </form>
    </div>`;
  backdrop.addEventListener("modalclosed", () => {
    if (isFocusLost()) {
      focusRowButton(newSongRow); // the button that opened it was redrawn
    }
  });
  document.body.appendChild(backdrop);
  hydrateIcons(backdrop);
  return backdrop;
}

// Says who of the typed composers we know, who is new, and who may be a slip.
function peopleText(people) {
  if (people.length === 0) {
    return "Nobody yet. Every song needs at least one.";
  }
  const namesOf = (isNew) => {
    return people
      .filter((person) => {
        return person.isNew === isNew;
      })
      .map((person) => {
        return person.name;
      })
      .join(", ");
  };
  const sentences = [];
  if (namesOf(false) !== "") {
    sentences.push(`In the game already: ${namesOf(false)}.`);
  }
  if (namesOf(true) !== "") {
    sentences.push(`New: ${namesOf(true)}.`);
  }
  for (const person of people) {
    if (person.lookalike !== null) {
      sentences.push(`${person.name} looks a lot like ${person.lookalike}. If that's who it is, change the name.`);
    }
  }
  return sentences.join(" ");
}

// What is wrong with the filled in form, or "".
function newSongProblem(fields, people) {
  if (fields.title.value.trim() === "") {
    return "Give the song a title.";
  }
  if (fields.release.value === "") {
    return "Choose which release the song is from.";
  }
  if (fields.release.value === NEW_RELEASE) {
    if (fields.release_name.value.trim() === "") {
      return "Give the new release a name.";
    }
    const year = yearIn(fields);
    const firstYear = FIRST_YEARS[fields.release_game.value];
    if (year !== null && (!Number.isInteger(year) || year < firstYear || year > Number(fields.release_year.dataset.latest))) {
      return `The year has to be between ${firstYear} and ${fields.release_year.dataset.latest} for that game.`;
    }
  }
  if (people.length === 0) {
    return "Add at least one composer.";
  }
  const longName = people.find((person) => {
    return person.name.length > LONGEST_COMPOSER_NAME;
  });
  if (longName !== undefined) {
    return `"${longName.name.slice(0, 30)}..." is too long for a name. Are there commas between the composers?`;
  }
  return "";
}

// The year in the new song form: null when it was left empty, NaN when it is no
// number. (The box isn't type="number": such a box never says where its cursor
// is, which js/smooth-caret.js needs.)
function yearIn(fields) {
  const text = fields.release_year.value.trim();
  if (text === "") {
    return null;
  }
  if (!/^\d+$/.test(text)) {
    return Number.NaN;
  }
  return Number(text);
}

// Where a release goes in a list by year. One without a year goes last.
function sortYear(release) {
  if (release.year === null) {
    return 0;
  }
  return release.year;
}

// Opens the new song window for a row, filled in with what the file says.
// When the song is added the row becomes that song. There is one window for
// every row, so it waits for a song that is still being added.
function openNewSong(row) {
  if (isChangingList) {
    toast(BUSY_TEXT, { kind: "info" });
    return;
  }
  const backdrop = ensureNewSongForm();
  newSongRow = row;
  const form = backdrop.querySelector("form");
  const fields = form.elements;
  const newReleaseFields = backdrop.querySelector('[data-song="new-release"]');
  const peopleLine = backdrop.querySelector('[data-song="people"]');
  const errorLine = backdrop.querySelector('[data-song="error"]');
  const submitButton = form.querySelector('[type="submit"]');
  const seconds = Math.max(1, Math.round(row.sound.durationMilliseconds / 1000));
  const found = newSongFrom({ path: row.path, tags: row.sound.tags });

  backdrop.querySelector('[data-song="file"]').textContent = `${row.path.split("/").pop()} (${clockText(seconds)})`;
  // Fills in the releases, the newest first, and keeps the one that is chosen.
  const drawReleases = () => {
    const chosen = fields.release.value;
    const newestFirst = [...allReleases()].sort((first, second) => {
      return sortYear(second) - sortYear(first);
    });
    const releaseOptions = newestFirst.map((release) => {
      return `<option value="${release.slug}">${escapeHtml(releaseText(release))}</option>`;
    });
    fields.release.innerHTML = `<option value="">Choose one</option><option value="${NEW_RELEASE}">A new release</option>${releaseOptions.join("")}`;
    fields.release.value = chosen;
    if (fields.release.selectedIndex === -1) {
      fields.release.value = "";
    }
  };
  drawReleases();
  fields.title.value = found.title.slice(0, LONGEST_TITLE);
  fields.release.value = "";
  if (found.release !== null) {
    fields.release.value = found.release;
  } else if (found.releaseName !== "") {
    fields.release.value = NEW_RELEASE;
  }
  fields.release_name.value = found.releaseName.slice(0, LONGEST_RELEASE_NAME);
  fields.release_game.value = found.game;
  fields.release_year.value = "";
  if (found.year !== null) {
    fields.release_year.value = String(found.year);
  }
  fields.composers.value = found.composersText;

  // Shows what goes with the choices so far.
  const draw = () => {
    newReleaseFields.hidden = fields.release.value !== NEW_RELEASE;
    peopleLine.textContent = peopleText(composersInText(fields.composers.value));
  };
  // Shows an error, or takes it away for "".
  const showError = (message) => {
    errorLine.textContent = message;
    errorLine.hidden = message === "";
  };
  // Shows what the server said, wherever the person is looking.
  const showProblem = (message) => {
    if (backdrop.classList.contains("hidden")) {
      toastError(message);
    } else {
      showError(message);
    }
  };
  form.oninput = () => {
    draw();
    showError("");
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const people = composersInText(fields.composers.value);
    const problem = newSongProblem(fields, people);
    showError(problem);
    if (problem !== "") {
      return;
    }
    if (isChangingList) {
      showError(BUSY_TEXT);
      return;
    }
    const song = {
      action: "add-track",
      title: fields.title.value,
      seconds: seconds,
      disc: found.disc,
      number: found.number,
      composers: people.map((person) => {
        return person.name;
      }),
    };
    if (fields.release.value === NEW_RELEASE) {
      song.new_release = { name: fields.release_name.value, game: fields.release_game.value, year: yearIn(fields) };
    } else {
      song.release = fields.release.value;
    }
    submitButton.disabled = true;
    const answer = await changeList(async () => {
      try {
        return await call("POST", API_PATH, song, { auth: true });
      } catch (error) {
        if (error.status === 401) {
          closeModal(NEW_SONG_ID);
        }
        throw error;
      }
    }, showProblem);
    submitButton.disabled = false;
    if (answer === null) {
      drawReleases(); // the list was asked for again
      draw();
      if (isFocusLost()) {
        focusRowButton(row); // they closed the window while it was on its way
      }
      return;
    }
    closeModal(NEW_SONG_ID);
    takeTrack(row, answer.track_id);
    toast(`${trackById(answer.track_id).title} is on the list. Press Upload to add the song itself.`, { kind: "ok" });
  };
  showError("");
  draw();
  openModal(NEW_SONG_ID);
  fields.title.focus();
}

// Makes a row the track the person chose for it.
function takeTrack(row, trackId) {
  row.trackId = trackId;
  row.isPicked = true;
  row.isLeftOut = false;
  row.stage = "waiting";
  row.note = "";
  row.ignoredNames = [];
  refreshFiles();
  focusRowButton(row);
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
  if (isChangingList) {
    toast(BUSY_TEXT, { kind: "info" }); // a file may be about to change track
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
    toast(`All done, ${countText(batch.finished, "file")} uploaded. New songs start unticked, so tick the ones you want in the game.`, { kind: "ok" });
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

// Whether a window is open over the page. The focus belongs in it then.
function isWindowOpen() {
  return document.querySelector(".modal-backdrop:not(.hidden)") !== null;
}

// Whether the button that had the focus is gone, and nothing has it now.
function isFocusLost() {
  return !isWindowOpen() && (document.activeElement === null || document.activeElement === document.body);
}

// Moves the focus to a row's button after the row was drawn again. The one
// that picks a track comes first: it only opens a window, so a second press
// of Enter does no harm.
function focusRowButton(row) {
  if (root === null || isWindowOpen()) {
    return;
  }
  const rowLine = root.querySelector(`tr[data-row="${row.id}"]`);
  if (rowLine === null) {
    return;
  }
  let button = rowLine.querySelector('[data-upload-action="pick"]');
  if (button === null) {
    button = rowLine.querySelector("button");
  }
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
      if (trackId === NOT_LISTED) {
        openNewSong(row);
      } else if (trackId !== null) {
        takeTrack(row, trackId);
      }
      return;
    }
    case "new-song":
      openNewSong(row);
      return;
    case "add-composer":
      await addComposer(row, button.dataset.name);
      return;
    case "ignore-composer":
      row.ignoredNames.push(button.dataset.name);
      refreshFiles();
      focusRowButton(row);
      return;
    case "remove-credit":
      await takeBackComposer(button.dataset.track, button.dataset.composer);
      return;
    case "remove-song":
      await takeBackSong(button.dataset.track);
      return;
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

// Files were chosen, or a box was ticked.
function onChange(event) {
  if (event.target.dataset.inGame !== undefined) {
    setInGame(event.target);
    return;
  }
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

// Says whether the game may ask about a track, as its box was just ticked or
// unticked. The box goes back when the server didn't take it.
async function setInGame(box) {
  const page = root;
  const trackId = box.dataset.inGame;
  const isWanted = box.checked;
  box.disabled = true;
  try {
    const answer = await call("POST", API_PATH, { action: "set-in-game", track_id: trackId, is_in_game: isWanted }, { auth: true });
    if (root !== page) {
      return; // signed out in the meantime
    }
    changeUploadedFile(trackId, answer.file);
  } catch (error) {
    if (root !== page || handleSignedOut(error)) {
      return;
    }
    toast(errorText(error), { kind: "error" });
    box.checked = !isWanted;
  }
  box.disabled = false;
  const hadFocus = document.activeElement === box || document.activeElement === document.body;
  refresh();
  // Drawing the list again makes a new box.
  const newBox = find(`[data-in-game="${trackId}"]`);
  if (hadFocus && newBox !== null) {
    newBox.focus({ preventScroll: true });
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
