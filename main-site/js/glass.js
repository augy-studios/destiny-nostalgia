// What is liquid glass here: the bars, the edge tray, menus, dialogs and
// toasts. Panels and cards stay as they are, and so do the controls over
// Fishing's ponds and Destinillion's flight: glass there is drawn again with
// every frame of the moving scene behind it, which slows the game down.
// Settings' Graphics quality runs it: Low turns it off.

import { startGlass } from "./glass-page.js";
import { getSettings, onSettingsChange } from "./settings.js";

startGlass({
  lens: [
    // bars and menus
    ".topbar", ".update-notice", ".ft-bar", ".cu-bar", ".tl-bar", ".dn-bar", ".replay-bar",
    ".topsuggest", ".name-combo-list",
    // tray, dialogs, toasts
    ".tray-tab", ".tray .glass-btn", ".modal", ".toast",
  ],
  shapes: false, // the page has its own watermark
  chosen: {
    get: () => (getSettings().graphics_quality === "low" ? "low" : "high"),
    on: (changed) => onSettingsChange((now, before) => {
      if (now.graphics_quality !== before.graphics_quality) changed();
    }),
  },
});
