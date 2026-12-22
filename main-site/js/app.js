// The page's entry point. It sets up the theme and its modal, the modal
// close behaviour, the top bar, the tab tray and the router, then shows the
// view the address names. Each view's module is loaded the first time it is
// shown, and links that open something on boot (a replay or a party invite)
// are handled once the first view is up.

import { COLOR_THEMES, applyColorTheme, applyMode, getStoredColorTheme, getStoredMode, getModePreference, initTheme } from "./theme.js";
import { hydrateIcons, openModal, closeModal, closeTopModal, toast } from "./ui.js";
import { initUpdateBar } from "./update-bar.js";
import { initSettings } from "./settings.js";
import { initTray, setActiveTab, VIEWS } from "./tray.js";
import { initRouter, navigate, onPathChange, onRoute, pathForView, routeParts, viewFromPath } from "./router.js";
import { initSearchSuggest } from "./search-suggest.js";
import { startSmoothCaret } from "./smooth-caret.js";
import { preloadPicture, showPictures, startPictureSafetyNet } from "./image-blob.js";

/* Theme modal, per uwuapps-theme.md section 6. */

// Draws one swatch button for every colour theme into the theme modal, and
// wires the swatches and the light / dark / time mode buttons to apply the
// choice and refresh the modal.
function buildThemeModal() {
  const swatchGrid = document.getElementById("swatchGrid");
  swatchGrid.innerHTML = COLOR_THEMES.map((theme) => {
    return `
      <button class="swatch" data-theme-id="${theme.id}" style="--swatch-color:${theme.hex}" type="button" aria-label="${theme.label}">
        <span class="swatch-dot"></span>
        <span class="swatch-label">${theme.label}</span>
      </button>`;
  }).join("");

  syncThemeModalState();

  swatchGrid.addEventListener("click", (event) => {
    const swatchButton = event.target.closest("[data-theme-id]");
    if (!swatchButton) {
      return;
    }
    applyColorTheme(swatchButton.dataset.themeId);
    syncThemeModalState();
  });

  document.getElementById("modeToggle").addEventListener("click", (event) => {
    const modeButton = event.target.closest("[data-mode]");
    if (!modeButton) {
      return;
    }
    applyMode(modeButton.dataset.mode);
    syncThemeModalState();
  });

  // A tab left open across 09:00 or 18:00 re-resolves itself; redraw the
  // modal so the note and pressed state stay in step with the change.
  document.addEventListener("uwu:modechange", syncThemeModalState);
}

// Makes the theme modal show the saved choices: which swatch is active,
// which mode button is pressed, and the "following the clock" note.
function syncThemeModalState() {
  const activeTheme = getStoredColorTheme();
  const activePreference = getModePreference();
  const resolvedMode = getStoredMode();

  document.querySelectorAll("#swatchGrid .swatch").forEach((swatchElement) => {
    swatchElement.classList.toggle("active", swatchElement.dataset.themeId === activeTheme);
  });
  document.querySelectorAll("#modeToggle .mode-btn").forEach((modeButton) => {
    const isActive = modeButton.dataset.mode === activePreference;
    modeButton.classList.toggle("active", isActive);
    modeButton.setAttribute("aria-pressed", String(isActive));
  });

  const modeNote = document.getElementById("modeNote");
  if (modeNote) {
    modeNote.hidden = activePreference !== "time";
    if (activePreference === "time") {
      modeNote.textContent = `Following the clock. It's ${resolvedMode} right now.`;
    }
  }

  updateThemeButtonIcon();
}

// Shows a moon on the top bar's theme button in dark mode and a sun in light
// mode.
function updateThemeButtonIcon() {
  const iconSpan = document.querySelector("#themeBtn [data-icon]");
  if (!iconSpan) {
    return;
  }
  let iconName = "sun";
  if (getStoredMode() === "dark") {
    iconName = "moon";
  }
  iconSpan.setAttribute("data-icon", iconName);
  hydrateIcons(document.getElementById("themeBtn"));
}

// One listener on the document, so dialogs a view adds later (the info base
// panel, for one) close the same way as those in index.html.
function wireModals() {
  // Where the press began: a drag from inside a dialog that ends on the
  // backdrop must not close it.
  let pressStartElement = null;
  document.addEventListener(
    "pointerdown",
    (event) => {
      pressStartElement = event.target;
    },
    true,
  );
  document.addEventListener("click", (event) => {
    let closeButton = null;
    if (typeof event.target.closest === "function") {
      closeButton = event.target.closest("[data-close-modal]");
    }
    if (closeButton) {
      closeModal(closeButton.dataset.closeModal);
      return;
    }
    let clickedBackdrop = null;
    if (event.target.classList && event.target.classList.contains("modal-backdrop")) {
      clickedBackdrop = event.target;
    }
    // The second click of a double click is still about the button that opened
    // the dialog.
    if (clickedBackdrop && event.detail < 2 && pressStartElement === clickedBackdrop) {
      closeModal(clickedBackdrop.id);
    }
  });
  document.getElementById("themeBtn").addEventListener("click", () => {
    openModal("themeModal");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeTopModal();
    }
  });
}

