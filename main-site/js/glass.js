// What is liquid glass here: the bars, the edge tray, menus, dialogs, toasts
// and the controls over the 3D scenes. Panels and cards stay as they are.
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
    // Destinillion's journey
    ".dn-place", ".dn-meter", ".dn-toast", ".dn-skip",
    // Fishing
    ".fishing-pond-button", ".fishing-hud-right > .btn", ".fishing-hud-right .fishing-fold-button",
    ".fishing-hud .sound-control", ".fishing-menu", ".fishing-meter", ".fishing-meter-note",
    ".fishing-chat", ".fishing-feed-item", ".fishing-status", ".fishing-pickup", ".fishing-card", ".fishing-action",
  ],
  shapes: false, // the page has its own watermark
  chosen: {
    get: () => (getSettings().graphics_quality === "low" ? "low" : "high"),
    on: (changed) => onSettingsChange((now, before) => {
      if (now.graphics_quality !== before.graphics_quality) changed();
    }),
  },
});
