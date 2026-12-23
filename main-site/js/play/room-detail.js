// How finely the raid and dungeon rooms are drawn: the level picked in Settings, and a
// watch that draws a room less sharply while a device can't keep up.

import { graphicsQuality, roomPixelRatio } from "../graphics-quality.js";

// Phones and tablets get the medium room at most: the finest shadows and pictures need more
// memory than many of them give a page. Their picture is still as sharp as the setting says.
const HANDHELD_QUERY = "(pointer: coarse) and (max-width: 1100px)";
const FRAME_WINDOW = 45;
// Frames slower than this on average (about 26 a second) make the picture less sharp,
const SLOW_FRAME_MILLISECONDS = 38;
// and a longer gap is a page that was away, not a slow device.
const LONGEST_FRAME_MILLISECONDS = 400;
const SHARPNESS_STEP = 0.8;
const LEAST_PIXEL_RATIO = 0.7;

// How much is in the room: "high", "medium" or "low". Ultra has all that high has, and a
// sharper picture.
export function roomDetail() {
  let quality = graphicsQuality();
  if (quality === "ultra") {
    quality = "high";
  }
  if (quality === "high" && window.matchMedia(HANDHELD_QUERY).matches) {
    quality = "medium";
  }
  return quality;
}

// Sets how sharply `renderer` draws, and makes it less sharp when the frames come slowly.
// Call noteFrame(milliseconds) with the time each frame took; onChange() is called after a
// change, to give the canvas its size again.
export function createSharpness(renderer, onChange) {
  let ratio = roomPixelRatio();
  let total = 0;
  let count = 0;
  renderer.setPixelRatio(ratio);
  return {
    noteFrame(milliseconds) {
      if (milliseconds > LONGEST_FRAME_MILLISECONDS) {
        total = 0;
        count = 0;
        return;
      }
      total += milliseconds;
      count += 1;
      if (count < FRAME_WINDOW) {
        return;
      }
      const average = total / count;
      total = 0;
      count = 0;
      if (average > SLOW_FRAME_MILLISECONDS && ratio > LEAST_PIXEL_RATIO) {
        ratio = Math.max(LEAST_PIXEL_RATIO, ratio * SHARPNESS_STEP);
        renderer.setPixelRatio(ratio);
        onChange();
      }
    },
  };
}
