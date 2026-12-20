// The Account view (#view-account): sign in, create an account, wait for
// approval, write questions, and for admins approve people and questions.
// Everything here needs a connection; playing the site does not need any of it.
//
// Exports: mount(el), show(), currentUser().
// Fires document event "dct:session" { detail: { user } } on sign in and out.

import { call, ApiError, errorText, getToken, setToken, clearToken } from "./api.js";
import { escapeHtml, hydrateIcons, openModal, closeModal, toast, relativeTime } from "./ui.js";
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
const OFFLINE_TEXT = "Accounts need a connection.";
const MAX_SIDE = 1600;
const MAX_BYTES = 5 * 1024 * 1024;

let root = null;
let user = null; // the signed-in account, or null
let booted = false; // true once the saved session has been checked
let panel = "auth"; // "auth" | "waiting" | "signed-in"
let authTab = "signin"; // "signin" | "register"
let waitingFor = ""; // username shown on the waiting panel
let section = "questions"; // "questions" | "password" | "admin"
let adminTab = "accounts"; // "accounts" | "review"
let reviewStatus = "pending";
let mine = null; // my questions, or null while not loaded
let adminUsers = null;
let reviewList = null;
let editor = null; // the open question form: { mode, question, image, ... } or null
let loadError = "";

export const currentUser = () => user;

// Icons come from icons.js through data-icon, filled in by hydrateIcons.
const icon = (name) => `<span data-icon="${name}" aria-hidden="true"></span>`;

const online = () => navigator.onLine !== false;
const $q = (sel) => root.querySelector(sel);

// ---------------------------------------------------------------- session

function setUser(next) {
  const changed = (user?.id ?? null) !== (next?.id ?? null);
  user = next;
  if (!next) {
    mine = adminUsers = reviewList = null;
    editor = null;
  }
  if (changed) document.dispatchEvent(new CustomEvent("dct:session", { detail: { user } }));
}

function signedOutByServer(err) {
  if (err instanceof ApiError && err.status === 401) {
    clearToken();
    setUser(null);
    panel = "auth";
    render();
    toast("You were signed out. Sign in again.", { kind: "info" });
    return true;
  }
  return false;
}

async function restore() {
  loadError = "";
  if (!getToken()) {
    booted = true;
    panel = "auth";
    return;
  }
  try {
    const { user: me } = await call("GET", "/api/auth/me", undefined, { auth: true });
    setUser(me);
    panel = me.is_approved ? "signed-in" : "waiting";
    waitingFor = me.username;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearToken();
      setUser(null);
      panel = "auth";
    } else {
      loadError = errorText(err, OFFLINE_TEXT);
      panel = "auth";
    }
  }
  booted = true;
}

// ---------------------------------------------------------------- mount

export function mount(el) {
  root = el;
  el.innerHTML = `<div class="stack"><p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p></div>`;
  el.addEventListener("click", onClick);
  el.addEventListener("submit", onSubmit);
  el.addEventListener("change", onChange);
  el.addEventListener("input", onInput);
  window.addEventListener("online", syncNet);
  window.addEventListener("offline", syncNet);
  ensureConfirm();
  restore().then(() => {
    render();
    if (panel === "signed-in") loadSection();
  });
}

export function show() {
  if (!root || !booted) return;
  // Come back to fresh data, unless a form is open and would be lost.
  if (panel === "signed-in" && !editor) loadSection();
  if (panel === "auth" && getToken() && !user) restore().then(render);
}

function syncNet() {
  const banner = $q("#acctNet");
  if (banner) banner.hidden = online();
}

// ---------------------------------------------------------------- render

function render() {
  if (!root) return;
  let body = "";
  if (panel === "waiting") body = waitingHtml();
  else if (panel === "signed-in" && user) body = signedInHtml();
  else body = authHtml();

  root.innerHTML = `
    <div class="account stack">
      <header class="page-head"><div><p class="section-label">Account</p><h1 class="page-title">Account</h1></div></header>
      <p class="page-sub">For people who write trivia questions. You don't need one to play.</p>
      <div id="acctNet" class="banner warn" role="status" ${online() ? "hidden" : ""}>${icon("wifiOff")} ${OFFLINE_TEXT} Playing still works offline.</div>
      ${loadError ? `<div class="banner error" role="alert">${escapeHtml(loadError)}</div>` : ""}
      ${body}
    </div>`;
  hydrateIcons(root);
}

function authHtml() {
  const signin = authTab === "signin";
  return `
    <div class="panel stack account-card account-auth">
      <h3 class="account-title">Account</h3>
      <div class="segmented" role="tablist" aria-label="Sign in or create an account">
        <button type="button" class="mode-btn ${signin ? "active" : ""}" role="tab" aria-selected="${signin}" data-act="auth-tab" data-tab="signin">Sign in</button>
        <button type="button" class="mode-btn ${signin ? "" : "active"}" role="tab" aria-selected="${!signin}" data-act="auth-tab" data-tab="register">Create account</button>
      </div>
      ${signin ? signInForm() : registerForm()}
      <p class="form-error" id="acctError" role="alert" hidden></p>
    </div>`;
}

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

