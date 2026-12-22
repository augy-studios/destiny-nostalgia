// The Account view (#view-account): sign in, create an account, wait for
// approval, write questions, and for admins approve people and questions and
// upload the soundtrack (js/soundtrack/upload-view.js).
// Everything here needs a connection; playing the site does not need any of it.
//
// How this file is organised:
//   - Module state: the signed-in user, which panel and tab are showing, and
//     the lists loaded from the server.
//   - Render functions: each one returns an HTML string for one part of the
//     view. render() puts the whole view on the page; refreshBody() replaces
//     only the part below the tabs.
//   - Question form: the editor object holds the form's values while it is
//     open, and readForm() copies what is typed back into it.
//   - Event handlers: onClick, onSubmit, onChange and onInput are attached to
//     the view once, in mount(), and work out what was clicked from the
//     data-act and data-form attributes in the HTML.
//
// Exports: mount(container), show(), currentUser().
// Fires document event "dct:session" { detail: { user } } on sign in and out.

import { call, ApiError, errorText, getToken, setToken, clearToken } from "./api.js";
import { escapeHtml, hydrateIcons, openModal, closeModal, toast, relativeTime } from "./ui.js";
import { showPictures } from "./image-blob.js";
import { pickInfobasePage, findInfobasePage, TABLE_LABELS } from "./infobase-picker.js";

const CATEGORIES = {
  location: "Location",
  boss: "Boss",
  lore: "Lore",
  weapon: "Weapon",
  armor: "Armor",
  character: "Character",
  activity: "Activity",
  general: "General",
};
const GAME_LABELS = { d1: "Destiny 1", d2: "Destiny 2" };
const STATUS_LABELS = { pending: "Pending", approved: "Approved", rejected: "Rejected" };
const STATUS_KIND = { pending: "warn", approved: "ok", rejected: "error" };
const OFFLINE_TEXT = "You need to be online to use accounts.";
// Pictures are shrunk so their longest side is at most this many pixels.
const MAX_IMAGE_SIDE_PIXELS = 1600;
// Pictures larger than this many bytes (3 MB) are not uploaded. The server
// takes the picture inside a JSON request, which has a size limit.
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

let root = null;
let user = null; // the signed-in account, or null
let hasCheckedSavedSession = false; // true once the saved session has been checked
let panel = "auth"; // "auth" | "waiting" | "signed-in"
let authTab = "signin"; // "signin" | "register"
let waitingUsername = ""; // username shown on the waiting panel
let section = "questions"; // "questions" | "password" | "admin"
let adminTab = "accounts"; // "accounts" | "review" | "soundtrack"
let soundtrackUpload = null; // the Soundtrack tab's module, loaded when an admin first opens it
let reviewStatus = "pending";
let myQuestions = null; // my questions, or null while not loaded
let adminUsers = null;
let reviewList = null;
let editor = null; // the open question form: { mode, question, image, ... } or null
let loadError = "";

// Returns the signed-in account, or null when nobody is signed in.
export function currentUser() {
  return user;
}

// Icons come from icons.js through data-icon, filled in by hydrateIcons.
function icon(name) {
  return `<span data-icon="${name}" aria-hidden="true"></span>`;
}

// True unless the browser says it is offline.
function isOnline() {
  return navigator.onLine !== false;
}

// Finds one element inside the account view using a CSS selector.
function queryInRoot(selector) {
  return root.querySelector(selector);
}

// True when a value is null or undefined (but not for 0, "" or false).
function isMissing(value) {
  return value === null || value === undefined;
}

// Returns the value, or the fallback when the value is null or undefined.
function valueOrDefault(value, fallbackValue) {
  if (isMissing(value)) {
    return fallbackValue;
  }
  return value;
}

// Returns the text of a label table entry, or the escaped key when the table
// has no entry for it (for example a category added later on the server).
function labelOrEscapedKey(labels, key) {
  const label = labels[key];
  if (isMissing(label)) {
    return escapeHtml(key);
  }
  return label;
}

// Trims the text and returns null when nothing is left.
function trimmedOrNull(text) {
  const trimmedText = text.trim();
  if (!trimmedText) {
    return null;
  }
  return trimmedText;
}

// Trims the text, makes it lowercase, and returns null when nothing is left.
function trimmedLowercaseOrNull(text) {
  const trimmedText = text.trim().toLowerCase();
  if (!trimmedText) {
    return null;
  }
  return trimmedText;
}

// ---------------------------------------------------------------- session

// Remembers who is signed in (or null) and tells the rest of the site, but
// only when the person actually changed.
function setUser(nextUser) {
  let previousId = null;
  if (!isMissing(user)) {
    previousId = valueOrDefault(user.id, null);
  }
  let nextId = null;
  if (!isMissing(nextUser)) {
    nextId = valueOrDefault(nextUser.id, null);
  }
  const hasChanged = previousId !== nextId;
  user = nextUser;
  if (!nextUser) {
    myQuestions = null;
    adminUsers = null;
    reviewList = null;
    editor = null;
    if (soundtrackUpload !== null) {
      soundtrackUpload.forgetSoundtrackUpload();
    }
  }
  if (hasChanged) {
    document.dispatchEvent(new CustomEvent("dct:session", { detail: { user } }));
  }
}

// When the server answers 401 (the saved sign in ran out), signs the person
// out here too and shows the sign in panel. Returns true if it did that.
function signedOutByServer(error) {
  if (error instanceof ApiError && error.status === 401) {
    clearToken();
    setUser(null);
    panel = "auth";
    render();
    toast("You were signed out. Sign in again.", { kind: "info" });
    return true;
  }
  return false;
}

// Checks the saved sign in token with the server (once, when the view is
// mounted, and again if the view is shown while signed out) and picks the
// panel to show: signed in, waiting for approval, or the sign in form.
async function restore() {
  loadError = "";
  if (!getToken()) {
    hasCheckedSavedSession = true;
    panel = "auth";
    return;
  }
  try {
    const response = await call("GET", "/api/auth/me", undefined, { auth: true });
    const signedInUser = response.user;
    setUser(signedInUser);
    if (signedInUser.is_approved) {
      panel = "signed-in";
    } else {
      panel = "waiting";
    }
    waitingUsername = signedInUser.username;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearToken();
      setUser(null);
      panel = "auth";
    } else {
      loadError = errorText(error, OFFLINE_TEXT);
      panel = "auth";
    }
  }
  hasCheckedSavedSession = true;
}

// ---------------------------------------------------------------- mount

// Called once at start up with the element of the account view. Attaches the
// event handlers, then checks the saved session and draws the view.
export function mount(container) {
  root = container;
  container.innerHTML = `<div class="stack"><p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p></div>`;
  container.addEventListener("click", onClick);
  container.addEventListener("submit", onSubmit);
  container.addEventListener("change", onChange);
  container.addEventListener("input", onInput);
  container.addEventListener("picture-error", onPictureError);
  window.addEventListener("online", syncOnlineStatus);
  window.addEventListener("offline", syncOnlineStatus);
  ensureConfirm();
  restore().then(() => {
    render();
    if (panel === "signed-in") {
      loadSection();
    }
  });
}

// Called each time the account view is opened.
export function show() {
  if (!root || !hasCheckedSavedSession) {
    return;
  }
  // Come back to fresh data, unless a form is open and would be lost.
  if (panel === "signed-in" && !editor) {
    loadSection();
  }
  if (panel === "auth" && getToken() && !user) {
    restore().then(render);
  }
}

// A question picture that could not be fetched is swapped for a short note,
// so there is no broken picture icon on the card.
function onPictureError(event) {
  const failedElement = event.target;
  if (!(failedElement instanceof HTMLImageElement)) {
    return;
  }
  const note = document.createElement("p");
  note.className = "muted q-credit";
  note.textContent = "That picture didn't load. Try again in a moment.";
  failedElement.replaceWith(note);
}

// Shows or hides the "needs a connection" banner when the network changes.
function syncOnlineStatus() {
  const banner = queryInRoot("#acctNet");
  if (banner) {
    banner.hidden = isOnline();
  }
}

// ---------------------------------------------------------------- render

