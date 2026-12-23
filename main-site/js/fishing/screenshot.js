// A saved picture of the pond: the scene drawn again at up to 4K by scene.js's capture(),
// with nothing of the screen's own over it, a band along the bottom that names the player
// and the pond, then straight into the browser's downloads.
//
// The band is frosted glass in the site's font and colours, light or dark with the theme:
// the scene behind it blurred and washed over, the player's name (or the pond's, without
// one) large, the place and the weather under it, the trip and the day under that, and the
// site's name and address in the corner. Everything is sized from the picture's shorter
// side, so it reads the same on a wide picture and a tall phone one, and a line that is too
// long is set smaller. The scene is framed above the band, so it hides nothing.

import { saveBlob } from "../image-blob.js";

const BRAND = "Destiny Corridors";
const ICON_PATH = "/DCT-192-v2.png";
const FONT_FAMILY = "Inter, system-ui, sans-serif";
// The picture's longer side, and the most pixels in all: drawing one takes a lot of
// graphics memory for a moment, which phones have less of.
const LONGEST_SIDE = 3840;
const MOST_PIXELS = 3840 * 2160;
const MOST_PIXELS_ON_PHONES = 6000000;
// From the top of one line of words to the next, in the size of the first.
const LINE_HEIGHT = 1.32;

// The site's icon, or null when it can't be had.
function loadIcon() {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      resolve(null);
    };
    image.src = ICON_PATH;
  });
}

// Loads the font and the icon. The band is laid out in the same moment as the scene is
// drawn, which can't wait for them.
async function getReady() {
  try {
    await Promise.all([document.fonts.load(`700 50px ${FONT_FAMILY}`), document.fonts.load(`500 50px ${FONT_FAMILY}`)]);
  } catch (error) {
    console.warn("[fishing] the screenshot's font could not load", error);
  }
  return loadIcon();
}

// How many pixels this device's picture may have: { longestSide, mostPixels }.
function pictureLimits() {
  let mostPixels = MOST_PIXELS;
  if (window.matchMedia("(pointer: coarse)").matches) {
    mostPixels = MOST_PIXELS_ON_PHONES;
  }
  return { longestSide: LONGEST_SIDE, mostPixels };
}

// A day as "3 Nov 2026", in the player's own time zone.
export function dayText(date) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// The band's three lines. `details` is { playerName, pondName, place, weather, fishCount,
// date }: `weather` is the words for it, or undefined, and `fishCount` this trip's.
export function bandWords({ playerName, pondName, place, weather, fishCount, date }) {
  const hasName = typeof playerName === "string" && playerName !== "";
  const second = [place];
  let title = pondName;
  if (hasName) {
    title = playerName;
    second.unshift(pondName);
  }
  if (weather !== undefined) {
    second.push(weather);
  }
  const third = [dayText(date)];
  if (fishCount > 0) {
    third.push(`${fishCount} fish this trip`);
  }
  return [title, second.join("  ·  "), third.join("  ·  ")];
}

// The file's name: "destiny-corridors-pouka-pond-2026-12-23-141502.png".
export function pictureFileName(pondName, date) {
  // Writes a number with at least two digits.
  function twoDigits(number) {
    return String(number).padStart(2, "0");
  }
  const pond = pondName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  return `destiny-corridors-${pond}-${day}-${twoDigits(date.getHours())}${twoDigits(date.getMinutes())}${twoDigits(date.getSeconds())}.png`;
}

// Works out where everything in the band goes on a `width` by `height` picture and how
// tall that makes it. `words` is what bandWords() gave, `address` the site's.
export function layOutBand(pen, width, height, words, address) {
  const unit = Math.min(width, height) / 1080;
  const padding = Math.round(34 * unit);
  const iconSize = Math.round(76 * unit);
  const iconGap = Math.round(18 * unit);
  const smallSize = Math.round(25 * unit);
  const brandSize = Math.round(36 * unit);
  const rows = [
    { text: words[0], size: Math.round(50 * unit), weight: 700, ink: "brand" },
    { text: words[1], size: Math.round(31 * unit), weight: 500, ink: "ink" },
    { text: words[2], size: smallSize, weight: 500, ink: "muted" },
  ];

  // How wide `text` is.
  function widthOf(text, size, weight) {
    pen.font = `${weight} ${size}px ${FONT_FAMILY}`;
    return pen.measureText(text).width;
  }

  const cornerTextWidth = Math.max(widthOf(BRAND, brandSize, 700), widthOf(address, smallSize, 500));
  const cornerWidth = iconSize + iconGap + cornerTextWidth;
  const widest = Math.max(...rows.map((row) => {
    return widthOf(row.text, row.size, row.weight);
  }));
  // On a picture too narrow for the site's name beside the words, it gets a row of its own.
  const isBeside = padding * 3 + widest + cornerWidth <= width;
  let room = width - padding * 2;
  let footHeight = Math.round(smallSize * 1.9);
  let leastHeight = 0;
  if (isBeside) {
    room = width - padding * 3 - cornerWidth;
    footHeight = 0;
    leastHeight = iconSize;
  }
  let wordsHeight = 0;
  rows.forEach((row, index) => {
    const wide = widthOf(row.text, row.size, row.weight);
    if (wide > room) {
      row.size = Math.floor((row.size * room) / wide);
    }
    if (index < rows.length - 1) {
      wordsHeight += row.size * LINE_HEIGHT;
    } else {
      wordsHeight += row.size;
    }
  });
  const bandHeight = Math.round(padding * 2 + Math.max(wordsHeight, leastHeight) + footHeight);
  return { width, height, unit, padding, iconSize, iconGap, smallSize, brandSize, rows, address, cornerTextWidth, isBeside, wordsHeight, bandHeight, top: height - bandHeight };
}