function registerForm() {
  return `
    <form class="stack" data-form="register" autocomplete="on">
      <label class="field-label" for="rgUser">Username</label>
      <input class="field" id="rgUser" name="username" autocomplete="username" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_]{3,30}" aria-describedby="rgUserHint">
      <p class="hint muted" id="rgUserHint">3 to 30 letters, numbers or underscores. Saved in lowercase.</p>
      <label class="field-label" for="rgName">Display name</label>
      <input class="field" id="rgName" name="display_name" autocomplete="nickname" required maxlength="40">
      <label class="field-label" for="rgEmail">Email</label>
      <input class="field" id="rgEmail" name="email" type="email" autocomplete="email" required maxlength="200">
      <label class="field-label" for="rgPass">Password</label>
      <input class="field" id="rgPass" name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="72" aria-describedby="rgPassHint">
      <p class="hint muted" id="rgPassHint">At least 10 characters, mixing letters with numbers or symbols (or 16 or more characters). <span id="rgStrength"></span></p>
      <button class="btn btn-primary" type="submit">${icon("plus")} Create account</button>
    </form>`;
}

function waitingHtml() {
  return `
    <div class="panel stack account-card">
      <h3 class="account-title">Waiting for approval</h3>
      <p>Your account${waitingFor ? ` <strong>${escapeHtml(waitingFor)}</strong>` : ""} has been created. An admin needs to approve it before you can sign in and write questions.</p>
      <p class="muted">Come back later and sign in. There is nothing else to do.</p>
      <div class="row">
        <button class="btn" type="button" data-act="back-to-signin">${icon("chevronLeft")} Back to sign in</button>
        ${user ? `<button class="btn btn-quiet" type="button" data-act="signout">${icon("logout")} Sign out</button>` : ""}
      </div>
    </div>`;
}

function signedInHtml() {
  const tabs = [
    ["questions", "My questions"],
    ["password", "Password"],
    ...(user.is_admin ? [["admin", "Admin"]] : []),
  ];
  return `
    <div class="panel account-head">
      <div class="account-who">
        <span class="account-name">${escapeHtml(user.display_name)}</span>
        <span class="muted">@${escapeHtml(user.username)}</span>
        ${user.is_admin ? `<span class="badge ok">Admin</span>` : `<span class="badge">Approved</span>`}
      </div>
      <button class="btn btn-quiet small" type="button" data-act="signout">${icon("logout")} Sign out</button>
    </div>
    <div class="segmented" role="tablist" aria-label="Account sections">
      ${tabs
        .map(
          ([id, label]) =>
            `<button type="button" class="mode-btn ${section === id ? "active" : ""}" role="tab" aria-selected="${section === id}" data-act="section" data-section="${id}">${label}</button>`,
        )
        .join("")}
    </div>
    <div id="acctBody" class="stack">${sectionHtml()}</div>`;
}

function sectionHtml() {
  if (section === "password") return passwordHtml();
  if (section === "admin" && user.is_admin) return adminHtml();
  return editor ? editorHtml() : questionsHtml();
}

function refreshBody() {
  const body = $q("#acctBody");
  if (!body) return render();
  body.innerHTML = sectionHtml();
  hydrateIcons(body);
  if (editor) lookUpPickNames();
}

async function loadSection() {
  if (!user || panel !== "signed-in") return;
  try {
    if (section === "questions") {
      ({ questions: mine } = await call("GET", "/api/questions/mine", undefined, { auth: true }));
    } else if (section === "admin" && user.is_admin) {
      if (adminTab === "accounts") ({ users: adminUsers } = await call("GET", "/api/admin/users", undefined, { auth: true }));
      else ({ questions: reviewList } = await call("GET", `/api/admin/questions?status=${reviewStatus}`, undefined, { auth: true }));
    }
    loadError = "";
  } catch (err) {
    if (signedOutByServer(err)) return;
    loadError = errorText(err, OFFLINE_TEXT);
    render();
    return;
  }
  if (!editor) {
    if (loadError) render();
    else refreshBody();
  }
}

// ---------------------------------------------------------------- my questions

function choiceList(q, withNote) {
  return `<ol class="q-choices">${q.choices
    .map(
      (c, i) =>
        `<li class="${i === q.answer ? "correct" : ""}">${i === q.answer ? `<span class="visually-hidden">Correct answer: </span>${icon("check")} ` : ""}${escapeHtml(c)}</li>`,
    )
    .join("")}</ol>${withNote && q.explanation ? `<p class="muted q-explain">${escapeHtml(q.explanation)}</p>` : ""}`;
}

function questionMeta(q) {
  return `<span class="chip">${CATEGORIES[q.category] ?? escapeHtml(q.category)}</span>${q.games
    .map((g) => `<span class="chip">${GAME_LABELS[g] ?? escapeHtml(g)}</span>`)
    .join("")}${q.requires ? `<span class="chip">Needs ${escapeHtml(q.requires)}</span>` : ""}`;
}