/* Router. Each view's module is imported on first show, so one broken or
   missing feature shows an error inside its own view and never stops the
   page from booting. */

// Each view's loaded module by view name, or null when it failed to load.
const mountedViews = new Map();
// The name of the view that is showing now.
let currentViewName = null;

// Returns the page section that holds the named view.
function sectionOfView(name) {
  return document.getElementById(`view-${name}`);
}

// Fills a view's section with a "could not load" banner and logs why.
function showViewError(sectionElement, name, error) {
  console.warn(`view ${name} failed to load:`, error);
  sectionElement.innerHTML = `
    <div class="banner error" role="alert">
      <span class="banner-icon" data-icon="alert"></span>
      <span>This part of the site didn't load. Check your connection and reload the page.</span>
    </div>`;
  hydrateIcons(sectionElement);
}

// Imports a view's module the first time it is needed and calls its mount
// function, if it has one. The result is remembered, so later calls return
// the same module (or null when loading failed).
async function loadView(name) {
  const sectionElement = sectionOfView(name);
  if (mountedViews.has(name)) {
    return mountedViews.get(name);
  }
  let viewModule = null;
  try {
    let moduleFileName = name;
    if (name === "boards") {
      moduleFileName = "leaderboard";
    }
    viewModule = await import(`./${moduleFileName}.js`);
    if (typeof viewModule.mount === "function") {
      await viewModule.mount(sectionElement);
    }
    hydrateIcons(sectionElement);
  } catch (error) {
    viewModule = null;
    showViewError(sectionElement, name, error);
  }
  mountedViews.set(name, viewModule);
  return viewModule;
}

// Shows the Destinillion credits in the footer only on Destinillion's own
// page (/games/destinillion), and hides them everywhere else.
function showFooterCreditsForPath() {
  const creditsElement = document.getElementById("footDestinillionCredits");
  if (creditsElement === null) {
    return;
  }
  const pathParts = routeParts();
  let isDestinillionPage = false;
  if (pathParts.length >= 2 && pathParts[0] === "games" && pathParts[1] === "destinillion") {
    isDestinillionPage = true;
  }
  creditsElement.hidden = !isDestinillionPage;
}

// Shows the named view and hides the others. updateUrl moves the address to
// the view's path, as a new history entry.
export async function showView(name, { updateUrl = true } = {}) {
  if (!VIEWS.includes(name)) {
    name = "home";
  }

  // A shared score page that is open ends first (it puts back the views it
  // hid, and this function then shows the right one).
  const openScoreSection = document.getElementById("view-score");
  let wasScoreOpen = false;
  if (openScoreSection && !openScoreSection.hidden) {
    wasScoreOpen = true;
    const scoreView = await import("./engine/score-view.js");
    scoreView.closeScoreView();
  }

  for (const viewName of VIEWS) {
    const sectionElement = sectionOfView(viewName);
    if (sectionElement) {
      sectionElement.hidden = viewName !== name;
    }
  }
  // A replay is not a tab, but it covers the page; leaving for a tab ends it.
  // So does a shared score page (js/engine/score-view.js).
  for (const coverId of ["view-replay", "view-score"]) {
    const coverSection = document.getElementById(coverId);
    if (coverSection) {
      coverSection.hidden = true;
    }
  }

  setActiveTab(name);
  // Silent: this function is already showing the view the path names.
  if (updateUrl && (wasScoreOpen || viewFromPath() !== name)) {
    navigate(pathForView(name), { silent: true });
  }

  currentViewName = name;
  const viewModule = await loadView(name);
  // Somebody may have moved on while the module loaded.
  if (currentViewName !== name) {
    return;
  }
  try {
    if (viewModule !== null && viewModule !== undefined && typeof viewModule.show === "function") {
      await viewModule.show();
    }
  } catch (error) {
    console.warn(`view ${name} show failed:`, error);
  }
  document.dispatchEvent(new CustomEvent("dct:view", { detail: { name } }));
}

// The top bar's search: the info base, Bungie data, every kind.
async function searchEverything(text) {
  await showView("infobase");
  try {
    const infobaseModule = mountedViews.get("infobase");
    if (infobaseModule !== null && infobaseModule !== undefined && typeof infobaseModule.searchEverything === "function") {
      infobaseModule.searchEverything(text);
    }
  } catch (error) {
    console.warn("search failed:", error);
  }
}

// The top bar: the logo goes home without a page load, and the search box
// looks across the info base. As the person types, the box suggests pages,
// games and entries to go straight to (js/search-suggest.js).
function initTopBar() {
  const brandLink = document.getElementById("brandLink");
  if (brandLink) {
    brandLink.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      showView("home");
    });
  }
  const searchForm = document.getElementById("topSearch");
  if (searchForm) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const searchInput = searchForm.querySelector("input");
      const searchText = searchInput.value.trim();
      if (!searchText) {
        searchInput.focus();
        return;
      }
      searchEverything(searchText);
      searchInput.blur();
    });
    initSearchSuggest({ onSearchEverything: searchEverything });
  }
}

