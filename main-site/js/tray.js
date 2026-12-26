// Edge tray, per edge-tray-spec.md: open/collapse with a remembered state,
// the views as a vertical ARIA tab list with roving tabindex, the links to
// pages that stand among the buttons under it (Patch notes), and the update
// bar's height published as --banner-h (that part lives in update-bar.js).

// Namespaced per app so two apps on one origin do not share it.
const TRAY_KEY = "destinycorridors.trayOpen";

// The views with a tab, in DOM order. Must match the tab buttons and sections
// in index.html.
const TAB_VIEWS = ["home", "games", "infobase", "boards", "party", "account"];

// The views opened by a link under the tab list. They have a section in
// index.html like the others, and a link with the id "link-<view>".
const LINK_VIEWS = ["patch-notes"];

// Every view of the site, by the name its address starts with.
export const VIEWS = [...TAB_VIEWS, ...LINK_VIEWS];

// The page elements, looked up once in initTray.
let tray;
let trayTab;
let trayButtons;
// The tab the arrow keys move on from: the one selected now, or, on a view
// that has no tab, the last one that was.
let currentTabName = TAB_VIEWS[0];

// Opens or collapses the tray. Unless save is false, the choice is stored
// so the tray comes back the same way next time.
function setTray(open, { save = true } = {}) {
  tray.classList.toggle("collapsed", !open);
  trayTab.setAttribute("aria-expanded", String(open));
  let tabLabel = "Show menu";
  if (open) {
    tabLabel = "Hide menu";
  }
  trayTab.setAttribute("aria-label", tabLabel);
  // Off-screen buttons must not take focus or clicks.
  trayButtons.inert = !open;
  document.body.classList.toggle("tray-open", open);
  if (save) {
    let storedValue = "0";
    if (open) {
      storedValue = "1";
    }
    try {
      localStorage.setItem(TRAY_KEY, storedValue);
    } catch {
      // Remembered for this page view only.
    }
  }
}

// Marks one tab selected and gives it the tab stop, or marks the link of a
// view that has no tab as the current page (no tab is selected then). Does
// not show the panel; app.js owns that so the lazy mount and the dct:view
// event stay in one place.
export function setActiveTab(name, { focus = false } = {}) {
  if (!VIEWS.includes(name)) {
    return;
  }
  for (const viewName of LINK_VIEWS) {
    const link = document.getElementById(`link-${viewName}`);
    if (link === null) {
      continue;
    }
    if (viewName === name) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
  if (TAB_VIEWS.includes(name)) {
    currentTabName = name;
  }
  for (const viewName of TAB_VIEWS) {
    const tab = document.getElementById(`tab-${viewName}`);
    if (!tab) {
      continue;
    }
    tab.setAttribute("aria-selected", String(viewName === name));
    // Only one tab can be reached with the Tab key; the arrow keys move
    // between the others (roving tabindex).
    if (viewName === currentTabName) {
      tab.tabIndex = 0;
    } else {
      tab.tabIndex = -1;
    }
  }
  if (focus) {
    const selectedTab = document.getElementById(`tab-${name}`);
    if (selectedTab !== null) {
      selectedTab.focus();
    }
  }
}

// Sets the tray up: finds its elements, restores the remembered open or
// collapsed state, and wires the tab clicks, the arrow key navigation and the
// links under the tabs. onSelect(name) runs when a person picks a view by
// mouse, touch or keyboard.
export function initTray(onSelect) {
  tray = document.getElementById("tray");
  trayTab = document.getElementById("trayTab");
  trayButtons = document.getElementById("trayButtons");
  if (!tray || !trayTab || !trayButtons) {
    return;
  }

  let open = true;
  try {
    open = localStorage.getItem(TRAY_KEY) !== "0";
  } catch {
    // Open, the default.
  }
  setTray(open, { save: false });
  // The head script added this class to avoid a visible slide on load. Drop
  // it a frame later so every later toggle animates.
  requestAnimationFrame(() => {
    document.documentElement.classList.remove("tray-start-collapsed");
  });

  trayTab.addEventListener("click", () => {
    setTray(tray.classList.contains("collapsed"));
  });

  for (const viewName of LINK_VIEWS) {
    const link = document.getElementById(`link-${viewName}`);
    if (link === null) {
      continue;
    }
    link.addEventListener("click", (event) => {
      // A click that asks for a new tab or window is the browser's.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      // Safari doesn't focus a link that is clicked, and the page looks at the
      // focus to know that it was opened from here.
      link.focus({ preventScroll: true });
      if (onSelect !== null && onSelect !== undefined) {
        onSelect(viewName);
      }
    });
  }

  const tabs = tray.querySelector(".tray-views");
  tabs.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-view]");
    if (tab) {
      if (onSelect !== null && onSelect !== undefined) {
        onSelect(tab.dataset.view);
      }
    }
  });
  // The list runs top to bottom, but left and right work too.
  tabs.addEventListener("keydown", (event) => {
    const currentIndex = TAB_VIEWS.indexOf(currentTabName);
    // The position to move to for each key, before wrapping round. Keys
    // that are not listed here are ignored.
    let targetIndex = null;
    switch (event.key) {
      case "ArrowUp":
      case "ArrowLeft":
        targetIndex = currentIndex - 1;
        break;
      case "ArrowDown":
      case "ArrowRight":
        targetIndex = currentIndex + 1;
        break;
      case "Home":
        targetIndex = 0;
        break;
      case "End":
        targetIndex = TAB_VIEWS.length - 1;
        break;
      default:
        break;
    }
    if (targetIndex === null) {
      return;
    }
    event.preventDefault();
    // Wrap round: left of the first tab is the last one, and the reverse.
    const name = TAB_VIEWS[(targetIndex + TAB_VIEWS.length) % TAB_VIEWS.length];
    setActiveTab(name, { focus: true });
    if (onSelect !== null && onSelect !== undefined) {
      onSelect(name);
    }
  });
}
