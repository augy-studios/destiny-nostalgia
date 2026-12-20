import { COLOR_THEMES, applyColorTheme, applyMode, getStoredColorTheme, getStoredMode, getModePreference, initTheme } from "./theme.js";
import { hydrateIcons, openModal, closeModal, closeTopModal, toast } from "./ui.js";
import { initUpdateBar } from "./update-bar.js";
import { initSettings } from "./settings.js";
import { initTray, setActiveTab, VIEWS } from "./tray.js";
import { initRouter, navigate, onRoute, pathForView, viewFromPath } from "./router.js";

/* Theme modal, per uwuapps-theme.md section 6. */

function buildThemeModal() {
  const grid = document.getElementById("swatchGrid");
  grid.innerHTML = COLOR_THEMES.map(
    (t) => `
      <button class="swatch" data-theme-id="${t.id}" style="--swatch-color:${t.hex}" type="button" aria-label="${t.label}">
        <span class="swatch-dot"></span>
        <span class="swatch-label">${t.label}</span>
      </button>`
  ).join("");

  syncThemeModalState();

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme-id]");
    if (!btn) return;
    applyColorTheme(btn.dataset.themeId);
    syncThemeModalState();
  });

  document.getElementById("modeToggle").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mode]");
    if (!btn) return;
    applyMode(btn.dataset.mode);
    syncThemeModalState();
  });

  // A tab left open across 09:00 or 18:00 re-resolves itself; redraw the
  // modal so the note and pressed state stay in step with the change.
  document.addEventListener("uwu:modechange", syncThemeModalState);
}

function syncThemeModalState() {
  const activeTheme = getStoredColorTheme();
  const activePreference = getModePreference();
  const resolvedMode = getStoredMode();

  document.querySelectorAll("#swatchGrid .swatch").forEach((el) => {
    el.classList.toggle("active", el.dataset.themeId === activeTheme);
  });
  document.querySelectorAll("#modeToggle .mode-btn").forEach((el) => {
    const isActive = el.dataset.mode === activePreference;
    el.classList.toggle("active", isActive);
    el.setAttribute("aria-pressed", String(isActive));
  });

  const note = document.getElementById("modeNote");
  if (note) {
    note.hidden = activePreference !== "time";
    if (activePreference === "time") {
      note.textContent = `Following the clock. Currently ${resolvedMode}.`;
    }
  }

  updateThemeButtonIcon();
}

function updateThemeButtonIcon() {
  const span = document.querySelector("#themeBtn [data-icon]");
  if (!span) return;
  span.setAttribute("data-icon", getStoredMode() === "dark" ? "moon" : "sun");
  hydrateIcons(document.getElementById("themeBtn"));
}

// One listener on the document, so dialogs a view adds later (the info base
// panel, for one) close the same way as those in index.html.
function wireModals() {
  // Where the press began: a drag from inside a dialog that ends on the
  // backdrop must not close it.
  let downOn = null;
  document.addEventListener("pointerdown", (e) => (downOn = e.target), true);
  document.addEventListener("click", (e) => {
    const closer = e.target.closest?.("[data-close-modal]");
    if (closer) return closeModal(closer.dataset.closeModal);
    const backdrop = e.target.classList?.contains("modal-backdrop") ? e.target : null;
    if (backdrop && downOn === backdrop) closeModal(backdrop.id);
    return undefined;
  });
  document.getElementById("themeBtn").addEventListener("click", () => openModal("themeModal"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeTopModal();
  });
}

/* Router. Each view's module is imported on first show, so one broken or
   missing feature shows an error inside its own view and never stops the
   page from booting. */

const mounted = new Map(); // name -> module, or null while failed
let currentView = null;

const sectionOf = (name) => document.getElementById(`view-${name}`);

function viewError(el, name, err) {
  console.warn(`view ${name} failed to load:`, err);
  el.innerHTML = `
    <div class="banner error" role="alert">
      <span class="banner-icon" data-icon="alert"></span>
      <span>This part of the site could not load. Check your connection and reload the page.</span>
    </div>`;
  hydrateIcons(el);
}

async function loadView(name) {
  const el = sectionOf(name);
  if (mounted.has(name)) return mounted.get(name);
  let mod = null;
  try {
    mod = await import(`./${name === "boards" ? "leaderboard" : name}.js`);
    await mod.mount?.(el);
    hydrateIcons(el);
  } catch (err) {
    mod = null;
    viewError(el, name, err);
  }
  mounted.set(name, mod);
  return mod;
}

// updateUrl moves the address to the view's path, as a new history entry.
export async function showView(name, { updateUrl = true } = {}) {
  if (!VIEWS.includes(name)) name = "home";

  for (const v of VIEWS) {
    const el = sectionOf(v);
    if (el) el.hidden = v !== name;
  }
  // A replay is not a tab, but it covers the page; leaving for a tab ends it.
  const replay = document.getElementById("view-replay");
  if (replay) replay.hidden = true;

  setActiveTab(name);
  // Silent: this function is already showing the view the path names.
  if (updateUrl && viewFromPath() !== name) navigate(pathForView(name), { silent: true });

  currentView = name;
  const mod = await loadView(name);
  // Somebody may have moved on while the module loaded.
  if (currentView !== name) return;
  try {
    await mod?.show?.();
  } catch (err) {
    console.warn(`view ${name} show failed:`, err);
  }
  document.dispatchEvent(new CustomEvent("dct:view", { detail: { name } }));
}

// The top bar's search: the info base, Bungie data, every kind.
async function searchEverything(text) {
  await showView("infobase");
  try {
    const mod = mounted.get("infobase");
    mod?.searchEverything?.(text);
  } catch (err) {
    console.warn("search failed:", err);
  }
}

// The top bar: the logo goes home without a page load, and the search box
// looks across the info base.
function initTopBar() {
  document.getElementById("brandLink")?.addEventListener("click", (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    showView("home");
  });
  const form = document.getElementById("topSearch");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = form.querySelector("input");
    const text = input.value.trim();
    if (!text) return input.focus();
    searchEverything(text);
    input.blur();
    return undefined;
  });
}

/* Links that open something on boot: a replay, or a party. */

async function openLinks() {
  const params = new URLSearchParams(location.search);

  if (params.has("r") || params.has("watch")) {
    try {
      const [{ readReplayLink }, { openReplayLink }] = await Promise.all([
        import("./engine/share.js"),
        import("./engine/replay-view.js"),
      ]);
      const link = await readReplayLink(params);
      if (link) await openReplayLink(link);
    } catch (err) {
      console.warn("replay link failed:", err);
      toast("That replay link could not be opened.", { kind: "error" });
    }
    return;
  }

  const code = params.get("join") || (location.pathname.replace(/\/+$/, "") === "/join" ? params.get("id") : null);
  if (code) {
    await showView("party", { updateUrl: false });
    try {
      const { openJoin } = await import("./party.js");
      await openJoin(code);
    } catch (err) {
      console.warn("join link failed:", err);
      toast("That party link could not be opened.", { kind: "error" });
    }
  }
}

function boot() {
  initTheme();
  hydrateIcons();
  updateThemeButtonIcon();
  buildThemeModal();
  wireModals();

  initTray((name) => showView(name));
  initTopBar();
  initSettings();
  initUpdateBar();

  initRouter();
  onRoute(() => {
    const name = viewFromPath();
    if (name !== currentView) showView(name, { updateUrl: false });
  });

  showView(viewFromPath(), { updateUrl: false }).then(openLinks);
}

boot();