// Draws the whole account view: heading, offline banner, any load error, and
// the panel for the current state (sign in, waiting, or signed in).
function render() {
  if (!root) {
    return;
  }
  let body = "";
  if (panel === "waiting") {
    body = waitingHtml();
  } else if (panel === "signed-in" && user) {
    body = signedInHtml();
  } else {
    body = authHtml();
  }

  let offlineHiddenAttribute = "";
  if (isOnline()) {
    offlineHiddenAttribute = "hidden";
  }
  let loadErrorHtml = "";
  if (loadError) {
    loadErrorHtml = `<div class="banner error" role="alert">${escapeHtml(loadError)}</div>`;
  }

  root.innerHTML = `
    <div class="account stack">
      <header class="page-head"><div><p class="section-label">Account</p><h1 class="page-title">Account</h1></div></header>
      <p class="page-sub">For people who write trivia questions. You don't need one to play.</p>
      <div id="acctNet" class="banner warn" role="status" ${offlineHiddenAttribute}>${icon("wifiOff")} ${OFFLINE_TEXT} Playing still works offline.</div>
      ${loadErrorHtml}
      ${body}
    </div>`;
  hydrateIcons(root);
  showPictures(root);
  fillSoundtrackTab();
}

// The card with the "Sign in" and "Create account" tabs and the form that
// belongs to the chosen tab.
function authHtml() {
  const isSignInTab = authTab === "signin";
  let signInTabClass = "";
  let registerTabClass = "";
  if (isSignInTab) {
    signInTabClass = "active";
  } else {
    registerTabClass = "active";
  }
  const isRegisterTab = !isSignInTab;
  let formHtml = "";
  if (isSignInTab) {
    formHtml = signInForm();
  } else {
    formHtml = registerForm();
  }
  return `
    <div class="panel stack account-card account-auth">
      <h3 class="account-title">Account</h3>
      <div class="segmented" role="tablist" aria-label="Sign in or create an account">
        <button type="button" class="mode-btn ${signInTabClass}" role="tab" aria-selected="${isSignInTab}" data-act="auth-tab" data-tab="signin">Sign in</button>
        <button type="button" class="mode-btn ${registerTabClass}" role="tab" aria-selected="${isRegisterTab}" data-act="auth-tab" data-tab="register">Create account</button>
      </div>
      ${formHtml}
      <p class="form-error" id="acctError" role="alert" hidden></p>
    </div>`;
}

// The sign in form.
function signInForm() {
  return `
    <form class="stack" data-form="signin" autocomplete="on">
      <label class="field-label" for="siUser">Username or email</label>
      <input class="field" id="siUser" name="username" autocomplete="username" required maxlength="200">
      <label class="field-label" for="siPass">Password</label>
      <input class="field" id="siPass" name="password" type="password" autocomplete="current-password" required maxlength="200">
      <label class="check-row"><input type="checkbox" name="remember" checked> <span>Remember me for 30 days</span></label>
      <button class="btn btn-primary" type="submit">${icon("login")} Sign in</button>
    </form>`;
}

// The create account form. The email box is type="text" with a pattern, not
// type="email", because an email box never says where its cursor is, which
// js/smooth-caret.js needs. The pattern matches the check in api/auth/register.js.
function registerForm() {
  return `
    <form class="stack" data-form="register" autocomplete="on">
      <label class="field-label" for="rgUser">Username</label>
      <input class="field" id="rgUser" name="username" autocomplete="username" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_]{3,30}" aria-describedby="rgUserHint">
      <p class="hint muted" id="rgUserHint">Use 3 to 30 letters, numbers or underscores. We save it in lowercase.</p>
      <label class="field-label" for="rgName">Display name</label>
      <input class="field" id="rgName" name="display_name" autocomplete="nickname" required maxlength="40">
      <label class="field-label" for="rgEmail">Email</label>
      <input class="field" id="rgEmail" name="email" type="text" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="email" required maxlength="200" pattern="\\s*[^\\s@,\\(\\)]+@[^\\s@,\\(\\).]+(\\.[^\\s@,\\(\\).]+)+\\s*" title="An email address, like name@example.com">
      <label class="field-label" for="rgPass">Password</label>
      <input class="field" id="rgPass" name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="72" aria-describedby="rgPassHint">
      <p class="hint muted" id="rgPassHint">Use at least 10 characters, mixing letters with numbers or symbols. Or just make it 16 characters or longer. <span id="rgStrength"></span></p>
      <button class="btn btn-primary" type="submit">${icon("plus")} Create account</button>
    </form>`;
}

// The panel shown when an account exists but an admin has not approved it yet.
function waitingHtml() {
  let usernameHtml = "";
  if (waitingUsername) {
    usernameHtml = ` <strong>${escapeHtml(waitingUsername)}</strong>`;
  }
  let signOutButtonHtml = "";
  if (user) {
    signOutButtonHtml = `<button class="btn btn-quiet" type="button" data-act="signout">${icon("logout")} Sign out</button>`;
  }
  return `
    <div class="panel stack account-card">
      <h3 class="account-title">Waiting for approval</h3>
      <p>Your account${usernameHtml} is all set up. An admin has to approve it before you can sign in and write questions.</p>
      <p class="muted">Check back later and sign in. There's nothing else you need to do.</p>
      <div class="row">
        <button class="btn" type="button" data-act="back-to-signin">${icon("chevronLeft")} Back to sign in</button>
        ${signOutButtonHtml}
      </div>
    </div>`;
}

// The signed-in view: who you are, the section tabs, and the open section.
// Admins get an extra "Admin" tab.
function signedInHtml() {
  const tabs = [
    ["questions", "My questions"],
    ["password", "Password"],
  ];
  if (user.is_admin) {
    tabs.push(["admin", "Admin"]);
  }

  let adminBadgeHtml = "";
  if (user.is_admin) {
    adminBadgeHtml = `<span class="badge ok">Admin</span>`;
  } else {
    adminBadgeHtml = `<span class="badge">Approved</span>`;
  }

  const tabsHtml = tabs
    .map(([tabId, tabLabel]) => {
      let activeClass = "";
      if (section === tabId) {
        activeClass = "active";
      }
      const isSelected = section === tabId;
      return `<button type="button" class="mode-btn ${activeClass}" role="tab" aria-selected="${isSelected}" data-act="section" data-section="${tabId}">${tabLabel}</button>`;
    })
    .join("");

  return `
    <div class="panel account-head">
      <div class="account-who">
        <span class="account-name">${escapeHtml(user.display_name)}</span>
        <span class="muted">@${escapeHtml(user.username)}</span>
        ${adminBadgeHtml}
      </div>
      <button class="btn btn-quiet small" type="button" data-act="signout">${icon("logout")} Sign out</button>
    </div>
    <div class="segmented" role="tablist" aria-label="Account sections">
      ${tabsHtml}
    </div>
    <div id="acctBody" class="stack">${sectionHtml()}</div>`;
}

// The HTML for whichever section is open. An open question form replaces
// the question list.
function sectionHtml() {
  if (section === "password") {
    return passwordHtml();
  }
  if (section === "admin" && user.is_admin) {
    return adminHtml();
  }
  if (editor) {
    return editorHtml();
  }
  return questionsHtml();
}

// Redraws only the section below the tabs (not the whole view), so the tabs
// and the rest of the page keep their state.
function refreshBody() {
  const body = queryInRoot("#acctBody");
  if (!body) {
    render();
    return;
  }
  body.innerHTML = sectionHtml();
  hydrateIcons(body);
  showPictures(body);
  if (editor) {
    lookUpPickNames();
  }
  fillSoundtrackTab();
}

// Puts the soundtrack upload page into the Soundtrack tab, when that is open.
// Its code is only fetched here, so nobody else ever downloads it. The page
// itself is kept between visits, so an upload goes on in the background.
async function fillSoundtrackTab() {
  const place = queryInRoot("#soundtrackTab");
  if (!place) {
    return;
  }
  try {
    soundtrackUpload = await import("./soundtrack/upload-view.js");
  } catch {
    place.textContent = "This page didn't load. Check your connection and open the tab again.";
    return;
  }
  // The person may have moved on or signed out while it loaded.
  if (place.isConnected && user) {
    await soundtrackUpload.openSoundtrackUpload(place, { confirmDialog, signedOut: signedOutByServer });
  }
}

