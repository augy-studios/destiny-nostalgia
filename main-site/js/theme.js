// Theme system: 7 brand colour swatches + light/dark mode.
// Default is always light + classic (#ccffcc), regardless of OS preference.
// Once the user picks something, it is persisted.
//
// The first part of this logic is copied into a small script in the head of
// index.html, because that script has to run before the first paint and
// cannot import anything. If the storage keys, the colour list, the mode
// names or the daylight hours change here, change that script as well.

const APP_KEY = "destinycorridors";

export const COLOR_THEMES = [
  { id: "classic", label: "Classic", hex: "#ccffcc" },
  { id: "not-green-1", label: "Not green 1", hex: "#ffcccc" },
  { id: "not-green-2", label: "Not green 2", hex: "#ccccff" },
  { id: "not-green-3", label: "Not green 3", hex: "#ffffcc" },
  { id: "not-green-4", label: "Not green 4", hex: "#ffccff" },
  { id: "not-green-5", label: "Not green 5", hex: "#ccffff" },
  { id: "really-light-green", label: "Really really light green", hex: "#ffffff" },
];

const STORAGE_KEY_COLOR = `${APP_KEY}.colorTheme`;
const STORAGE_KEY_MODE = `${APP_KEY}.mode`;

// Turns a colour such as "#ccffcc" into the text "204, 255, 204", the form
// the --brand-rgb CSS custom property needs.
function hexToRgb(hex) {
  const colourNumber = parseInt(hex.replace("#", ""), 16);
  const red = (colourNumber >> 16) & 255;
  const green = (colourNumber >> 8) & 255;
  const blue = colourNumber & 255;
  return `${red}, ${green}, ${blue}`;
}

// The id of the colour theme saved on this device, or "classic" when none
// is saved.
export function getStoredColorTheme() {
  let storedColorTheme = localStorage.getItem(STORAGE_KEY_COLOR);
  if (!storedColorTheme) {
    storedColorTheme = "classic";
  }
  return storedColorTheme;
}

/* Mode preference and mode are different things. The preference is what the
   person chose and can be "time"; the mode is what the document is in and
   is only ever light or dark. An app that does not ship the time based
   option can drop MODE_PREFERENCES down to two entries and delete
   everything under "Keeping the time based mode honest" below. */

export const MODE_PREFERENCES = ["light", "dark", "time"];

/* The daylight window. Duplicated in the pre-paint script in every head,
   which has to resolve this before first paint and cannot import anything.
   Change both together. */
export const LIGHT_FROM_HOUR = 9;
export const LIGHT_UNTIL_HOUR = 18;

// The mode preference saved on this device ("light", "dark" or "time"),
// or "light" when nothing valid is saved.
export function getModePreference() {
  const storedPreference = localStorage.getItem(STORAGE_KEY_MODE);
  if (MODE_PREFERENCES.includes(storedPreference)) {
    return storedPreference;
  }
  return "light";
}

// True when the given time (default: now) falls inside the daylight window.
export function isDaylightHours(now = new Date()) {
  const hour = now.getHours();
  return hour >= LIGHT_FROM_HOUR && hour < LIGHT_UNTIL_HOUR;
}

// Turns a mode preference into the mode the document should be in, which is
// only ever "light" or "dark". "time" becomes light in daylight hours and
// dark otherwise.
export function resolveMode(preference) {
  if (preference === "time") {
    if (isDaylightHours()) {
      return "light";
    }
    return "dark";
  }
  if (preference === "dark") {
    return "dark";
  }
  return "light";
}

// The mode the document is in right now, resolved. What the theme button
// icon and anything else reading the active mode wants.
export function getStoredMode() {
  return resolveMode(getModePreference());
}

// Applies a colour theme to the page and saves it. An unknown id falls back
// to the first theme (classic). Returns the theme that was applied.
export function applyColorTheme(id) {
  let theme = COLOR_THEMES.find((candidate) => {
    return candidate.id === id;
  });
  if (!theme) {
    theme = COLOR_THEMES[0];
  }
  document.documentElement.setAttribute("data-color-theme", theme.id);
  document.documentElement.style.setProperty("--brand", theme.hex);
  document.documentElement.style.setProperty("--brand-rgb", hexToRgb(theme.hex));
  localStorage.setItem(STORAGE_KEY_COLOR, theme.id);
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  // The browser's own bar matches the site's top bar, dark in both modes.
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", "#0b0d10");
  }
  return theme;
}

// Applies a mode preference to the page and saves it. An unknown preference
// is treated as "light". Returns the resolved mode ("light" or "dark").
export function applyMode(preference) {
  let chosen = "light";
  if (MODE_PREFERENCES.includes(preference)) {
    chosen = preference;
  }
  const resolved = resolveMode(chosen);

  document.documentElement.setAttribute("data-mode", resolved);
  document.documentElement.setAttribute("data-mode-preference", chosen);
  localStorage.setItem(STORAGE_KEY_MODE, chosen);

  scheduleModeCheck();

  return resolved;
}

/* Keeping the time based mode honest while the page stays open. Delete this
   block in an app that ships the two button toggle. */

let modeTimer = null;
let isWatchingVisibility = false;

// Milliseconds until the next 09:00 or 18:00, whichever comes first.
function millisecondsUntilNextBoundary(now = new Date()) {
  const next = new Date(now);
  next.setMinutes(0, 0, 0);

  const hour = now.getHours();
  if (hour < LIGHT_FROM_HOUR) {
    next.setHours(LIGHT_FROM_HOUR);
  } else if (hour < LIGHT_UNTIL_HOUR) {
    next.setHours(LIGHT_UNTIL_HOUR);
  } else {
    next.setDate(next.getDate() + 1);
    next.setHours(LIGHT_FROM_HOUR);
  }

  // A second of slack, so a timer that fires a fraction early does not land
  // back in the hour it just left and reschedule itself in a tight loop.
  return Math.max(1000, next.getTime() - now.getTime() + 1000);
}

// Sets a timer to re-check the mode at the next daylight boundary, but only
// when the preference is "time". Replaces any timer set earlier. Also makes
// sure the mode is re-checked when the tab becomes visible again, because
// timers can be paused while a tab is in the background.
function scheduleModeCheck() {
  if (modeTimer !== null) {
    clearTimeout(modeTimer);
    modeTimer = null;
  }

  if (getModePreference() !== "time") {
    return;
  }

  modeTimer = setTimeout(() => {
    modeTimer = null;
    refreshTimeMode();
  }, millisecondsUntilNextBoundary());

  if (!isWatchingVisibility && typeof document !== "undefined") {
    isWatchingVisibility = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        refreshTimeMode();
      }
    });
  }
}

// Re-works out the mode when the preference is "time" and updates the page
// if it changed (for example when evening falls), telling other code with a
// "uwu:modechange" event. Then schedules the next check.
export function refreshTimeMode() {
  if (getModePreference() !== "time") {
    return;
  }

  const resolved = resolveMode("time");
  const currentMode = document.documentElement.getAttribute("data-mode");

  if (resolved !== currentMode) {
    document.documentElement.setAttribute("data-mode", resolved);
    document.dispatchEvent(
      new CustomEvent("uwu:modechange", {
        detail: { mode: resolved, preference: "time" },
      })
    );
  }

  scheduleModeCheck();
}

// Applies the saved colour theme and mode when the app starts.
export function initTheme() {
  applyColorTheme(getStoredColorTheme());
  // The preference, not the resolved mode. Passing the resolved one would
  // quietly rewrite a stored "time" into "dark" the first evening.
  applyMode(getModePreference());
}
