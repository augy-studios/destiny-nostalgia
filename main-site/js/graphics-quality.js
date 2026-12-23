// The graphics quality a player picked in Settings (graphics_quality), for every 3D
// view on the site: "ultra" (what everybody starts with), "high", "medium" or "low".
// A view that can tell it is running slowly may still lower its own detail while it
// plays; the saved choice stays as it is.

import { getSettings } from "./settings.js";

// The sharpest a small room (Verity, Oracles) is drawn at each level, in device pixels
// for one CSS pixel, and the sharpness ultra gives an ordinary screen.
const ROOM_PIXEL_RATIO_CAPS = { ultra: 3, high: 2, medium: 1.5, low: 1 };
const ULTRA_LEAST_PIXEL_RATIO = 1.5;

// The level the player picked.
export function graphicsQuality() {
  return getSettings().graphics_quality;
}

// How sharply to draw a small 3D room on this screen.
export function roomPixelRatio() {
  const quality = graphicsQuality();
  let ratio = window.devicePixelRatio;
  if (quality === "ultra") {
    ratio = Math.max(ratio, ULTRA_LEAST_PIXEL_RATIO);
  }
  return Math.min(ratio, ROOM_PIXEL_RATIO_CAPS[quality]);
}