function questionCard(q, actions, extra = "") {
  return `
    <article class="panel q-card" data-id="${q.id}">
      <div class="q-top">
        <span class="badge ${STATUS_KIND[q.status] ?? ""}">${STATUS_LABELS[q.status] ?? escapeHtml(q.status)}</span>
        <div class="row q-meta">${questionMeta(q)}</div>
      </div>
      ${q.image_url ? `<img class="q-image" src="${escapeHtml(q.image_url)}" alt="Screenshot for this question" loading="lazy">` : ""}
      ${q.image_credit ? `<p class="muted q-credit">Image credit: ${escapeHtml(q.image_credit)}</p>` : ""}
      <p class="q-prompt">${escapeHtml(q.prompt)}</p>
      ${choiceList(q, true)}
      ${q.infobase_ref ? `<p class="muted">Info base: ${escapeHtml(q.infobase_ref)}</p>` : ""}
      ${q.review_note ? `<p class="banner ${q.status === "rejected" ? "error" : ""}"><strong>Review note:</strong> ${escapeHtml(q.review_note)}</p>` : ""}
      ${extra}
      <div class="row">${actions}</div>
    </article>`;
}

function questionsHtml() {
  const head = `
    <div class="row account-bar">
      <h3 class="account-title">My questions</h3>
      <button class="btn btn-primary" type="button" data-act="new-question">${icon("plus")} New question</button>
    </div>`;
  if (!mine) return `${head}<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  if (!mine.length) {
    return `${head}<div class="empty">You have not written any questions yet. ${user.is_admin ? "As an admin, yours go live at once." : "New questions wait for an admin to review them."}</div>`;
  }
  return `${head}<div class="stack">${mine
    .map((q) => {
      const canEdit = user.is_admin || q.status !== "approved";
      return questionCard(
        q,
        `${canEdit ? `<button class="btn small" type="button" data-act="edit-mine" data-id="${q.id}">${icon("edit")} Edit</button>` : ""}
         <button class="btn btn-quiet small" type="button" data-act="delete-mine" data-id="${q.id}">${icon("trash")} Delete</button>`,
      );
    })
    .join("")}</div>`;
}

// ---------------------------------------------------------------- question form

function openEditor(mode, question) {
  editor = {
    mode, // "mine" or "admin"
    id: question?.id ?? null,
    category: question?.category ?? "general",
    games: question?.games ? [...question.games] : ["d2"],
    prompt: question?.prompt ?? "",
    image_credit: question?.image_credit ?? "",
    choices: question?.choices ? [...question.choices] : ["", ""],
    answer: question?.answer ?? 0,
    explanation: question?.explanation ?? "",
    infobase_ref: question?.infobase_ref ?? "",
    requires: question?.requires ?? "",
    // Page names for the two picker fields, filled in when chosen or looked
    // up after the form shows: "" not looked up yet, null not found.
    infobase_name: "",
    requires_name: "",
    // Image state: the path already saved, a new blob waiting to upload, or
    // a path uploaded by an earlier failed save (never uploaded twice).
    image_path: question?.image_path ?? null,
    image_url: question?.image_url ?? null,
    blob: null,
    blobUrl: null,
    ext: null,
    saving: false,
  };
  section = mode === "admin" ? "admin" : "questions";
  refreshBody();
  $q("#qPrompt")?.focus();
}

function closeEditor() {
  if (editor?.blobUrl) URL.revokeObjectURL(editor.blobUrl);
  editor = null;
  refreshBody();
}

function editorHtml() {
  const f = editor;
  const preview = f.blobUrl || f.image_url;
  return `
    <form class="panel stack q-form" data-form="question" novalidate>
      <h3 class="account-title">${f.id ? "Edit question" : "New question"}</h3>
      ${f.mode === "mine" && !user.is_admin ? `<p class="muted">Your question is reviewed by an admin before it appears in games. Editing one puts it back in the queue.</p>` : ""}

      <label class="field-label" for="qCategory">Category</label>
      <select class="field" id="qCategory" name="category">${Object.entries(CATEGORIES)
        .map(([id, label]) => `<option value="${id}" ${f.category === id ? "selected" : ""}>${label}</option>`)
        .join("")}</select>

      <fieldset class="q-games">
        <legend class="field-label">Game</legend>
        <div class="row">${Object.entries(GAME_LABELS)
          .map(
            ([id, label]) =>
              `<label class="check-row"><input type="checkbox" name="games" value="${id}" ${f.games.includes(id) ? "checked" : ""}> <span>${label}</span></label>`,
          )
          .join("")}</div>
      </fieldset>

      <label class="field-label" for="qPrompt">Question</label>
      <textarea class="field" id="qPrompt" name="prompt" rows="3" maxlength="300">${escapeHtml(f.prompt)}</textarea>

      <div class="stack q-image-box">
        <span class="field-label" id="qImgLabel">Screenshot (optional)</span>
        <div id="qPreview">${preview ? `<img class="q-image" src="${escapeHtml(preview)}" alt="Chosen screenshot preview">` : ""}</div>
        <div class="row">
          <input class="visually-hidden" id="qFile" type="file" accept="image/*" tabindex="-1" aria-hidden="true">
          <button class="btn small" type="button" data-act="pick-image" aria-describedby="qImgLabel">${icon("image")} ${preview ? "Replace image" : "Choose image"}</button>
          ${preview ? `<button class="btn btn-quiet small" type="button" data-act="remove-image">${icon("trash")} Remove image</button>` : ""}
        </div>
        <p class="hint muted">Shrunk to 1600 pixels on the longest side and saved as webp before upload. 5 MB at most.</p>
        <label class="field-label" for="qCredit">Image credit (optional)</label>
        <input class="field" id="qCredit" name="image_credit" maxlength="80" value="${escapeHtml(f.image_credit)}">
      </div>

      <fieldset class="q-choice-box stack">
        <legend class="field-label">Answer choices (pick the correct one)</legend>
        <div id="qChoices" class="stack">${choiceRows(f.choices, f.answer)}</div>
        <div><button class="btn small" type="button" data-act="add-choice" ${f.choices.length >= 6 ? "disabled" : ""}>${icon("plus")} Add choice</button></div>
      </fieldset>

      <label class="field-label" for="qExplain">Explanation (optional)</label>
      <textarea class="field" id="qExplain" name="explanation" rows="3" maxlength="600">${escapeHtml(f.explanation)}</textarea>

      ${pickFieldHtml({
        id: "qInfo",
        name: "infobase_ref",
        label: "Info base link (optional)",
        value: f.infobase_ref,
        shown: f.infobase_ref ? refLabel(f.infobase_ref, f.infobase_name) : "",
        empty: "No page linked.",
        pick: "pick-info",
        clear: "clear-info",
      })}

      ${pickFieldHtml({
        id: "qReq",
        name: "requires",
        label: "Needs paid content (optional)",
        value: f.requires,
        shown: f.requires ? refLabel(`releases:${f.requires}`, f.requires_name, { table: false }) : "",
        empty: "Free to play: no release needed.",
        pick: "pick-req",
        clear: "clear-req",
        choose: "Choose release",
      })}

      <p class="form-error" id="qError" role="alert" hidden></p>
      <div class="row">
        <button class="btn btn-primary" type="submit" ${f.saving ? "disabled" : ""}>${icon("check")} ${f.mode === "admin" ? "Save changes" : f.id ? "Save and resubmit" : "Submit question"}</button>
        <button class="btn btn-quiet" type="button" data-act="cancel-question">Cancel</button>
      </div>
    </form>`;
}

// A field whose value is chosen in the info base picker, never typed: the
// value rides in a hidden input so readForm() reads it like any other.
function pickFieldHtml({ id, name, label, value, shown, empty, pick, clear, choose = "Choose page" }) {
  return `
      <div class="stack q-pick">
        <span class="field-label" id="${id}Label">${label}</span>
        <input type="hidden" id="${id}" name="${name}" value="${escapeHtml(value)}">
        <div class="q-pick-row">
          <span class="q-pick-value${value ? "" : " muted"}" id="${id}Value">${escapeHtml(value ? shown : empty)}</span>
          <button class="btn small" type="button" data-act="${pick}" aria-describedby="${id}Label ${id}Value">${icon("book")} ${value ? "Change" : choose}</button>
          ${value ? `<button class="btn btn-quiet small" type="button" data-act="${clear}" aria-describedby="${id}Label">${icon("x")} Remove</button>` : ""}
        </div>
      </div>`;
}

// "Destinations · European Dead Zone" for "destinations:european-dead-zone".
// Before the name is looked up the slug stands in; a page that is no longer
// in the info base says so.
function refLabel(ref, name, { table = true } = {}) {
  const [t, slug] = String(ref).split(":");
  const page = name === null ? `${slug} (not found in the info base)` : name || slug;
  return table ? `${TABLE_LABELS[t] ?? t} · ${page}` : page;
}

// Fills in the names of pages the form already links to (an edited question).
function lookUpPickNames() {
  const f = editor;
  if (!f) return;
  const jobs = [
    ["infobase_ref", "infobase_name", "qInfoValue", (v) => v, true],
    ["requires", "requires_name", "qReqValue", (v) => `releases:${v}`, false],
  ];
  for (const [key, nameKey, spanId, toRef, withTable] of jobs) {
    const value = f[key];
    if (!value || f[nameKey] !== "") continue;
    const ref = toRef(value);
    const [table, slug] = ref.split(":");
    findInfobasePage(table, slug).then((page) => {
      if (editor !== f || f[key] !== value) return; // changed meanwhile
      f[nameKey] = page ? page.name : null;
      const span = $q(`#${spanId}`);
      if (span) span.textContent = refLabel(ref, f[nameKey], { table: withTable });
    });
  }
}