// Loads the list the open section needs from the server (my questions, all
// accounts, or the review queue), then redraws. A 401 signs the person out;
// other errors show in the error banner.
async function loadSection() {
  if (!user || panel !== "signed-in") {
    return;
  }
  if (section === "admin" && user.is_admin && adminTab === "soundtrack") {
    // The upload page loads its own list. It only needs drawing when an old
    // error is in the way, or when it isn't there yet.
    if (loadError) {
      loadError = "";
      render();
    } else if (!queryInRoot("#soundtrackTab")) {
      refreshBody();
    }
    return;
  }
  try {
    if (section === "questions") {
      const response = await call("GET", "/api/questions/mine", undefined, { auth: true });
      myQuestions = response.questions;
    } else if (section === "admin" && user.is_admin) {
      if (adminTab === "accounts") {
        const response = await call("GET", "/api/admin/users", undefined, { auth: true });
        adminUsers = response.users;
      } else {
        const response = await call("GET", `/api/admin/questions?status=${reviewStatus}`, undefined, { auth: true });
        reviewList = response.questions;
      }
    }
    loadError = "";
  } catch (error) {
    if (signedOutByServer(error)) {
      return;
    }
    loadError = errorText(error, OFFLINE_TEXT);
    render();
    return;
  }
  if (!editor) {
    if (loadError) {
      render();
    } else {
      refreshBody();
    }
  }
}

// ---------------------------------------------------------------- my questions

// The numbered list of answer choices for a question, with the correct one
// marked. When shouldShowNote is true the explanation is added underneath.
function choiceList(question, shouldShowNote) {
  const choicesHtml = question.choices
    .map((choice, choiceIndex) => {
      const isCorrect = choiceIndex === question.answer;
      let correctClass = "";
      let correctMarkHtml = "";
      if (isCorrect) {
        correctClass = "correct";
        correctMarkHtml = `<span class="visually-hidden">Correct answer: </span>${icon("check")} `;
      }
      return `<li class="${correctClass}">${correctMarkHtml}${escapeHtml(choice)}</li>`;
    })
    .join("");

  let explanationHtml = "";
  if (shouldShowNote && question.explanation) {
    explanationHtml = `<p class="muted q-explain">${escapeHtml(question.explanation)}</p>`;
  }
  return `<ol class="q-choices">${choicesHtml}</ol>${explanationHtml}`;
}

// The small chips on a question card: category, games, and the paid content
// the question needs (if any).
function questionMeta(question) {
  const categoryHtml = labelOrEscapedKey(CATEGORIES, question.category);
  const gameChipsHtml = question.games
    .map((gameKey) => {
      return `<span class="chip">${labelOrEscapedKey(GAME_LABELS, gameKey)}</span>`;
    })
    .join("");
  let requiresHtml = "";
  if (question.requires) {
    requiresHtml = `<span class="chip">Needs ${escapeHtml(question.requires)}</span>`;
  }
  return `<span class="chip">${categoryHtml}</span>${gameChipsHtml}${requiresHtml}`;
}

// One question as a card. `actions` is the HTML of the buttons shown at the
// bottom; `extra` is optional HTML shown above them (the review note box).
function questionCard(question, actions, extra = "") {
  const statusKind = valueOrDefault(STATUS_KIND[question.status], "");
  const statusLabel = labelOrEscapedKey(STATUS_LABELS, question.status);

  let imageHtml = "";
  if (question.has_image) {
    imageHtml = `<img class="q-image" data-question-image="${escapeHtml(question.id)}" data-image-version="${escapeHtml(valueOrDefault(question.image_version, ""))}" alt="Screenshot for this question" decoding="async">`;
  }
  let imageCreditHtml = "";
  if (question.image_credit) {
    imageCreditHtml = `<p class="muted q-credit">Image credit: ${escapeHtml(question.image_credit)}</p>`;
  }
  let infobaseHtml = "";
  if (question.infobase_ref) {
    infobaseHtml = `<p class="muted">Info base: ${escapeHtml(question.infobase_ref)}</p>`;
  }
  let reviewNoteHtml = "";
  if (question.review_note) {
    let noteClass = "";
    if (question.status === "rejected") {
      noteClass = "error";
    }
    reviewNoteHtml = `<p class="banner ${noteClass}"><strong>Review note:</strong> ${escapeHtml(question.review_note)}</p>`;
  }

  return `
    <article class="panel q-card" data-id="${question.id}">
      <div class="q-top">
        <span class="badge ${statusKind}">${statusLabel}</span>
        <div class="row q-meta">${questionMeta(question)}</div>
      </div>
      ${imageHtml}
      ${imageCreditHtml}
      <p class="q-prompt">${escapeHtml(question.prompt)}</p>
      ${choiceList(question, true)}
      ${infobaseHtml}
      ${reviewNoteHtml}
      ${extra}
      <div class="row">${actions}</div>
    </article>`;
}

// The "My questions" section: a heading with a "New question" button, then
// one card per question the signed-in person has written.
function questionsHtml() {
  const head = `
    <div class="row account-bar">
      <h3 class="account-title">My questions</h3>
      <button class="btn btn-primary" type="button" data-act="new-question">${icon("plus")} New question</button>
    </div>`;
  if (!myQuestions) {
    return `${head}<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  }
  if (myQuestions.length === 0) {
    let emptyNote = "";
    if (user.is_admin) {
      emptyNote = "As an admin, yours go live straight away.";
    } else {
      emptyNote = "An admin checks new questions before they go live.";
    }
    return `${head}<div class="empty">You haven't written any questions yet. ${emptyNote}</div>`;
  }
  const cardsHtml = myQuestions
    .map((question) => {
      const canEdit = user.is_admin || question.status !== "approved";
      let editButtonHtml = "";
      if (canEdit) {
        editButtonHtml = `<button class="btn small" type="button" data-act="edit-mine" data-id="${question.id}">${icon("edit")} Edit</button>`;
      }
      return questionCard(
        question,
        `${editButtonHtml}
         <button class="btn btn-quiet small" type="button" data-act="delete-mine" data-id="${question.id}">${icon("trash")} Delete</button>`,
      );
    })
    .join("");
  return `${head}<div class="stack">${cardsHtml}</div>`;
}

// ---------------------------------------------------------------- question form

// What a draft sends as `image` before anything changes: "keep" when the
// question already has a picture, otherwise null (no picture).
function initialImageField(source) {
  if (source.has_image) {
    return "keep";
  }
  return null;
}

// Opens the question form. `mode` is "mine" (writing my own question) or
// "admin" (an admin editing someone's question). `question` is the question
// to edit, or null/undefined to start a blank one.
function openEditor(mode, question) {
  let source = question;
  if (isMissing(question)) {
    source = {};
  }
  let games = ["d2"];
  if (source.games) {
    games = [...source.games];
  }
  let choices = ["", ""];
  if (source.choices) {
    choices = [...source.choices];
  }

  editor = {
    mode, // "mine" or "admin"
    id: valueOrDefault(source.id, null),
    category: valueOrDefault(source.category, "general"),
    games,
    prompt: valueOrDefault(source.prompt, ""),
    image_credit: valueOrDefault(source.image_credit, ""),
    choices,
    answer: valueOrDefault(source.answer, 0),
    explanation: valueOrDefault(source.explanation, ""),
    infobase_ref: valueOrDefault(source.infobase_ref, ""),
    requires: valueOrDefault(source.requires, ""),
    // Page names for the two picker fields, filled in when chosen or looked
    // up after the form shows: "" not looked up yet, null not found.
    infobase_name: "",
    requires_name: "",
    // Image state: has_image / image_version say whether a picture is already
    // saved (shown by its question id, never by an address). `image` is what
    // the next save sends: "keep" the saved picture, null for none, or the
    // handle of a new upload (a retry after a failed save reuses it, so a
    // picture is never uploaded twice). `blob` is a new picture waiting to upload.
    has_image: Boolean(source.has_image),
    image_version: valueOrDefault(source.image_version, null),
    image: initialImageField(source),
    blob: null,
    blobUrl: null,
    fileExtension: null,
    saving: false,
  };
  if (mode === "admin") {
    section = "admin";
  } else {
    section = "questions";
  }
  refreshBody();
  const promptField = queryInRoot("#qPrompt");
  if (promptField) {
    promptField.focus();
  }
}

// Closes the question form (dropping any picture preview) and shows the list.
function closeEditor() {
  if (editor && editor.blobUrl) {
    URL.revokeObjectURL(editor.blobUrl);
  }
  editor = null;
  refreshBody();
}