// The band's colours, from the site's theme.
function bandColours() {
  const style = getComputedStyle(document.documentElement);
  const colours = {
    ink: style.getPropertyValue("--ink"),
    muted: style.getPropertyValue("--muted"),
    brand: style.getPropertyValue("--brand-ink"),
    wash: "rgba(255, 255, 255, 0.72)",
    edge: "rgba(255, 255, 255, 0.85)",
  };
  if (document.documentElement.getAttribute("data-mode") === "dark") {
    colours.wash = "rgba(12, 16, 14, 0.66)";
    colours.edge = "rgba(255, 255, 255, 0.14)";
  }
  return colours;
}

// Draws the icon as a square with round corners.
function drawIcon(pen, icon, left, top, size) {
  pen.save();
  pen.beginPath();
  pen.roundRect(left, top, size, size, size * 0.22);
  pen.clip();
  pen.drawImage(icon, left, top, size, size);
  pen.restore();
}

// Blurs what is behind the band and washes over it. A browser that can't blur a canvas
// still gets the wash.
function drawGlass(canvas, pen, plan, colours) {
  const { width, bandHeight, top, unit } = plan;
  pen.save();
  pen.beginPath();
  pen.rect(0, top, width, bandHeight);
  pen.clip();
  if ("filter" in pen) {
    const behind = document.createElement("canvas");
    behind.width = width;
    behind.height = bandHeight;
    behind.getContext("2d").drawImage(canvas, 0, top, width, bandHeight, 0, 0, width, bandHeight);
    pen.filter = `blur(${Math.round(22 * unit)}px)`;
    pen.drawImage(behind, 0, top);
    pen.filter = "none";
  }
  pen.fillStyle = colours.wash;
  pen.fillRect(0, top, width, bandHeight);
  pen.fillStyle = colours.edge;
  pen.fillRect(0, top, width, Math.max(1, Math.round(2 * unit)));
  pen.restore();
}

// The site's icon, name and address in the band's right corner.
function drawCorner(pen, plan, colours, icon) {
  const { width, padding, iconSize, iconGap, smallSize, brandSize, address, cornerTextWidth, bandHeight, top, unit } = plan;
  const right = width - padding;
  const middle = top + bandHeight / 2;
  if (icon !== null) {
    drawIcon(pen, icon, right - cornerTextWidth - iconGap - iconSize, middle - iconSize / 2, iconSize);
  }
  pen.textAlign = "right";
  pen.font = `700 ${brandSize}px ${FONT_FAMILY}`;
  pen.fillStyle = colours.brand;
  pen.fillText(BRAND, right, middle - Math.round(4 * unit));
  pen.font = `500 ${smallSize}px ${FONT_FAMILY}`;
  pen.fillStyle = colours.muted;
  pen.fillText(address, right, middle + smallSize * 1.1);
}

// The same in a row of its own under the words: a small icon, then the name and address.
function drawFoot(pen, plan, colours, icon) {
  const { width, height, padding, smallSize, address, unit } = plan;
  const line = height - padding;
  const size = Math.round(smallSize * 1.3);
  let left = padding;
  if (icon !== null) {
    drawIcon(pen, icon, left, line - size + smallSize * 0.2, size);
    left += size + Math.round(12 * unit);
  }
  pen.font = `700 ${smallSize}px ${FONT_FAMILY}`;
  pen.fillStyle = colours.brand;
  pen.fillText(BRAND, left, line);
  left += pen.measureText(BRAND + "  ").width;
  pen.font = `500 ${smallSize}px ${FONT_FAMILY}`;
  pen.fillStyle = colours.muted;
  pen.fillText(address, left, line, width - padding - left);
}

// Draws the band laid out by layOutBand() onto the picture.
function drawBand(canvas, plan, icon) {
  const pen = canvas.getContext("2d");
  const colours = bandColours();
  drawGlass(canvas, pen, plan, colours);
  pen.textBaseline = "alphabetic";
  pen.textAlign = "left";
  let down = plan.top + plan.padding;
  if (plan.isBeside) {
    down += Math.max(0, (plan.iconSize - plan.wordsHeight) / 2);
  }
  for (const row of plan.rows) {
    pen.font = `${row.weight} ${row.size}px ${FONT_FAMILY}`;
    pen.fillStyle = colours[row.ink];
    pen.fillText(row.text, plan.padding, down + row.size * 0.88);
    down += row.size * LINE_HEIGHT;
  }
  if (plan.isBeside) {
    drawCorner(pen, plan, colours, icon);
  } else {
    drawFoot(pen, plan, colours, icon);
  }
}

// Takes a picture of `scene` (scene.js) and saves it. `readDetails()` gives what
// bandWords() needs, read at the moment the picture is taken. Resolves with the picture's
// { width, height }, and fails when it can't be drawn or saved.
export async function saveScreenshot(scene, readDetails) {
  const icon = await getReady();
  const details = readDetails();
  const measure = document.createElement("canvas").getContext("2d");
  let plan = null;
  const canvas = scene.capture(pictureLimits(), (width, height) => {
    plan = layOutBand(measure, width, height, bandWords(details), window.location.host);
    return plan.bandHeight;
  });
  if (canvas === null) {
    throw new Error("the scene could not be drawn");
  }
  drawBand(canvas, plan, icon);
  const { width, height } = canvas;
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (blob === null) {
    throw new Error("the picture could not be saved");
  }
  saveBlob(blob, pictureFileName(details.pondName, details.date));
  return { width, height };
}