async function choosePage(kind) {
  readForm();
  const f = editor;
  const info = kind === "info";
  const value = info ? f.infobase_ref : f.requires;
  const [table, slug] = (info ? value : value ? `releases:${value}` : "").split(":");
  const page = await pickInfobasePage({
    tables: info ? Object.keys(TABLE_LABELS) : ["releases"],
    current: value ? { table, slug } : null,
    title: info ? "Link an info base page" : "Release this question needs",
  });
  if (!page || editor !== f) return;
  if (info) Object.assign(f, { infobase_ref: `${page.table}:${page.slug}`, infobase_name: page.name });
  else Object.assign(f, { requires: page.slug, requires_name: page.name });
  refreshBody();
  $q(`[data-act="${info ? "pick-info" : "pick-req"}"]`)?.focus();
}

function clearPage(kind) {
  readForm();
  if (kind === "info") Object.assign(editor, { infobase_ref: "", infobase_name: "" });
  else Object.assign(editor, { requires: "", requires_name: "" });
  refreshBody();
  $q(`[data-act="${kind === "info" ? "pick-info" : "pick-req"}"]`)?.focus();
}

function choiceRows(choices, answer) {
  return choices
    .map(
      (c, i) => `
      <div class="q-choice-row">
        <input type="radio" name="answer" value="${i}" ${i === answer ? "checked" : ""} aria-label="Choice ${i + 1} is correct">
        <input class="field" name="choice" maxlength="120" value="${escapeHtml(c)}" aria-label="Choice ${i + 1}" placeholder="Choice ${i + 1}">
        <button class="btn btn-quiet small" type="button" data-act="remove-choice" data-i="${i}" ${choices.length <= 2 ? "disabled" : ""} aria-label="Remove choice ${i + 1}">${icon("x")}</button>
      </div>`,
    )
    .join("");
}