// The HTML of the question form, filled in from the `editor` object.
function editorHtml() {
  const draft = editor;
  let previewHtml = "";
  let hasPreview = false;
  if (draft.blobUrl) {
    previewHtml = `<img class="q-image" src="${draft.blobUrl}" alt="Chosen screenshot preview">`;
    hasPreview = true;
  } else if (draft.has_image && draft.id) {
    previewHtml = `<img class="q-image" data-question-image="${escapeHtml(draft.id)}" data-image-version="${escapeHtml(valueOrDefault(draft.image_version, ""))}" alt="Saved screenshot preview" decoding="async">`;
    hasPreview = true;
  }

  let heading = "New question";
  if (draft.id) {
    heading = "Edit question";
  }

  let reviewNoticeHtml = "";
  if (draft.mode === "mine" && !user.is_admin) {
    reviewNoticeHtml = `<p class="muted">An admin reviews your question before it shows up in games. If you edit it later, it goes back for another look.</p>`;
  }

  const categoryOptionsHtml = Object.entries(CATEGORIES)
    .map(([categoryId, categoryLabel]) => {
      let selectedAttribute = "";
      if (draft.category === categoryId) {
        selectedAttribute = "selected";
      }
      return `<option value="${categoryId}" ${selectedAttribute}>${categoryLabel}</option>`;
    })
    .join("");

  const gameCheckboxesHtml = Object.entries(GAME_LABELS)
    .map(([gameId, gameLabel]) => {
      let checkedAttribute = "";
      if (draft.games.includes(gameId)) {
        checkedAttribute = "checked";
      }
      return `<label class="check-row"><input type="checkbox" name="games" value="${gameId}" ${checkedAttribute}> <span>${gameLabel}</span></label>`;
    })
    .join("");

  let chooseImageLabel = "Choose image";
  let removeImageButtonHtml = "";
  if (hasPreview) {
    chooseImageLabel = "Replace image";
    removeImageButtonHtml = `<button class="btn btn-quiet small" type="button" data-act="remove-image">${icon("trash")} Remove image</button>`;
  }

  let addChoiceDisabledAttribute = "";
  if (draft.choices.length >= 6) {
    addChoiceDisabledAttribute = "disabled";
  }

  let infobaseShownText = "";
  if (draft.infobase_ref) {
    infobaseShownText = referenceLabel(draft.infobase_ref, draft.infobase_name);
  }
  let requiresShownText = "";
  if (draft.requires) {
    requiresShownText = referenceLabel(`releases:${draft.requires}`, draft.requires_name, { table: false });
  }

  let submitDisabledAttribute = "";
  if (draft.saving) {
    submitDisabledAttribute = "disabled";
  }
  let submitLabel = "Submit question";
  if (draft.mode === "admin") {
    submitLabel = "Save changes";
  } else if (draft.id) {
    submitLabel = "Save and resubmit";
  }

  return `
    <form class="panel stack q-form" data-form="question" novalidate>
      <h3 class="account-title">${heading}</h3>
      ${reviewNoticeHtml}

      <label class="field-label" for="qCategory">Category</label>
      <select class="field" id="qCategory" name="category">${categoryOptionsHtml}</select>

      <fieldset class="q-games">
        <legend class="field-label">Game</legend>
        <div class="row">${gameCheckboxesHtml}</div>
      </fieldset>

      <label class="field-label" for="qPrompt">Question</label>
      <textarea class="field" id="qPrompt" name="prompt" rows="3" maxlength="300">${escapeHtml(draft.prompt)}</textarea>

      <div class="stack q-image-box">
        <span class="field-label" id="qImgLabel">Screenshot (optional)</span>
        <div id="qPreview">${previewHtml}</div>
        <div class="row">
          <input class="visually-hidden" id="qFile" type="file" accept="image/*" tabindex="-1" aria-hidden="true">
          <button class="btn small" type="button" data-act="pick-image" aria-describedby="qImgLabel">${icon("image")} ${chooseImageLabel}</button>
          ${removeImageButtonHtml}
        </div>
        <p class="hint muted">We shrink it to 1600 pixels on the longest side and save it as webp before uploading. 3 MB max.</p>
        <label class="field-label" for="qCredit">Image credit (optional)</label>
        <input class="field" id="qCredit" name="image_credit" maxlength="80" value="${escapeHtml(draft.image_credit)}">
      </div>

      <fieldset class="q-choice-box stack">
        <legend class="field-label">Answer choices (pick the right one)</legend>
        <div id="qChoices" class="stack">${choiceRows(draft.choices, draft.answer)}</div>
        <div><button class="btn small" type="button" data-act="add-choice" ${addChoiceDisabledAttribute}>${icon("plus")} Add choice</button></div>
      </fieldset>

      <label class="field-label" for="qExplain">Explanation (optional)</label>
      <textarea class="field" id="qExplain" name="explanation" rows="3" maxlength="600">${escapeHtml(draft.explanation)}</textarea>

      ${pickFieldHtml({
        id: "qInfo",
        name: "infobase_ref",
        label: "Info base link (optional)",
        value: draft.infobase_ref,
        shown: infobaseShownText,
        empty: "No page linked.",
        pick: "pick-info",
        clear: "clear-info",
      })}

      ${pickFieldHtml({
        id: "qReq",
        name: "requires",
        label: "Needs paid content (optional)",
        value: draft.requires,
        shown: requiresShownText,
        empty: "Free to play, no release needed.",
        pick: "pick-req",
        clear: "clear-req",
        choose: "Choose release",
      })}

      <p class="form-error" id="qError" role="alert" hidden></p>
      <div class="row">
        <button class="btn btn-primary" type="submit" ${submitDisabledAttribute}>${icon("check")} ${submitLabel}</button>
        <button class="btn btn-quiet" type="button" data-act="cancel-question">Cancel</button>
      </div>
    </form>`;
}

// A field whose value is chosen in the info base picker, never typed: the
// value rides in a hidden input so readForm() reads it like any other.
// `shown` is the readable name shown to the person, `empty` is the text for
// when nothing is chosen, and `pick` / `clear` are the data-act names of the
// two buttons.
function pickFieldHtml({ id, name, label, value, shown, empty, pick, clear, choose = "Choose page" }) {
  let valueClass = " muted";
  let valueText = empty;
  let pickButtonLabel = choose;
  let clearButtonHtml = "";
  if (value) {
    valueClass = "";
    valueText = shown;
    pickButtonLabel = "Change";
    clearButtonHtml = `<button class="btn btn-quiet small" type="button" data-act="${clear}" aria-describedby="${id}Label">${icon("x")} Remove</button>`;
  }
  return `
      <div class="stack q-pick">
        <span class="field-label" id="${id}Label">${label}</span>
        <input type="hidden" id="${id}" name="${name}" value="${escapeHtml(value)}">
        <div class="q-pick-row">
          <span class="q-pick-value${valueClass}" id="${id}Value">${escapeHtml(valueText)}</span>
          <button class="btn small" type="button" data-act="${pick}" aria-describedby="${id}Label ${id}Value">${icon("book")} ${pickButtonLabel}</button>
          ${clearButtonHtml}
        </div>
      </div>`;
}

// "Destinations · European Dead Zone" for "destinations:european-dead-zone".
// Before the name is looked up the slug stands in; a page that is no longer
// in the info base says so.
function referenceLabel(reference, name, { table = true } = {}) {
  const [tableKey, slug] = String(reference).split(":");
  let page = "";
  if (name === null) {
    page = `${slug} (not found in the info base)`;
  } else if (name) {
    page = name;
  } else {
    page = slug;
  }
  if (table) {
    const tableLabel = valueOrDefault(TABLE_LABELS[tableKey], tableKey);
    return `${tableLabel} · ${page}`;
  }
  return page;
}

// Fills in the names of pages the form already links to (an edited question).
function lookUpPickNames() {
  const draft = editor;
  if (!draft) {
    return;
  }
  // Each job says which editor fields to read and write, which span on the
  // page shows the name, and how to turn the saved value into "table:slug".
  const jobs = [
    {
      valueKey: "infobase_ref",
      nameKey: "infobase_name",
      spanId: "qInfoValue",
      toReference: (value) => {
        return value;
      },
      includeTable: true,
    },
    {
      valueKey: "requires",
      nameKey: "requires_name",
      spanId: "qReqValue",
      toReference: (value) => {
        return `releases:${value}`;
      },
      includeTable: false,
    },
  ];
  for (const job of jobs) {
    const value = draft[job.valueKey];
    if (!value || draft[job.nameKey] !== "") {
      continue;
    }
    const reference = job.toReference(value);
    const [table, slug] = reference.split(":");
    findInfobasePage(table, slug).then((page) => {
      if (editor !== draft || draft[job.valueKey] !== value) {
        return; // changed meanwhile
      }
      if (page) {
        draft[job.nameKey] = page.name;
      } else {
        draft[job.nameKey] = null;
      }
      const span = queryInRoot(`#${job.spanId}`);
      if (span) {
        span.textContent = referenceLabel(reference, draft[job.nameKey], { table: job.includeTable });
      }
    });
  }
}

