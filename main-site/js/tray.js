// Edge tray, per edge-tray-spec.md: open/collapse with a remembered state,
// the views as a vertical ARIA tab list with roving tabindex, and the update
// bar's height published as --banner-h (that part lives in update-bar.js).

// Namespaced per app so two apps on one origin do not share it.
const TRAY_KEY = "destinycorridors.trayOpen";

// In DOM order. Must match the tab buttons and sections in index.html.
export const VIEWS = ["home", "games", "infobase", "boards", "party", "account"];

let tray;
let trayTab;
let trayButtons;
let current = VIEWS[0];

function setTray(open, { save = true } = {}) {
  tray.classList.toggle("collapsed", !open);
  trayTab.setAttribute("aria-expanded", String(open));
  trayTab.setAttribute("aria-label", open ? "Hide menu" : "Show menu");
  // Off-screen buttons must not take focus or clicks.
  trayButtons.inert = !open;
  document.body.classList.toggle("tray-open", open);
  if (save) {
    try {
      localStorage.setItem(TRAY_KEY, open ? "1" : "0");
    } catch {
      // Remembered for this page view only.
    }
  }
}

// Marks one tab selected and gives it the tab stop. Does not show the panel;
// app.js owns that so the lazy mount and the dct:view event stay in one place.
export function setActiveTab(name, { focus = false } = {}) {
  if (!VIEWS.includes(name)) return;
  current = name;
  for (const v of VIEWS) {
    const tab = document.getElementById(`tab-${v}`);
    if (!tab) continue;
    const on = v === name;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
  }
  if (focus) document.getElementById(`tab-${name}`)?.focus();
}

// onSelect(name) runs when a person picks a tab by mouse, touch or keyboard.
export function initTray(onSelect) {
  tray = document.getElementById("tray");
  trayTab = document.getElementById("trayTab");
  trayButtons = document.getElementById("trayButtons");
  if (!tray || !trayTab || !trayButtons) return;

  let open = true;
  try {
    open = localStorage.getItem(TRAY_KEY) !== "0";
  } catch {
    // Open, the default.
  }
  setTray(open, { save: false });
  // The head script added this class to avoid a visible slide on load. Drop
  // it a frame later so every later toggle animates.
  requestAnimationFrame(() => document.documentElement.classList.remove("tray-start-collapsed"));

  trayTab.addEventListener("click", () => setTray(tray.classList.contains("collapsed")));

  const tabs = tray.querySelector(".tray-views");
  tabs.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-view]");
    if (tab) onSelect?.(tab.dataset.view);
  });
  // The list runs top to bottom, but left and right work too.
  tabs.addEventListener("keydown", (e) => {
    const i = VIEWS.indexOf(current);
    const next = {
      ArrowUp: i - 1,
      ArrowLeft: i - 1,
      ArrowDown: i + 1,
      ArrowRight: i + 1,
      Home: 0,
      End: VIEWS.length - 1,
    }[e.key];
    if (next == null) return;
    e.preventDefault();
    const name = VIEWS[(next + VIEWS.length) % VIEWS.length];
    setActiveTab(name, { focus: true });
    onSelect?.(name);
  });
}