// Pulls what is typed into the form back into `editor`, so a re-render
// (adding or removing a choice) does not lose it.
function readForm() {
  const form = $q('[data-form="question"]');
  if (!form || !editor) return;
  const f = editor;
  f.category = form.category.value;
  f.games = [...form.querySelectorAll('[name="games"]:checked')].map((i) => i.value);
  f.prompt = form.prompt.value;
  f.image_credit = form.image_credit.value;
  f.choices = [...form.querySelectorAll('[name="choice"]')].map((i) => i.value);
  f.answer = Number(form.querySelector('[name="answer"]:checked')?.value ?? 0);
  f.explanation = form.explanation.value;
  f.infobase_ref = form.infobase_ref.value;
  f.requires = form.requires.value;
}

function formError(text) {
  const el = $q("#qError");
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

function checkForm() {
  const f = editor;
  if (!f.games.length) return "Pick Destiny 1, Destiny 2 or both.";
  const prompt = f.prompt.trim();
  if (prompt.length < 3 || prompt.length > 300) return "The question needs 3 to 300 characters.";
  const choices = f.choices.map((c) => c.trim());
  if (choices.some((c) => !c)) return "Fill in every choice, or remove the empty ones.";
  if (new Set(choices.map((c) => c.toLowerCase())).size !== choices.length) return "Choices must all be different.";
  if (f.answer < 0 || f.answer >= choices.length) return "Mark which choice is correct.";
  if (f.infobase_ref.trim() && !/^[a-z_]+:[a-z0-9-]+$/i.test(f.infobase_ref.trim())) return "The info base link must look like table:slug.";
  return "";
}

async function saveQuestion() {
  if (!online()) return formError(OFFLINE_TEXT);
  readForm();
  const f = editor;
  const problem = checkForm();
  if (problem) return formError(problem);
  formError("");
  f.saving = true;
  const submit = $q('[data-form="question"] [type="submit"]');
  if (submit) submit.disabled = true;

  try {
    if (f.blob) {
      const target = await call(
        "POST",
        "/api/questions/upload",
        { content_type: f.blob.type, size: f.blob.size },
        { auth: true },
      );
      await putImage(target.url, f.blob);
      f.image_path = target.path;
      f.image_url = target.image_url;
      f.blob = null; // uploaded once; a retry after a failed save reuses it
    }
    const fields = {
      category: f.category,
      games: f.games,
      prompt: f.prompt.trim(),
      image_path: f.image_path,
      image_credit: f.image_credit.trim() || null,
      choices: f.choices.map((c) => c.trim()),
      answer: f.answer,
      explanation: f.explanation.trim() || null,
      infobase_ref: f.infobase_ref.trim().toLowerCase() || null,
      requires: f.requires.trim().toLowerCase() || null,
    };
    if (f.mode === "admin") {
      await call("PATCH", "/api/admin/questions", { id: f.id, edit: fields }, { auth: true });
    } else if (f.id) {
      await call("PATCH", "/api/questions/mine", { id: f.id, ...fields }, { auth: true });
    } else {
      await call("POST", "/api/questions/mine", fields, { auth: true });
    }
    toast(f.mode === "admin" ? "Question saved." : user.is_admin ? "Question saved and live." : "Question sent for review.", { kind: "ok" });
    const mode = f.mode;
    closeEditor();
    if (mode === "admin") adminTab = "review";
    await loadSection();
  } catch (err) {
    f.saving = false;
    if (submit) submit.disabled = false;
    if (signedOutByServer(err)) return;
    formError(errorText(err, OFFLINE_TEXT));
  }
}

async function putImage(url, blob) {
  // Same body shape the storage client sends for a signed upload.
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", blob);
  let res;
  try {
    res = await fetch(url, { method: "PUT", headers: { "x-upsert": "false" }, body });
  } catch {
    throw new ApiError(0, "offline", OFFLINE_TEXT);
  }
  if (!res.ok) throw new ApiError(res.status, "upload_failed", "The image did not upload. Try again.");
}

// ---------------------------------------------------------------- image resize

async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to an <img>, which reads a few more formats.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Scales so the longest side is at most 1600 px, never upscaling, then
// encodes webp at 0.85 (jpeg where the browser cannot) and steps the quality
// down if it is still over 5 MB.
async function shrink(file) {
  const bitmap = await loadBitmap(file);
  const w = bitmap.width || bitmap.naturalWidth;
  const h = bitmap.height || bitmap.naturalHeight;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  for (const quality of [0.85, 0.7, 0.55]) {
    let blob = await toBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("too_big");
}

async function pickImage(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) return formError("Choose an image file.");
  formError("");
  try {
    const blob = await shrink(file);
    readForm();
    if (editor.blobUrl) URL.revokeObjectURL(editor.blobUrl);
    editor.blob = blob;
    editor.blobUrl = URL.createObjectURL(blob);
    refreshBody();
  } catch {
    formError("That image could not be read or is too large. Try a smaller one.");
  }
}

// ---------------------------------------------------------------- password

function passwordHtml() {
  return `
    <form class="panel stack account-card" data-form="password" autocomplete="on">
      <h3 class="account-title">Change password</h3>
      <p class="muted">Changing it signs you out everywhere else.</p>
      <input type="text" name="username" autocomplete="username" value="${escapeHtml(user?.username ?? "")}" hidden aria-hidden="true" tabindex="-1">
      <label class="field-label" for="pwCur">Current password</label>
      <input class="field" id="pwCur" name="current" type="password" autocomplete="current-password" required maxlength="200">
      <label class="field-label" for="pwNew">New password</label>
      <input class="field" id="pwNew" name="next" type="password" autocomplete="new-password" required minlength="10" maxlength="72">
      <p class="hint muted">At least 10 characters, mixing letters with numbers or symbols (or 16 or more characters).</p>
      <p class="form-error" id="pwError" role="alert" hidden></p>
      <div><button class="btn btn-primary" type="submit">${icon("check")} Change password</button></div>
    </form>`;
}

// ---------------------------------------------------------------- admin

function adminHtml() {
  return `
    <div class="segmented" role="tablist" aria-label="Admin sections">
      <button type="button" class="mode-btn ${adminTab === "accounts" ? "active" : ""}" role="tab" aria-selected="${adminTab === "accounts"}" data-act="admin-tab" data-tab="accounts">Accounts</button>
      <button type="button" class="mode-btn ${adminTab === "review" ? "active" : ""}" role="tab" aria-selected="${adminTab === "review"}" data-act="admin-tab" data-tab="review">Questions</button>
    </div>
    ${editor ? editorHtml() : adminTab === "accounts" ? accountsHtml() : reviewHtml()}`;
}

function accountsHtml() {
  if (!adminUsers) return `<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  if (!adminUsers.length) return `<div class="empty">No accounts yet.</div>`;
  const pending = adminUsers.filter((u) => !u.is_approved).length;
  return `
    <p class="muted">${pending ? `${pending} waiting for approval.` : "Nobody is waiting for approval."}</p>
    <div class="stack">${adminUsers
      .map((u) => {
        const self = u.id === user.id;
        const btn = (act, label, ic, extra = "") =>
          `<button class="btn small ${extra}" type="button" data-act="${act}" data-id="${u.id}">${icon(ic)} ${label}</button>`;
        return `
        <article class="panel u-card" data-id="${u.id}">
          <div class="u-top">
            <span class="account-name">${escapeHtml(u.display_name)}</span>
            <span class="muted">@${escapeHtml(u.username)}</span>
            ${u.is_approved ? `<span class="badge ok">Approved</span>` : `<span class="badge warn">Pending</span>`}
            ${u.is_admin ? `<span class="badge">Admin</span>` : ""}
            ${self ? `<span class="badge">You</span>` : ""}
          </div>
          <p class="muted u-line">${escapeHtml(u.email)} · joined ${escapeHtml(relativeTime(u.created_at))}${u.last_login_at ? ` · last sign in ${escapeHtml(relativeTime(u.last_login_at))}` : ""}</p>
          <div class="row">
            ${!u.is_approved ? btn("user-approve", "Approve", "check", "btn-primary") : ""}
            ${u.is_approved && !self ? btn("user-revoke", "Revoke", "x") : ""}
            ${u.is_approved && !u.is_admin ? btn("user-make-admin", "Make admin", "shield") : ""}
            ${u.is_admin && !self ? btn("user-remove-admin", "Remove admin", "shield") : ""}
            ${!self ? btn("user-delete", "Delete", "trash", "btn-quiet") : ""}
          </div>
        </article>`;
      })
      .join("")}</div>`;
}

function reviewHtml() {
  const tabs = ["pending", "approved", "rejected"]
    .map(
      (s) =>
        `<button type="button" class="chip ${reviewStatus === s ? "active" : ""}" aria-pressed="${reviewStatus === s}" data-act="review-status" data-status="${s}">${STATUS_LABELS[s]}</button>`,
    )
    .join("");
  const head = `<div class="row">${tabs}</div>`;
  if (!reviewList) return `${head}<p class="muted"><span class="spinner" aria-hidden="true"></span> Loading</p>`;
  if (!reviewList.length) return `${head}<div class="empty">No ${reviewStatus} questions.</div>`;
  return `${head}<div class="stack">${reviewList
    .map((q) => {
      const author = q.author ? `${escapeHtml(q.author.display_name)} (@${escapeHtml(q.author.username)})` : "a deleted account";
      const note = `
        <label class="field-label" for="note-${q.id}">Note to the author${q.status === "pending" ? " (needed to reject)" : ""}</label>
        <input class="field" id="note-${q.id}" data-note maxlength="300" value="${escapeHtml(q.review_note ?? "")}">`;
      return questionCard(
        q,
        `${q.status !== "approved" ? `<button class="btn btn-primary small" type="button" data-act="q-approve" data-id="${q.id}">${icon("check")} Approve</button>` : ""}
         ${q.status !== "rejected" ? `<button class="btn small" type="button" data-act="q-reject" data-id="${q.id}">${icon("x")} Reject</button>` : ""}
         <button class="btn small" type="button" data-act="q-edit" data-id="${q.id}">${icon("edit")} Edit</button>
         <button class="btn btn-quiet small" type="button" data-act="q-delete" data-id="${q.id}">${icon("trash")} Delete</button>`,
        `<p class="muted">By ${author}</p>${note}`,
      );
    })
    .join("")}</div>`;
}

// ---------------------------------------------------------------- confirm modal

function ensureConfirm() {
  if (document.getElementById("accountConfirm")) return;
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop hidden";
  wrap.id = "accountConfirm";
  wrap.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="accountConfirmTitle">
      <h3 id="accountConfirmTitle" class="account-title"></h3>
      <p id="accountConfirmText" class="muted"></p>
      <div class="row">
        <button class="btn btn-primary" type="button" id="accountConfirmOk">Confirm</button>
        <button class="btn btn-quiet" type="button" id="accountConfirmNo">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
}

function confirmDialog(title, text, okLabel = "Confirm") {
  ensureConfirm();
  document.getElementById("accountConfirmTitle").textContent = title;
  document.getElementById("accountConfirmText").textContent = text;
  const ok = document.getElementById("accountConfirmOk");
  const no = document.getElementById("accountConfirmNo");
  const backdrop = document.getElementById("accountConfirm");
  ok.textContent = okLabel;
  return new Promise((resolve) => {
    const done = (value) => {
      ok.removeEventListener("click", yes);
      no.removeEventListener("click", cancel);
      backdrop.removeEventListener("click", outside);
      closeModal("accountConfirm");
      resolve(value);
    };
    const yes = () => done(true);
    const cancel = () => done(false);
    const outside = (e) => e.target === backdrop && done(false);
    ok.addEventListener("click", yes);
    no.addEventListener("click", cancel);
    backdrop.addEventListener("click", outside);
    openModal("accountConfirm");
    ok.focus();
  });
}

// ---------------------------------------------------------------- events

function authError(text) {
  const el = $q("#acctError");
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

// The sign in happens over fetch, with no page load, so the browser's password
// manager cannot always tell that it worked. Once the server has accepted the
// details, say so outright: in Edge and Chrome this opens the "save password"
// prompt (or updates a saved one). Other browsers go by the form itself.
function offerToSave(id, password, name) {
  if (!("PasswordCredential" in window) || !navigator.credentials?.store || !id || !password) return;
  navigator.credentials
    .store(new window.PasswordCredential({ id, password, name: name || id }))
    .catch(() => {}); // saving is off, or the person said no
}

async function onSubmit(e) {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const data = Object.fromEntries(new FormData(form));
  if (kind === "question") return saveQuestion();
  if (!online()) return (kind === "password" ? pwError : authError)(OFFLINE_TEXT);
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;

  try {
    if (kind === "signin") {
      authError("");
      const remember = form.remember.checked;
      const res = await call("POST", "/api/auth/login", { username: data.username, password: data.password, remember });
      setToken(res.token, remember);
      setUser(res.user);
      offerToSave(data.username, data.password, res.user?.display_name);
      panel = "signed-in";
      section = "questions";
      render();
      loadSection();
    } else if (kind === "register") {
      authError("");
      await call("POST", "/api/auth/register", data);
      waitingFor = String(data.username).toLowerCase();
      offerToSave(waitingFor, data.password, data.display_name);
      panel = "waiting";
      render();
    } else if (kind === "password") {
      pwError("");
      await call("POST", "/api/auth/password", { current: data.current, next: data.next }, { auth: true });
      offerToSave(user?.username, data.next, user?.display_name);
      form.reset();
      toast("Password changed. Other devices were signed out.", { kind: "ok" });
    }
  } catch (err) {
    if (kind === "signin" && err.code === "pending_approval") {
      // The password was right; only the approval is missing.
      offerToSave(data.username, data.password);
      waitingFor = String(data.username).includes("@") ? "" : String(data.username).toLowerCase();
      panel = "waiting";
      render();
      return;
    }
    if (kind !== "signin" && kind !== "register" && signedOutByServer(err)) return;
    (kind === "password" ? pwError : authError)(errorText(err, OFFLINE_TEXT));
    button.disabled = false;
  }
}

function pwError(text) {
  const el = $q("#pwError");
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

function onInput(e) {
  // A light hint under the password box; the server has the real rules.
  if (e.target.id === "rgPass") {
    const v = e.target.value;
    const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length;
    const ok = v.length >= 10 && (kinds >= 2 || v.length >= 16);
    const out = $q("#rgStrength");
    if (out) out.textContent = v ? (ok ? "Looks good." : "Not strong enough yet.") : "";
  }
}

function onChange(e) {
  if (e.target.id === "qFile") pickImage(e.target.files?.[0]);
}

async function onClick(e) {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  const id = btn.dataset.id;

  switch (act) {
    case "auth-tab":
      authTab = btn.dataset.tab;
      return render();
    case "back-to-signin":
      if (user) {
        clearToken();
        setUser(null);
      }
      authTab = "signin";
      panel = "auth";
      return render();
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
      return render();
    case "section":
      if (editor) closeEditor();
      section = btn.dataset.section;
      render();
      return loadSection();
    case "admin-tab":
      if (editor) closeEditor();
      adminTab = btn.dataset.tab;
      refreshBody();
      return loadSection();
    case "review-status":
      reviewStatus = btn.dataset.status;
      reviewList = null;
      refreshBody();
      return loadSection();

    case "new-question":
      return openEditor("mine", null);
    case "edit-mine":
      return openEditor("mine", mine.find((q) => q.id === id));
    case "q-edit":
      return openEditor("admin", reviewList.find((q) => q.id === id));
    case "cancel-question":
      return closeEditor();
    case "add-choice":
      readForm();
      if (editor.choices.length < 6) editor.choices.push("");
      refreshBody();
      return $q("#qChoices").lastElementChild?.querySelector('[name="choice"]')?.focus();
    case "remove-choice": {
      readForm();
      const i = Number(btn.dataset.i);
      if (editor.choices.length > 2) {
        editor.choices.splice(i, 1);
        if (editor.answer === i) editor.answer = 0;
        else if (editor.answer > i) editor.answer -= 1;
      }
      return refreshBody();
    }
    case "pick-image":
      return $q("#qFile")?.click();
    case "pick-info":
      return choosePage("info");
    case "pick-req":
      return choosePage("req");
    case "clear-info":
      return clearPage("info");
    case "clear-req":
      return clearPage("req");
    case "remove-image":
      readForm();
      if (editor.blobUrl) URL.revokeObjectURL(editor.blobUrl);
      Object.assign(editor, { blob: null, blobUrl: null, image_path: null, image_url: null });
      return refreshBody();

    case "delete-mine":
      return removeQuestion(`/api/questions/mine?id=${id}`, "Delete this question?", () => (mine = mine.filter((q) => q.id !== id)));
    case "q-delete":
      return removeQuestion(`/api/admin/questions?id=${id}`, "Delete this question?", () => (reviewList = reviewList.filter((q) => q.id !== id)));
    case "q-approve":
    case "q-reject":
      return reviewQuestion(id, act === "q-approve" ? "approve" : "reject", btn);

    case "user-approve":
      return userAction(id, "approve");
    case "user-revoke":
      if (!(await confirmDialog("Revoke this account?", "They are signed out and can no longer write questions.", "Revoke"))) return;
      return userAction(id, "revoke");
    case "user-make-admin":
      if (!(await confirmDialog("Make this account an admin?", "Admins can approve accounts and questions.", "Make admin"))) return;
      return userAction(id, "make_admin");
    case "user-remove-admin":
      return userAction(id, "remove_admin");
    case "user-delete":
      if (!(await confirmDialog("Delete this account?", "The account and its sign-ins are removed. Their questions stay.", "Delete"))) return;
      return userDelete(id);
  }
}

async function removeQuestion(path, title, apply) {
  if (!(await confirmDialog(title, "The question and its image are removed for good.", "Delete"))) return;
  try {
    await call("DELETE", path, undefined, { auth: true });
    apply();
    refreshBody();
    toast("Question deleted.", { kind: "ok" });
  } catch (err) {
    if (!signedOutByServer(err)) toast(errorText(err, OFFLINE_TEXT), { kind: "error" });
  }
}

async function reviewQuestion(id, action, btn) {
  const card = btn.closest("[data-id]");
  const note = card.querySelector("[data-note]")?.value.trim() ?? "";
  if (action === "reject" && !note) {
    toast("Write a note so the author knows why.", { kind: "error" });
    card.querySelector("[data-note]")?.focus();
    return;
  }
  try {
    await call("PATCH", "/api/admin/questions", { id, action, note }, { auth: true });
    reviewList = reviewList.filter((q) => q.id !== id);
    refreshBody();
    toast(action === "approve" ? "Question approved." : "Question rejected.", { kind: "ok" });
  } catch (err) {
    if (!signedOutByServer(err)) toast(errorText(err, OFFLINE_TEXT), { kind: "error" });
  }
}

async function userAction(id, action) {
  try {
    const { user: updated } = await call("PATCH", "/api/admin/users", { user_id: id, action }, { auth: true });
    adminUsers = adminUsers.map((u) => (u.id === id ? updated : u));
    // Keep pending accounts on top.
    adminUsers.sort((a, b) => Number(a.is_approved) - Number(b.is_approved) || String(b.created_at).localeCompare(a.created_at));
    refreshBody();
    toast("Account updated.", { kind: "ok" });
  } catch (err) {
    if (!signedOutByServer(err)) toast(errorText(err, OFFLINE_TEXT), { kind: "error" });
  }
}

async function userDelete(id) {
  try {
    await call("DELETE", `/api/admin/users?user_id=${id}`, undefined, { auth: true });
    adminUsers = adminUsers.filter((u) => u.id !== id);
    refreshBody();
    toast("Account deleted.", { kind: "ok" });
  } catch (err) {
    if (!signedOutByServer(err)) toast(errorText(err, OFFLINE_TEXT), { kind: "error" });
  }
}