// Opens the info base picker for the "info" link or the "req" (release)
// field and stores the chosen page in the form.
async function choosePage(kind) {
  readForm();
  const draft = editor;
  const isInfoLink = kind === "info";
  let value = draft.requires;
  if (isInfoLink) {
    value = draft.infobase_ref;
  }
  let referenceText = "";
  if (isInfoLink) {
    referenceText = value;
  } else if (value) {
    referenceText = `releases:${value}`;
  }
  const [table, slug] = referenceText.split(":");

  let tables = ["releases"];
  let title = "Release this question needs";
  if (isInfoLink) {
    tables = Object.keys(TABLE_LABELS);
    title = "Link an info base page";
  }
  let current = null;
  if (value) {
    current = { table, slug };
  }
  const page = await pickInfobasePage({ tables, current, title });
  if (!page || editor !== draft) {
    return;
  }
  if (isInfoLink) {
    Object.assign(draft, { infobase_ref: `${page.table}:${page.slug}`, infobase_name: page.name });
  } else {
    Object.assign(draft, { requires: page.slug, requires_name: page.name });
  }
  refreshBody();
  let pickAction = "pick-req";
  if (isInfoLink) {
    pickAction = "pick-info";
  }
  const pickButton = queryInRoot(`[data-act="${pickAction}"]`);
  if (pickButton) {
    pickButton.focus();
  }
}

// Removes the chosen page from the "info" link or the "req" field.
function clearPage(kind) {
  readForm();
  let pickAction = "pick-req";
  if (kind === "info") {
    Object.assign(editor, { infobase_ref: "", infobase_name: "" });
    pickAction = "pick-info";
  } else {
    Object.assign(editor, { requires: "", requires_name: "" });
  }
  refreshBody();
  const pickButton = queryInRoot(`[data-act="${pickAction}"]`);
  if (pickButton) {
    pickButton.focus();
  }
}

// One row per answer choice: a radio button to mark it correct, the text box,
// and a remove button (disabled while only two choices are left).
function choiceRows(choices, answer) {
  return choices
    .map((choice, choiceIndex) => {
      let checkedAttribute = "";
      if (choiceIndex === answer) {
        checkedAttribute = "checked";
      }
      let removeDisabledAttribute = "";
      if (choices.length <= 2) {
        removeDisabledAttribute = "disabled";
      }
      return `
      <div class="q-choice-row">
        <input type="radio" name="answer" value="${choiceIndex}" ${checkedAttribute} aria-label="Choice ${choiceIndex + 1} is correct">
        <input class="field" name="choice" maxlength="120" value="${escapeHtml(choice)}" aria-label="Choice ${choiceIndex + 1}" placeholder="Choice ${choiceIndex + 1}">
        <button class="btn btn-quiet small" type="button" data-act="remove-choice" data-i="${choiceIndex}" ${removeDisabledAttribute} aria-label="Remove choice ${choiceIndex + 1}">${icon("x")}</button>
      </div>`;
    })
    .join("");
}

// Pulls what is typed into the form back into `editor`, so a re-render
// (adding or removing a choice) does not lose it.
function readForm() {
  const form = queryInRoot('[data-form="question"]');
  if (!form || !editor) {
    return;
  }
  const draft = editor;
  draft.category = form.category.value;
  draft.games = [...form.querySelectorAll('[name="games"]:checked')].map((checkbox) => {
    return checkbox.value;
  });
  draft.prompt = form.prompt.value;
  draft.image_credit = form.image_credit.value;
  draft.choices = [...form.querySelectorAll('[name="choice"]')].map((input) => {
    return input.value;
  });
  const checkedAnswer = form.querySelector('[name="answer"]:checked');
  let answerValue = 0;
  if (checkedAnswer !== null) {
    answerValue = checkedAnswer.value;
  }
  draft.answer = Number(answerValue);
  draft.explanation = form.explanation.value;
  draft.infobase_ref = form.infobase_ref.value;
  draft.requires = form.requires.value;
}

// Shows (or, with empty text, hides) the error line under the question form.
function formError(text) {
  const errorLine = queryInRoot("#qError");
  if (!errorLine) {
    return;
  }
  errorLine.textContent = text;
  errorLine.hidden = !text;
}

// Checks the question form before saving. Returns a message for the first
// problem found, or an empty string when everything is fine. The server
// checks again; this only saves a round trip.
function checkForm() {
  const draft = editor;
  if (draft.games.length === 0) {
    return "Pick Destiny 1, Destiny 2 or both.";
  }
  const prompt = draft.prompt.trim();
  if (prompt.length < 3 || prompt.length > 300) {
    return "The question needs 3 to 300 characters.";
  }
  const choices = draft.choices.map((choice) => {
    return choice.trim();
  });
  if (choices.some((choice) => {
    return !choice;
  })) {
    return "Fill in every choice, or remove the empty ones.";
  }
  const lowercaseChoices = choices.map((choice) => {
    return choice.toLowerCase();
  });
  if (new Set(lowercaseChoices).size !== choices.length) {
    return "Each choice needs to be different.";
  }
  if (draft.answer < 0 || draft.answer >= choices.length) {
    return "Pick which choice is the right one.";
  }
  if (draft.infobase_ref.trim() && !/^[a-z_]+:[a-z0-9-]+$/i.test(draft.infobase_ref.trim())) {
    return "The info base link must look like table:slug.";
  }
  return "";
}

// Saves the question: checks the form, uploads a new picture if there is one
// (only once, even if the save has to be retried), then creates or updates
// the question depending on the mode, and reloads the list.
async function saveQuestion() {
  if (!isOnline()) {
    formError(OFFLINE_TEXT);
    return;
  }
  readForm();
  const draft = editor;
  const problem = checkForm();
  if (problem) {
    formError(problem);
    return;
  }
  formError("");
  draft.saving = true;
  const submitButton = queryInRoot('[data-form="question"] [type="submit"]');
  if (submitButton) {
    submitButton.disabled = true;
  }

  try {
    if (draft.blob) {
      const uploadReply = await call(
        "POST",
        "/api/questions/upload",
        { content_type: draft.blob.type, data: await blobToBase64(draft.blob) },
        { auth: true, timeout: 60000 },
      );
      draft.image = uploadReply.upload;
      draft.blob = null; // uploaded once; a retry after a failed save reuses it
    }
    const fields = {
      category: draft.category,
      games: draft.games,
      prompt: draft.prompt.trim(),
      image: draft.image,
      image_credit: trimmedOrNull(draft.image_credit),
      choices: draft.choices.map((choice) => {
        return choice.trim();
      }),
      answer: draft.answer,
      explanation: trimmedOrNull(draft.explanation),
      infobase_ref: trimmedLowercaseOrNull(draft.infobase_ref),
      requires: trimmedLowercaseOrNull(draft.requires),
    };
    if (draft.mode === "admin") {
      await call("PATCH", "/api/admin/questions", { id: draft.id, edit: fields }, { auth: true });
    } else if (draft.id) {
      await call("PATCH", "/api/questions/mine", { id: draft.id, ...fields }, { auth: true });
    } else {
      await call("POST", "/api/questions/mine", fields, { auth: true });
    }

    let savedMessage = "Question sent for review.";
    if (draft.mode === "admin") {
      savedMessage = "Question saved.";
    } else if (user.is_admin) {
      savedMessage = "Question saved and live.";
    }
    toast(savedMessage, { kind: "ok" });
    const savedMode = draft.mode;
    closeEditor();
    if (savedMode === "admin") {
      adminTab = "review";
    }
    await loadSection();
  } catch (error) {
    draft.saving = false;
    if (submitButton) {
      submitButton.disabled = false;
    }
    if (signedOutByServer(error)) {
      return;
    }
    formError(errorText(error, OFFLINE_TEXT));
  }
}

// Turns a picture file into base64 text, which is how it travels to the server
// inside a JSON request. Returns just the base64 characters.
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const dataUrl = String(reader.result);
      resolve(dataUrl.slice(dataUrl.indexOf(",") + 1));
    });
    reader.addEventListener("error", () => {
      reject(new ApiError(0, "read_failed", "Couldn't read that image. Try another one."));
    });
    reader.readAsDataURL(blob);
  });
}

