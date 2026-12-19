// Player settings, kept in this browser. Storage key destinycorridors.settings
// holds { name, auto_submit, auto_replay, show_timer }. There is no difficulty
// setting anywhere on this site.

import { call, errorText } from "./api.js";
import { openModal, $ } from "./ui.js";

const STORAGE = "destinycorridors.settings";

const DEFAULTS = { name: null, auto_submit: false, auto_replay: false, show_timer: true };

let current = null;
const listeners = new Set();

function load() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE) ?? "{}") ?? {};
  } catch {
    // Unreadable or blocked storage: the defaults.
  }
  const out = { ...DEFAULTS };
  if (typeof saved.name === "string" && saved.name.trim()) out.name = saved.name.trim();
  out.auto_submit = saved.auto_submit === true;
  out.auto_replay = saved.auto_replay === true;
  if (saved.show_timer === false) out.show_timer = false;
  // Adding scores automatically needs a name to add them under.
  if (!out.name) out.auto_submit = false;
  return out;
}

export function getSettings() {
  current ??= load();
  return { ...current };
}

export function saveSettings(changes) {
  const before = getSettings();
  current = { ...before, ...changes };
  if (typeof current.name === "string") current.name = current.name.trim() || null;
  if (!current.name) current.auto_submit = false;
  try {
    localStorage.setItem(STORAGE, JSON.stringify(current));
  } catch {
    // Kept for this page view only.
  }
  render();
  const after = getSettings();
  for (const fn of listeners) {
    try {
      fn(after, before);
    } catch (err) {
      console.warn("settings listener failed:", err);
    }
  }
  return after;
}

// fn(settings, previous) runs after every save. Returns an unsubscribe.
export function onSettingsChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* The modal. Only wired when its markup is on the page. */

function render() {
  if (!$("settingsModal")) return;
  const s = getSettings();
  $("clearNameBtn")?.classList.toggle("hidden", !s.name);
  if ($("savedName")) $("savedName").textContent = `Now: ${s.name ?? "Not set"}`;

  document.querySelectorAll("#settingsModal [data-setting]").forEach((el) => {
    const on = s[el.dataset.setting];
    el.setAttribute("aria-checked", String(on));
    const state = el.querySelector(".switch-state");
    if (state) state.textContent = on ? "On" : "Off";
  });
  const auto = document.querySelector('#settingsModal [data-setting="auto_submit"]');
  if (auto) auto.disabled = !s.name;
  $("autoNote")?.classList.toggle("hidden", Boolean(s.name));
}

async function onSaveName(event) {
  event.preventDefault();
  const input = $("settingsName");
  const msg = $("nameMsg");
  const name = input.value.trim();
  if (!name) {
    msg.textContent = "Enter a name.";
    input.focus();
    return;
  }
  $("saveNameBtn").disabled = true;
  msg.textContent = "";
  try {
    // The server cleans and checks it, the same check a submission gets.
    const result = await call("POST", "/api/leaderboard/name", { name });
    saveSettings({ name: result?.name ?? name });
    input.value = "";
    msg.textContent = "Saved.";
  } catch (err) {
    msg.textContent = errorText(err, "Checking a name needs a connection.");
  } finally {
    $("saveNameBtn").disabled = false;
  }
}

export function openSettings() {
  if ($("nameMsg")) $("nameMsg").textContent = "";
  if ($("settingsName")) $("settingsName").value = "";
  render();
  openModal("settingsModal");
}

export function initSettings() {
  $("settingsBtn")?.addEventListener("click", openSettings);
  $("nameForm")?.addEventListener("submit", onSaveName);
  $("clearNameBtn")?.addEventListener("click", () => {
    saveSettings({ name: null });
    $("nameMsg").textContent = "Name cleared.";
  });
  document.querySelectorAll("#settingsModal [data-setting]").forEach((el) => {
    el.addEventListener("click", () => saveSettings({ [el.dataset.setting]: !getSettings()[el.dataset.setting] }));
  });
  render();
}