/* Links that open something on boot: a shared score, a replay, or a party. */

// Opens the score page for the address if it is a shared score link,
// /s/<id> (a broken one says so). Returns whether the address was one. A
// failure shows a toast and never stops the page.
async function openScoreAddress() {
  try {
    const { readScoreLinkPath } = await import("./engine/score-message.js");
    const scoreLink = readScoreLinkPath(location.pathname);
    if (scoreLink === null) {
      return false;
    }
    const scoreView = await import("./engine/score-view.js");
    if (scoreLink.kind === "short") {
      await scoreView.openScoreLink(scoreLink.id);
    } else {
      scoreView.showBrokenScoreLink();
    }
  } catch (error) {
    console.warn("score link failed:", error);
    toast("Couldn't open that score link.", { kind: "error" });
  }
  return true;
}

// Looks at the address for a shared score (/s/<id>), a replay link (?r= or
// ?watch=) or a party invite (?join= or /join?id=) and opens it. A failure
// shows a toast and never stops the page.
async function openLinks() {
  const queryParameters = new URLSearchParams(location.search);

  if (location.pathname.startsWith("/s/")) {
    const isScoreAddress = await openScoreAddress();
    if (isScoreAddress) {
      return;
    }
  }

  if (queryParameters.has("r") || queryParameters.has("watch")) {
    try {
      const [{ readReplayLink }, { openReplayLink }] = await Promise.all([
        import("./engine/share.js"),
        import("./engine/replay-view.js"),
      ]);
      const replayLink = await readReplayLink(queryParameters);
      if (replayLink) {
        await openReplayLink(replayLink);
      }
    } catch (error) {
      console.warn("replay link failed:", error);
      toast("Couldn't open that replay link.", { kind: "error" });
    }
    return;
  }

  let partyCode = queryParameters.get("join");
  if (!partyCode) {
    if (location.pathname.replace(/\/+$/, "") === "/join") {
      partyCode = queryParameters.get("id");
    } else {
      partyCode = null;
    }
  }
  if (partyCode) {
    await showView("party", { updateUrl: false });
    try {
      const { openJoin } = await import("./party.js");
      await openJoin(partyCode);
    } catch (error) {
      console.warn("join link failed:", error);
      toast("Couldn't open that party link.", { kind: "error" });
    }
  }
}

// After the first page is up, quietly saves the info base, weapons, armor and
// the weekly schedule, so the whole site works offline from then on. Skipped
// when the device asks to save data or is already offline. Waits for an idle
// moment (or three seconds where the browser has no idle callback) so it
// never competes with the page the person opened.
function prefetchForOfflineWhenIdle() {
  const connection = navigator.connection;
  if (connection && connection.saveData) {
    return;
  }
  if (navigator.onLine === false) {
    return;
  }
  const startPrefetch = async () => {
    try {
      const weeklyModule = await import("./weekly.js");
      await weeklyModule.loadWeekly();
    } catch (error) {
      console.warn("weekly prefetch failed:", error);
    }
    try {
      const infobaseModule = await import("./infobase.js");
      await infobaseModule.prefetchForOffline();
    } catch (error) {
      console.warn("info base prefetch failed:", error);
    }
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(startPrefetch, { timeout: 10000 });
  } else {
    window.setTimeout(startPrefetch, 3000);
  }
}

// Starts everything, in order, and shows the first view.
function boot() {
  // The header logo and the home page's Ghost are shown as blob: pictures
  // too; fetch them first so they are ready by the time the page draws. The
  // safety net swaps any other site picture an <img> gets later.
  preloadPicture("/DCT-192-v2.png");
  preloadPicture("/images/ghost.png");
  showPictures(document.body);
  startPictureSafetyNet();
  initTheme();
  hydrateIcons();
  updateThemeButtonIcon();
  buildThemeModal();
  wireModals();
  startSmoothCaret();

  initTray((name) => {
    return showView(name);
  });
  initTopBar();
  initSettings();
  initUpdateBar();

  initRouter();
  showFooterCreditsForPath();
  onPathChange(showFooterCreditsForPath);
  onRoute(async () => {
    // Back and forward to a shared score page open it again; any other
    // address closes it if it is open.
    if (location.pathname.startsWith("/s/")) {
      const isScoreAddress = await openScoreAddress();
      if (isScoreAddress) {
        return;
      }
    }
    const scoreSection = document.getElementById("view-score");
    if (scoreSection && !scoreSection.hidden) {
      const scoreView = await import("./engine/score-view.js");
      scoreView.closeScoreView();
    }
    const viewName = viewFromPath();
    if (viewName !== currentViewName) {
      showView(viewName, { updateUrl: false });
    }
  });

  showView(viewFromPath(), { updateUrl: false }).then(openLinks).then(prefetchForOfflineWhenIdle);
}

boot();