// ---------------------------------------------------------------- image resize

// Decodes an image file into something that can be drawn on a canvas.
async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to an <img>, which reads a few more formats.
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// Turns a canvas into an image file (a Blob) of the given type and quality.
// The blob can be null when the browser cannot make that type.
function toBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

// Scales so the longest side is at most 1600 px, never upscaling, then
// encodes webp at 0.85 (jpeg where the browser cannot) and steps the quality
// down if it is still over 3 MB.
async function shrink(file) {
  const bitmap = await loadBitmap(file);
  let width = bitmap.width;
  if (!width) {
    width = bitmap.naturalWidth;
  }
  let height = bitmap.height;
  if (!height) {
    height = bitmap.naturalHeight;
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE_PIXELS / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // Only an ImageBitmap has close(); a plain <img> does not.
  if (typeof bitmap.close === "function") {
    bitmap.close();
  }

  for (const quality of [0.85, 0.7, 0.55]) {
    let blob = await toBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") {
      blob = await toBlob(canvas, "image/jpeg", quality);
    }
    if (blob && blob.size <= MAX_IMAGE_BYTES) {
      return blob;
    }
  }
  throw new Error("too_big");
}

// Called when a picture file is chosen: shrinks it and shows the preview.
async function pickImage(file) {
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    formError("Pick an image file.");
    return;
  }
  formError("");
  try {
    const blob = await shrink(file);
    readForm();
    if (editor.blobUrl) {
      URL.revokeObjectURL(editor.blobUrl);
    }
    editor.blob = blob;
    editor.blobUrl = URL.createObjectURL(blob);
    refreshBody();
  } catch {
    formError("Couldn't read that image, or it's too big. Try a smaller one.");
  }
}

// ---------------------------------------------------------------- password

// The change password form.
function passwordHtml() {
  let usernameValue = "";
  if (!isMissing(user)) {
    usernameValue = valueOrDefault(user.username, "");
  }
  return `
    <form class="panel stack account-card" data-form="password" autocomplete="on">
      <h3 class="account-title">Change password</h3>
      <p class="muted">Changing it signs you out everywhere else.</p>
      <input type="text" name="username" autocomplete="username" value="${escapeHtml(usernameValue)}" hidden aria-hidden="true" tabindex="-1">
      <label class="field-label" for="pwCur">Current password</label>
      <input class="field" id="pwCur" name="current" type="password" autocomplete="current-password" required maxlength="200">
      <label class="field-label" for="pwNew">New password</label>
      <input class="field" id="pwNew" name="next" type="password" autocomplete="new-password" required minlength="10" maxlength="72">
      <p class="hint muted">Use at least 10 characters, mixing letters with numbers or symbols. Or just make it 16 characters or longer.</p>
      <p class="form-error" id="pwError" role="alert" hidden></p>
      <div><button class="btn btn-primary" type="submit">${icon("check")} Change password</button></div>
    </form>`;
}

// ---------------------------------------------------------------- admin

// The admin section: the "Accounts", "Questions" and "Soundtrack" tabs, then
// either the open question form, the account list, the review queue, or the
// place where the soundtrack upload page goes (see fillSoundtrackTab).
function adminHtml() {
  let accountsTabClass = "";
  let reviewTabClass = "";
  let soundtrackTabClass = "";
  if (adminTab === "accounts") {
    accountsTabClass = "active";
  }
  if (adminTab === "review") {
    reviewTabClass = "active";
  }
  if (adminTab === "soundtrack") {
    soundtrackTabClass = "active";
  }
  const isAccountsTab = adminTab === "accounts";
  const isReviewTab = adminTab === "review";
  const isSoundtrackTab = adminTab === "soundtrack";

  let contentHtml = "";
  if (editor) {
    contentHtml = editorHtml();
  } else if (adminTab === "accounts") {
    contentHtml = accountsHtml();
  } else if (adminTab === "soundtrack") {
    contentHtml = `<div id="soundtrackTab"><p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p></div>`;
  } else {
    contentHtml = reviewHtml();
  }
  return `
    <div class="segmented" role="tablist" aria-label="Admin sections">
      <button type="button" class="mode-btn ${accountsTabClass}" role="tab" aria-selected="${isAccountsTab}" data-act="admin-tab" data-tab="accounts">Accounts</button>
      <button type="button" class="mode-btn ${reviewTabClass}" role="tab" aria-selected="${isReviewTab}" data-act="admin-tab" data-tab="review">Questions</button>
      <button type="button" class="mode-btn ${soundtrackTabClass}" role="tab" aria-selected="${isSoundtrackTab}" data-act="admin-tab" data-tab="soundtrack">Soundtrack</button>
    </div>
    ${contentHtml}`;
}

// The admin list of every account, with the buttons that approve, revoke,
// promote or delete each one.
function accountsHtml() {
  if (!adminUsers) {
    return `<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  }
  if (adminUsers.length === 0) {
    return `<div class="empty">No accounts yet.</div>`;
  }
  const pendingCount = adminUsers.filter((account) => {
    return !account.is_approved;
  }).length;
  let pendingText = "Nobody is waiting for approval.";
  if (pendingCount) {
    pendingText = `${pendingCount} waiting for approval.`;
  }

  const cardsHtml = adminUsers
    .map((account) => {
      const isSelf = account.id === user.id;
      // Builds one small action button for this account's card.
      const makeButton = (action, label, iconName, extraClass = "") => {
        return `<button class="btn small ${extraClass}" type="button" data-act="${action}" data-id="${account.id}">${icon(iconName)} ${label}</button>`;
      };

      let approvalBadgeHtml = "";
      if (account.is_approved) {
        approvalBadgeHtml = `<span class="badge ok">Approved</span>`;
      } else {
        approvalBadgeHtml = `<span class="badge warn">Pending</span>`;
      }
      let adminBadgeHtml = "";
      if (account.is_admin) {
        adminBadgeHtml = `<span class="badge">Admin</span>`;
      }
      let selfBadgeHtml = "";
      if (isSelf) {
        selfBadgeHtml = `<span class="badge">You</span>`;
      }
      let lastSignInHtml = "";
      if (account.last_login_at) {
        lastSignInHtml = ` · last sign in ${escapeHtml(relativeTime(account.last_login_at))}`;
      }

      let approveButtonHtml = "";
      if (!account.is_approved) {
        approveButtonHtml = makeButton("user-approve", "Approve", "check", "btn-primary");
      }
      let revokeButtonHtml = "";
      if (account.is_approved && !isSelf) {
        revokeButtonHtml = makeButton("user-revoke", "Revoke", "x");
      }
      let makeAdminButtonHtml = "";
      if (account.is_approved && !account.is_admin) {
        makeAdminButtonHtml = makeButton("user-make-admin", "Make admin", "shield");
      }
      let removeAdminButtonHtml = "";
      if (account.is_admin && !isSelf) {
        removeAdminButtonHtml = makeButton("user-remove-admin", "Remove admin", "shield");
      }
      let deleteButtonHtml = "";
      if (!isSelf) {
        deleteButtonHtml = makeButton("user-delete", "Delete", "trash", "btn-quiet");
      }

      return `
        <article class="panel u-card" data-id="${account.id}">
          <div class="u-top">
            <span class="account-name">${escapeHtml(account.display_name)}</span>
            <span class="muted">@${escapeHtml(account.username)}</span>
            ${approvalBadgeHtml}
            ${adminBadgeHtml}
            ${selfBadgeHtml}
          </div>
          <p class="muted u-line">${escapeHtml(account.email)} · joined ${escapeHtml(relativeTime(account.created_at))}${lastSignInHtml}</p>
          <div class="row">
            ${approveButtonHtml}
            ${revokeButtonHtml}
            ${makeAdminButtonHtml}
            ${removeAdminButtonHtml}
            ${deleteButtonHtml}
          </div>
        </article>`;
    })
    .join("");

  return `
    <p class="muted">${pendingText}</p>
    <div class="stack">${cardsHtml}</div>`;
}

// The admin review queue: status filter chips, then one card per question
// with approve / reject / edit / delete buttons and a note box for the author.
function reviewHtml() {
  const tabs = ["pending", "approved", "rejected"]
    .map((status) => {
      let activeClass = "";
      if (reviewStatus === status) {
        activeClass = "active";
      }
      const isPressed = reviewStatus === status;
      return `<button type="button" class="chip ${activeClass}" aria-pressed="${isPressed}" data-act="review-status" data-status="${status}">${STATUS_LABELS[status]}</button>`;
    })
    .join("");
  const head = `<div class="row">${tabs}</div>`;
  if (!reviewList) {
    return `${head}<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  }
  if (reviewList.length === 0) {
    return `${head}<div class="empty">No ${reviewStatus} questions.</div>`;
  }
  const cardsHtml = reviewList
    .map((question) => {
      let author = "a deleted account";
      if (question.author) {
        author = `${escapeHtml(question.author.display_name)} (@${escapeHtml(question.author.username)})`;
      }
      let noteHint = "";
      if (question.status === "pending") {
        noteHint = " (needed if you reject)";
      }
      const noteText = valueOrDefault(question.review_note, "");
      const note = `
        <label class="field-label" for="note-${question.id}">Note to the author${noteHint}</label>
        <input class="field" id="note-${question.id}" data-note maxlength="300" value="${escapeHtml(noteText)}">`;

      let approveButtonHtml = "";
      if (question.status !== "approved") {
        approveButtonHtml = `<button class="btn btn-primary small" type="button" data-act="q-approve" data-id="${question.id}">${icon("check")} Approve</button>`;
      }
      let rejectButtonHtml = "";
      if (question.status !== "rejected") {
        rejectButtonHtml = `<button class="btn small" type="button" data-act="q-reject" data-id="${question.id}">${icon("x")} Reject</button>`;
      }
      return questionCard(
        question,
        `${approveButtonHtml}
         ${rejectButtonHtml}
         <button class="btn small" type="button" data-act="q-edit" data-id="${question.id}">${icon("edit")} Edit</button>
         <button class="btn btn-quiet small" type="button" data-act="q-delete" data-id="${question.id}">${icon("trash")} Delete</button>`,
        `<p class="muted">By ${author}</p>${note}`,
      );
    })
    .join("");
  return `${head}<div class="stack">${cardsHtml}</div>`;
}

// ---------------------------------------------------------------- confirm modal

// Adds the (hidden) confirmation dialog to the page once, so it can be reused
// for every "are you sure?" question.
function ensureConfirm() {
  if (document.getElementById("accountConfirm")) {
    return;
  }
  const wrapper = document.createElement("div");
  wrapper.className = "modal-backdrop hidden";
  wrapper.id = "accountConfirm";
  wrapper.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="accountConfirmTitle">
      <h3 id="accountConfirmTitle" class="account-title"></h3>
      <p id="accountConfirmText" class="muted"></p>
      <div class="row">
        <button class="btn btn-primary" type="button" id="accountConfirmOk">Confirm</button>
        <button class="btn btn-quiet" type="button" id="accountConfirmNo">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(wrapper);
}

// Shows the confirmation dialog with the given title, text and confirm button
// label. Returns a promise that resolves to true if the person confirms, or
// false if they cancel or click outside the dialog.
function confirmDialog(title, text, okLabel = "Confirm") {
  ensureConfirm();
  document.getElementById("accountConfirmTitle").textContent = title;
  document.getElementById("accountConfirmText").textContent = text;
  const confirmButton = document.getElementById("accountConfirmOk");
  const cancelButton = document.getElementById("accountConfirmNo");
  const backdrop = document.getElementById("accountConfirm");
  confirmButton.textContent = okLabel;
  return new Promise((resolve) => {
    // Removes the click handlers (so they do not pile up), closes the dialog
    // and gives the answer.
    const finish = (answer) => {
      confirmButton.removeEventListener("click", onConfirm);
      cancelButton.removeEventListener("click", onCancel);
      backdrop.removeEventListener("click", onOutsideClick);
      closeModal("accountConfirm");
      resolve(answer);
    };
    const onConfirm = () => {
      finish(true);
    };
    const onCancel = () => {
      finish(false);
    };
    const onOutsideClick = (event) => {
      if (event.target === backdrop) {
        finish(false);
      }
    };
    confirmButton.addEventListener("click", onConfirm);
    cancelButton.addEventListener("click", onCancel);
    backdrop.addEventListener("click", onOutsideClick);
    openModal("accountConfirm");
    confirmButton.focus();
  });
}

// ---------------------------------------------------------------- events

// Shows (or, with empty text, hides) the error line on the sign in and
// create account forms.
function authError(text) {
  const errorLine = queryInRoot("#acctError");
  if (!errorLine) {
    return;
  }
  errorLine.textContent = text;
  errorLine.hidden = !text;
}

// The sign in happens over fetch, with no page load, so the browser's password
// manager cannot always tell that it worked. Once the server has accepted the
// details, say so outright: in Edge and Chrome this opens the "save password"
// prompt (or updates a saved one). Other browsers go by the form itself.
function offerToSave(id, password, name) {
  if (!("PasswordCredential" in window)) {
    return;
  }
  if (isMissing(navigator.credentials) || !navigator.credentials.store) {
    return;
  }
  if (!id || !password) {
    return;
  }
  let displayName = name;
  if (!displayName) {
    displayName = id;
  }
  navigator.credentials
    .store(new window.PasswordCredential({ id, password, name: displayName }))
    .catch(() => {
      // saving is off, or the person said no
    });
}

// Handles all three forms in the view (sign in, create account, change
// password) and hands the question form over to saveQuestion().
async function onSubmit(event) {
  const form = event.target.closest("[data-form]");
  if (!form) {
    return;
  }
  event.preventDefault();
  const kind = form.dataset.form;
  const data = Object.fromEntries(new FormData(form));
  if (kind === "question") {
    return saveQuestion();
  }
  // Shows an error on the line that belongs to this form.
  const showFormError = (text) => {
    if (kind === "password") {
      setPasswordError(text);
    } else {
      authError(text);
    }
  };
  if (!isOnline()) {
    showFormError(OFFLINE_TEXT);
    return;
  }
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;

  try {
    if (kind === "signin") {
      authError("");
      const remember = form.remember.checked;
      const loginResponse = await call("POST", "/api/auth/login", { username: data.username, password: data.password, remember });
      setToken(loginResponse.token, remember);
      setUser(loginResponse.user);
      let loginDisplayName = undefined;
      if (!isMissing(loginResponse.user)) {
        loginDisplayName = loginResponse.user.display_name;
      }
      offerToSave(data.username, data.password, loginDisplayName);
      panel = "signed-in";
      section = "questions";
      render();
      loadSection();
    } else if (kind === "register") {
      authError("");
      await call("POST", "/api/auth/register", data);
      waitingUsername = String(data.username).toLowerCase();
      offerToSave(waitingUsername, data.password, data.display_name);
      panel = "waiting";
      render();
    } else if (kind === "password") {
      setPasswordError("");
      await call("POST", "/api/auth/password", { current: data.current, next: data.next }, { auth: true });
      let passwordUsername = undefined;
      let passwordDisplayName = undefined;
      if (!isMissing(user)) {
        passwordUsername = user.username;
        passwordDisplayName = user.display_name;
      }
      offerToSave(passwordUsername, data.next, passwordDisplayName);
      form.reset();
      toast("Password changed. Other devices were signed out.", { kind: "ok" });
    }
  } catch (error) {
    if (kind === "signin" && error.code === "pending_approval") {
      // The password was right; only the approval is missing.
      offerToSave(data.username, data.password);
      if (String(data.username).includes("@")) {
        waitingUsername = "";
      } else {
        waitingUsername = String(data.username).toLowerCase();
      }
      panel = "waiting";
      render();
      return;
    }
    if (kind !== "signin" && kind !== "register" && signedOutByServer(error)) {
      return;
    }
    showFormError(errorText(error, OFFLINE_TEXT));
    button.disabled = false;
  }
}

// Shows (or, with empty text, hides) the error line on the change password form.
function setPasswordError(text) {
  const errorLine = queryInRoot("#pwError");
  if (!errorLine) {
    return;
  }
  errorLine.textContent = text;
  errorLine.hidden = !text;
}

// Typing in a box: for the new password box on the create account form,
// shows a short hint about how strong the password is.
function onInput(event) {
  // A light hint under the password box; the server has the real rules.
  if (event.target.id === "rgPass") {
    const password = event.target.value;
    // How many kinds of character are used: lowercase, uppercase, digits, other.
    const kindPatterns = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];
    const kindCount = kindPatterns.filter((pattern) => {
      return pattern.test(password);
    }).length;
    const isStrongEnough = password.length >= 10 && (kindCount >= 2 || password.length >= 16);
    const strengthOutput = queryInRoot("#rgStrength");
    if (strengthOutput) {
      let hintText = "";
      if (password) {
        if (isStrongEnough) {
          hintText = "Looks good.";
        } else {
          hintText = "Not strong enough yet.";
        }
      }
      strengthOutput.textContent = hintText;
    }
  }
}

// A changed input: when a picture file is chosen in the question form, shrink
// it and show the preview.
function onChange(event) {
  if (event.target.id === "qFile") {
    const files = event.target.files;
    let selectedFile = undefined;
    if (!isMissing(files)) {
      selectedFile = files[0];
    }
    pickImage(selectedFile);
  }
}

// Handles every click in the view. Buttons carry a data-act attribute that
// says what they do (and data-id with the question or account they act on),
// so one handler covers them all.
async function onClick(event) {
  const button = event.target.closest("[data-act]");
  if (!button) {
    return;
  }
  const action = button.dataset.act;
  const id = button.dataset.id;

  switch (action) {
    case "auth-tab":
      authTab = button.dataset.tab;
      render();
      return;
    case "back-to-signin":
      if (user) {
        clearToken();
        setUser(null);
      }
      authTab = "signin";
      panel = "auth";
      render();
      return;
    case "signout":
      try {
        await call("POST", "/api/auth/logout", {}, { auth: true });
      } catch {
        // Offline: the token is dropped here regardless; the server one expires.
      }
      clearToken();
      setUser(null);
      panel = "auth";
      authTab = "signin";
      render();
      return;
    case "section":
      if (editor) {
        closeEditor();
      }
      section = button.dataset.section;
      render();
      return loadSection();
    case "admin-tab":
      if (editor) {
        closeEditor();
      }
      adminTab = button.dataset.tab;
      refreshBody();
      return loadSection();
    case "review-status":
      reviewStatus = button.dataset.status;
      reviewList = null;
      refreshBody();
      return loadSection();

    case "new-question":
      openEditor("mine", null);
      return;
    case "edit-mine":
      openEditor(
        "mine",
        myQuestions.find((question) => {
          return question.id === id;
        }),
      );
      return;
    case "q-edit":
      openEditor(
        "admin",
        reviewList.find((question) => {
          return question.id === id;
        }),
      );
      return;
    case "cancel-question":
      closeEditor();
      return;
    case "add-choice": {
      readForm();
      if (editor.choices.length < 6) {
        editor.choices.push("");
      }
      refreshBody();
      const lastChoiceRow = queryInRoot("#qChoices").lastElementChild;
      if (lastChoiceRow !== null) {
        const lastChoiceInput = lastChoiceRow.querySelector('[name="choice"]');
        if (lastChoiceInput !== null) {
          lastChoiceInput.focus();
        }
      }
      return;
    }
    case "remove-choice": {
      readForm();
      const choiceIndex = Number(button.dataset.i);
      if (editor.choices.length > 2) {
        editor.choices.splice(choiceIndex, 1);
        if (editor.answer === choiceIndex) {
          editor.answer = 0;
        } else if (editor.answer > choiceIndex) {
          editor.answer -= 1;
        }
      }
      refreshBody();
      return;
    }
    case "pick-image": {
      const fileInput = queryInRoot("#qFile");
      if (fileInput) {
        fileInput.click();
      }
      return;
    }
    case "pick-info":
      return choosePage("info");
    case "pick-req":
      return choosePage("req");
    case "clear-info":
      clearPage("info");
      return;
    case "clear-req":
      clearPage("req");
      return;
    case "remove-image":
      readForm();
      if (editor.blobUrl) {
        URL.revokeObjectURL(editor.blobUrl);
      }
      Object.assign(editor, { blob: null, blobUrl: null, has_image: false, image_version: null, image: null });
      refreshBody();
      return;

    case "delete-mine":
      return removeQuestion(`/api/questions/mine?id=${id}`, "Delete this question?", () => {
        myQuestions = myQuestions.filter((question) => {
          return question.id !== id;
        });
      });
    case "q-delete":
      return removeQuestion(`/api/admin/questions?id=${id}`, "Delete this question?", () => {
        reviewList = reviewList.filter((question) => {
          return question.id !== id;
        });
      });
    case "q-approve":
    case "q-reject": {
      let reviewAction = "reject";
      if (action === "q-approve") {
        reviewAction = "approve";
      }
      return reviewQuestion(id, reviewAction, button);
    }

    case "user-approve":
      return userAction(id, "approve");
    case "user-revoke":
      if (!(await confirmDialog("Revoke this account?", "They'll be signed out and won't be able to write questions.", "Revoke"))) {
        return;
      }
      return userAction(id, "revoke");
    case "user-make-admin":
      if (!(await confirmDialog("Make this account an admin?", "Admins can approve accounts and questions.", "Make admin"))) {
        return;
      }
      return userAction(id, "make_admin");
    case "user-remove-admin":
      return userAction(id, "remove_admin");
    case "user-delete":
      if (!(await confirmDialog("Delete this account?", "The account and its sign-ins get deleted. Their questions stay.", "Delete"))) {
        return;
      }
      return userDelete(id);
  }
}

// Asks for confirmation, then deletes a question on the server. `apply` is
// called after a successful delete to drop the question from the local list.
async function removeQuestion(path, title, apply) {
  if (!(await confirmDialog(title, "The question and its image will be deleted for good.", "Delete"))) {
    return;
  }
  try {
    await call("DELETE", path, undefined, { auth: true });
    apply();
    refreshBody();
    toast("Question deleted.", { kind: "ok" });
  } catch (error) {
    if (!signedOutByServer(error)) {
      toast(errorText(error, OFFLINE_TEXT), { kind: "error" });
    }
  }
}

// Approves or rejects a question from the review queue, sending along the
// note typed in the card. Rejecting needs a note so the author knows why.
async function reviewQuestion(id, action, button) {
  const card = button.closest("article[data-id]");
  const noteInput = card.querySelector("[data-note]");
  let note = "";
  if (noteInput !== null) {
    note = noteInput.value.trim();
  }
  if (action === "reject" && !note) {
    toast("Write a note so the author knows why.", { kind: "error" });
    if (noteInput !== null) {
      noteInput.focus();
    }
    return;
  }
  try {
    await call("PATCH", "/api/admin/questions", { id, action, note }, { auth: true });
    reviewList = reviewList.filter((question) => {
      return question.id !== id;
    });
    refreshBody();
    let doneMessage = "Question rejected.";
    if (action === "approve") {
      doneMessage = "Question approved.";
    }
    toast(doneMessage, { kind: "ok" });
  } catch (error) {
    if (!signedOutByServer(error)) {
      toast(errorText(error, OFFLINE_TEXT), { kind: "error" });
    }
  }
}

// Applies an admin action (approve, revoke, make_admin, remove_admin) to an
// account and swaps the updated account into the list.
async function userAction(id, action) {
  try {
    const response = await call("PATCH", "/api/admin/users", { user_id: id, action }, { auth: true });
    const updatedUser = response.user;
    adminUsers = adminUsers.map((account) => {
      if (account.id === id) {
        return updatedUser;
      }
      return account;
    });
    // Keep pending accounts on top, then the newest first.
    adminUsers.sort((firstAccount, secondAccount) => {
      const approvalDifference = Number(firstAccount.is_approved) - Number(secondAccount.is_approved);
      if (approvalDifference) {
        return approvalDifference;
      }
      return String(secondAccount.created_at).localeCompare(firstAccount.created_at);
    });
    refreshBody();
    toast("Account updated.", { kind: "ok" });
  } catch (error) {
    if (!signedOutByServer(error)) {
      toast(errorText(error, OFFLINE_TEXT), { kind: "error" });
    }
  }
}

// Deletes an account on the server and removes it from the local list.
async function userDelete(id) {
  try {
    await call("DELETE", `/api/admin/users?user_id=${id}`, undefined, { auth: true });
    adminUsers = adminUsers.filter((account) => {
      return account.id !== id;
    });
    refreshBody();
    toast("Account deleted.", { kind: "ok" });
  } catch (error) {
    if (!signedOutByServer(error)) {
      toast(errorText(error, OFFLINE_TEXT), { kind: "error" });
    }
  }
}
