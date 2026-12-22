// Draws the picture of a shared score or fishing trip: a 1200 by 630 card, as
// a PNG. What a card says comes from score-cards.js; this file only knows how
// to lay it out: the game's name and number on the left, its chart on the
// right and a row of boxes along the bottom. api/score/picture.js sends it.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const PICTURE_WIDTH = 1200;
export const PICTURE_HEIGHT = 630;

const MARGIN = 64;
const COLOURS = {
  background: "#0c100e",
  panel: "#161c19",
  track: "#222b26",
  brand: "#ccffcc",
  wrong: "#e0705f",
  ink: "#eef2ef",
  muted: "#9aa7a0",
};

// The colour of each Destinillion rarity, and of a bonus prompt.
const TIER_COLOURS = {
  common: "#c3bcb4",
  uncommon: "#5fd17a",
  rare: "#6aa8ff",
  legendary: "#b57cff",
  exotic: "#ffd84a",
  destinillion: "#ff8df0",
  bonus: "#ccffcc",
};

// The room a chart has.
const CHART = { left: 560, right: PICTURE_WIDTH - MARGIN, top: 164, bottom: 432 };
const CHART_WIDTH = CHART.right - CHART.left;
const FULL_BASE = 1000;

// A letter's usual width as a share of its size, for fitting text to a box.
const LETTER_WIDTH = 0.6;

const FONT_FILES = ["inter-share-500.ttf", "inter-share-800.ttf"].map((fileName) => {
  return fileURLToPath(new URL(`../../fonts/share/${fileName}`, import.meta.url));
});
const LOGO_FILE = fileURLToPath(new URL("../../DCT-192-v2.png", import.meta.url));

let keptLogo = null;

// The site's logo as a data: address, read once.
async function logoAddress() {
  if (keptLogo === null) {
    const bytes = await readFile(LOGO_FILE);
    keptLogo = `data:image/png;base64,${bytes.toString("base64")}`;
  }
  return keptLogo;
}

// The kinds of fish a card shows, each with its picture as a data: address
// (made by scripts/draw-fish-pictures.mjs), or null when it has none.
async function withFishPictures(kinds) {
  return Promise.all(kinds.map(async (kind) => {
    try {
      const bytes = await readFile(new URL(`../../images/fishing/fish/${kind.id}.png`, import.meta.url));
      return { ...kind, picture: `data:image/png;base64,${bytes.toString("base64")}` };
    } catch {
      return { ...kind, picture: null };
    }
  }));
}

// Makes text safe to put inside the SVG.
function escapeText(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// The size to write text at so it fits a width: `size`, or less.
function fittingSize(text, size, width) {
  return Math.min(size, Math.floor(width / (String(text).length * LETTER_WIDTH)));
}

// A box's value: on one line, or on two when it would be too small to read.
function boxValueSvg(x, top, width, box) {
  const words = String(box.value).split(" ");
  const oneLine = fittingSize(box.value, 36, width);
  if (oneLine >= 26 || words.length < 2 || box.of !== undefined) {
    let ofText = "";
    if (box.of !== undefined) {
      ofText = `<tspan font-size="24" font-weight="500" fill="${COLOURS.muted}"> of ${escapeText(box.of)}</tspan>`;
    }
    return `<text xml:space="preserve" x="${x}" y="${top + 82}" font-size="${oneLine}" font-weight="800" fill="${COLOURS.ink}">${escapeText(box.value)}${ofText}</text>`;
  }
  // Split where the longer line is shortest.
  let lines = [box.value, ""];
  for (let count = 1; count < words.length; count += 1) {
    const split = [words.slice(0, count).join(" "), words.slice(count).join(" ")];
    if (Math.max(split[0].length, split[1].length) < Math.max(lines[0].length, lines[1].length)) {
      lines = split;
    }
  }
  const size = Math.min(fittingSize(lines[0], 26, width), fittingSize(lines[1], 26, width));
  return textSvg(x, top + 64, size, 800, COLOURS.ink, lines[0]) + textSvg(x, top + 91, size, 800, COLOURS.ink, lines[1]);
}

// One line of text. weight is 500 or 800.
function textSvg(x, y, size, weight, colour, text, anchor = "start") {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${colour}" text-anchor="${anchor}">${escapeText(text)}</text>`;
}

// A box with round corners.
function boxSvg(x, y, width, height, radius, colour) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${colour}"/>`;
}

// A cross in a cell, for something missed.
function crossSvg(x, y, reach, colour) {
  return `<path d="M${x - reach} ${y - reach}L${x + reach} ${y + reach}M${x + reach} ${y - reach}L${x - reach} ${y + reach}" stroke="${colour}" stroke-width="4" stroke-linecap="round"/>`;
}

// Where the columns of a chart are: { width, middles } for `count` of them,
// from `left` to the chart's right edge.
function columnsOf(count, left, widest) {
  const slot = (CHART.right - left) / count;
  const middles = [];
  for (let index = 0; index < count; index += 1) {
    middles.push(left + slot * (index + 0.5));
  }
  return { width: Math.min(widest, slot * 0.72), middles };
}

// The turn numbers under a chart's columns.
function numbersSvg(middles) {
  return middles
    .map((middle, index) => {
      return textSvg(middle, CHART.bottom, 20, 500, COLOURS.muted, index + 1, "middle");
    })
    .join("");
}

// Soundtrack: a bar for every track, as tall as its points.
function barsChart({ bases }) {
  const foot = CHART.bottom - 32;
  const fullHeight = foot - CHART.top;
  const { width, middles } = columnsOf(bases.length, CHART.left, 40);
  return (
    bases
      .map((base, index) => {
        const x = middles[index] - width / 2;
        const height = Math.max(8, (fullHeight * Math.min(base, FULL_BASE)) / FULL_BASE);
        let colour = COLOURS.brand;
        if (base === 0) {
          colour = COLOURS.wrong;
        }
        return boxSvg(x, CHART.top, width, fullHeight, 8, COLOURS.track) + boxSvg(x, foot - height, width, height, Math.min(8, height / 2), colour);
      })
      .join("") + numbersSvg(middles)
  );
}

// Flavour Text: a square for every answer of every line, and each row's count.
function gridChart({ rows }) {
  const left = CHART.left + 100;
  const right = CHART.right - 100;
  const slot = (right - left) / rows[0].marks.length;
  const rowHeight = (CHART.bottom - CHART.top - 28) / rows.length;
  const size = Math.min(slot * 0.76, rowHeight * 0.76);
  let svg = "";
  rows.forEach((row, rowIndex) => {
    const middle = CHART.top + rowHeight * (rowIndex + 0.5);
    svg += textSvg(CHART.left, middle + 7, 21, 500, COLOURS.muted, row.label);
    row.marks.forEach((mark, markIndex) => {
      const x = left + slot * (markIndex + 0.5);
      if (mark === null) {
        svg += boxSvg(x - 6, middle - 2, 12, 4, 2, COLOURS.track);
        return;
      }
      let colour = COLOURS.track;
      if (mark === true) {
        colour = COLOURS.brand;
      }
      svg += boxSvg(x - size / 2, middle - size / 2, size, size, 6, colour);
      if (mark === false) {
        svg += crossSvg(x, middle, size * 0.2, COLOURS.wrong);
      }
    });
    svg += textSvg(CHART.right, middle + 8, 22, 800, COLOURS.ink, `${row.right} of ${row.asked}`, "end");
  });
  rows[0].marks.forEach((mark, markIndex) => {
    svg += textSvg(left + slot * (markIndex + 0.5), CHART.bottom, 18, 500, COLOURS.muted, markIndex + 1, "middle");
  });
  return svg;
}

// Close Up: a column for every picture, zooming out as it goes down, with the
// zoom it was found at lit. A missed one has a cross at the bottom.
function zoomsChart({ labels, found }) {
  const { width, middles } = columnsOf(found.length, CHART.left + 64, 44);
  const rowHeight = (CHART.bottom - CHART.top - 30) / labels.length;
  const cellHeight = rowHeight - 7;
  let svg = "";
  labels.forEach((label, level) => {
    svg += textSvg(CHART.left, CHART.top + rowHeight * level + cellHeight / 2 + 7, 20, 500, COLOURS.muted, label);
  });
  found.forEach((foundLevel, index) => {
    for (let level = 0; level < labels.length; level += 1) {
      let colour = COLOURS.track;
      if (level === foundLevel) {
        colour = COLOURS.brand;
      }
      svg += boxSvg(middles[index] - width / 2, CHART.top + rowHeight * level, width, cellHeight, 6, colour);
    }
    if (foundLevel === null) {
      svg += crossSvg(middles[index], CHART.top + rowHeight * (labels.length - 1) + cellHeight / 2, 7, COLOURS.wrong);
    }
  });
  return svg + numbersSvg(middles);
}

// Timeline: a dot for every guess, left of the middle line when it was too
// early and right of it when too late, the further the less it earned.
function offsetsChart({ guesses }) {
  const left = CHART.left + 40;
  const right = CHART.right - 12;
  const middle = (left + right) / 2;
  const reach = (right - left) / 2 - 14;
  const top = CHART.top + 34;
  const rowHeight = (CHART.bottom - top) / guesses.length;
  let svg =
    textSvg(left, CHART.top + 10, 20, 500, COLOURS.muted, "Too early") +
    textSvg(middle, CHART.top + 10, 20, 800, COLOURS.brand, "Spot on", "middle") +
    textSvg(right, CHART.top + 10, 20, 500, COLOURS.muted, "Too late", "end") +
    boxSvg(middle - 2, top, 4, CHART.bottom - top, 2, COLOURS.brand);
  guesses.forEach((guess, index) => {
    const y = top + rowHeight * (index + 0.5);
    const x = middle + guess.offset * reach;
    const size = Math.min(9, rowHeight * 0.36);
    let colour = COLOURS.ink;
    if (guess.points >= FULL_BASE) {
      colour = COLOURS.brand;
    } else if (guess.points === 0) {
      colour = COLOURS.wrong;
    }
    svg +=
      textSvg(CHART.left + 20, y + 6, 17, 500, COLOURS.muted, index + 1, "end") +
      boxSvg(left, y - 1, right - left, 2, 1, COLOURS.track) +
      boxSvg(Math.min(x, middle), y - 2, Math.abs(x - middle), 4, 2, colour) +
      `<circle cx="${x}" cy="${y}" r="${size}" fill="${colour}"/>`;
  });
  return svg;
}

// Destinillion: the route with the stops passed and the ship where it ended,
// over a bar for every prompt, as long as its flight and in its rarity's colour.
function routeChart({ stopCount, reached, stopName, flights, longestTierDistance }) {
  const left = CHART.left + 10;
  const right = CHART.right - 10;
  const y = CHART.top + 56;
  const step = (right - left) / (stopCount - 1);
  const shipX = left + step * reached;
  let svg = boxSvg(left, y - 2, right - left, 4, 2, COLOURS.track) + boxSvg(left, y - 2, shipX - left, 4, 2, COLOURS.brand);
  for (let stop = 0; stop < stopCount; stop += 1) {
    let colour = COLOURS.track;
    if (stop <= reached) {
      colour = COLOURS.brand;
    }
    svg += `<circle cx="${left + step * stop}" cy="${y}" r="6" fill="${colour}"/>`;
  }
  let anchor = "middle";
  let nameX = shipX;
  if (reached < stopCount * 0.25) {
    anchor = "start";
    nameX = shipX - 10;
  } else if (reached > stopCount * 0.75) {
    anchor = "end";
    nameX = shipX + 10;
  }
  svg += `<circle cx="${shipX}" cy="${y}" r="13" fill="${COLOURS.background}" stroke="${COLOURS.brand}" stroke-width="5"/>`;
  svg += textSvg(nameX, y - 30, 24, 800, COLOURS.ink, stopName, anchor);

  const top = y + 42;
  const foot = CHART.bottom - 32;
  const { width, middles } = columnsOf(flights.length, CHART.left, 48);
  flights.forEach((flight, index) => {
    const x = middles[index] - width / 2;
    svg += boxSvg(x, top + 24, width, foot - top - 24, 8, COLOURS.track);
    if (!flight.isRight) {
      svg += crossSvg(middles[index], foot - 20, 8, COLOURS.wrong);
      return;
    }
    let colour = TIER_COLOURS[flight.tier];
    if (colour === undefined) {
      colour = TIER_COLOURS.bonus;
    }
    const height = Math.max(12, ((foot - top - 24) * flight.distance) / longestTierDistance);
    svg += boxSvg(x, foot - height, width, height, 8, colour);
    svg += textSvg(middles[index], foot - height - 8, 18, 800, COLOURS.ink, `+${flight.distance}`, "middle");
  });
  return svg + numbersSvg(middles);
}

// Oracles: a row for every wave, a diamond for every oracle in it, lit when it
// was shot.
function wavesChart({ waves }) {
  const rowHeight = (CHART.bottom - CHART.top) / waves.length;
  const left = CHART.left + 116;
  const slot = (CHART.right - left) / Math.max(...waves.map((wave) => { return wave.size; }));
  const reach = Math.min(18, rowHeight * 0.36);
  let svg = "";
  waves.forEach((wave, waveIndex) => {
    const y = CHART.top + rowHeight * (waveIndex + 0.5);
    let nameColour = COLOURS.muted;
    if (wave.shot === wave.size) {
      nameColour = COLOURS.ink;
    } else if (wave.isMissed) {
      nameColour = COLOURS.wrong;
    }
    svg += textSvg(CHART.left, y + 8, 22, 500, nameColour, `Wave ${waveIndex + 1}`);
    for (let oracle = 0; oracle < wave.size; oracle += 1) {
      const x = left + slot * (oracle + 0.5);
      let colour = COLOURS.track;
      if (oracle < wave.shot) {
        colour = "#9fe8ff";
      }
      svg += `<path d="M${x} ${y - reach * 1.35}L${x + reach} ${y}L${x} ${y + reach * 1.35}L${x - reach} ${y}Z" fill="${colour}"/>`;
      if (wave.isMissed && oracle === wave.shot) {
        svg += crossSvg(x, y, 6, COLOURS.wrong);
      }
    }
  });
  return svg;
}

// Verity: a row for every round with how it ended, its points and its time.
function roundsChart({ rounds, turnName }) {
  const gap = 14;
  const height = (CHART.bottom - CHART.top - gap * (rounds.length - 1)) / rounds.length;
  let svg = "";
  rounds.forEach((round, index) => {
    const top = CHART.top + (height + gap) * index;
    const middle = top + height / 2;
    let colour = COLOURS.wrong;
    if (round.isCleared) {
      colour = COLOURS.brand;
    } else if (round.outcome === "Not played") {
      colour = COLOURS.muted;
    }
    svg +=
      boxSvg(CHART.left, top, CHART_WIDTH, height, 12, COLOURS.panel) +
      textSvg(CHART.left + 20, middle - 6, 21, 500, COLOURS.muted, `${turnName} ${index + 1}`) +
      textSvg(CHART.left + 20, middle + 26, 28, 800, colour, round.outcome);
    if (round.outcome !== "Not played") {
      const barLeft = CHART.left + 240;
      const barWidth = CHART_WIDTH - 260;
      const seconds = Math.round(round.milliseconds / 1000);
      svg +=
        textSvg(barLeft, middle - 6, 21, 800, COLOURS.ink, `${round.base.toLocaleString("en-GB")} of 1,000`) +
        textSvg(barLeft + barWidth, middle - 6, 21, 500, COLOURS.muted, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, "end") +
        boxSvg(barLeft, middle + 10, barWidth, 14, 7, COLOURS.track);
      if (round.base > 0) {
        svg += boxSvg(barLeft, middle + 10, Math.max(14, (barWidth * Math.min(round.base, FULL_BASE)) / FULL_BASE), 14, 7, colour);
      }
    }
  });
  return svg;
}

// Fishing: a row for every kind of fish, with its picture (or a plain fish) and
// its name in its rarity's colour, how many were caught and the heaviest.
function fishChart({ kinds, hiddenCount }) {
  let rowCount = kinds.length;
  if (hiddenCount > 0) {
    rowCount += 1;
  }
  // Fewer kinds get bigger rows, and so bigger pictures.
  const rowHeight = Math.min(88, (CHART.bottom - CHART.top) / rowCount);
  const pictureHeight = rowHeight - 4;
  const pictureWidth = pictureHeight * 1.6;
  const nameLeft = CHART.left + pictureWidth + 14;
  let svg = "";
  kinds.forEach((kind, index) => {
    const y = CHART.top + rowHeight * (index + 0.5);
    let picture = `<path transform="translate(${CHART.left + pictureWidth / 2 - 27} ${y - 17}) scale(0.85)" d="M4 20 C14 6 36 4 46 18 L60 6 L58 20 L60 34 L46 22 C36 36 14 34 4 20 Z" fill="${kind.colour}"/>`;
    if (typeof kind.picture === "string") {
      picture = `<image x="${CHART.left}" y="${y - pictureHeight / 2}" width="${pictureWidth}" height="${pictureHeight}" xlink:href="${kind.picture}"/>`;
    }
    svg +=
      picture +
      textSvg(nameLeft, y + 8, fittingSize(kind.name, 25, CHART.right - 160 - nameLeft), 800, kind.colour, kind.name) +
      textSvg(CHART.right - 108, y + 8, 25, 800, COLOURS.brand, `\u00d7${kind.count}`, "end") +
      textSvg(CHART.right, y + 8, 21, 500, COLOURS.muted, `${kind.heaviestKilograms.toFixed(1)} kg`, "end");
  });
  if (hiddenCount > 0) {
    svg += textSvg(nameLeft, CHART.top + rowHeight * (kinds.length + 0.5) + 8, 22, 500, COLOURS.muted, `and ${hiddenCount} more kinds`);
  }
  return svg;
}

const CHARTS = {
  bars: barsChart,
  grid: gridChart,
  zooms: zoomsChart,
  offsets: offsetsChart,
  route: routeChart,
  waves: wavesChart,
  rounds: roundsChart,
  fish: fishChart,
};

// The row of boxes along the bottom.
function boxesSvg(boxes) {
  const gap = 16;
  const top = 466;
  const height = 104;
  const width = (PICTURE_WIDTH - MARGIN * 2 - gap * (boxes.length - 1)) / boxes.length;
  return boxes
    .map((box, index) => {
      const x = MARGIN + (width + gap) * index;
      return (
        boxSvg(x, top, width, height, 12, COLOURS.panel) +
        textSvg(x + 20, top + 38, 21, 500, COLOURS.muted, box.label) +
        boxValueSvg(x + 20, top, width - 36, box)
      );
    })
    .join("");
}

// The whole card as SVG.
export function pictureSvg(card, logo) {
  const roomForNumber = CHART.left - MARGIN - 36;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${PICTURE_WIDTH}" height="${PICTURE_HEIGHT}" viewBox="0 0 ${PICTURE_WIDTH} ${PICTURE_HEIGHT}" font-family="Inter Share">` +
    `<rect width="${PICTURE_WIDTH}" height="${PICTURE_HEIGHT}" fill="${COLOURS.background}"/>` +
    `<rect width="${PICTURE_WIDTH}" height="10" fill="${COLOURS.brand}"/>` +
    `<image x="${MARGIN}" y="52" width="60" height="60" xlink:href="${logo}"/>` +
    textSvg(MARGIN + 78, 92, 28, 800, COLOURS.ink, "Destiny Corridors") +
    textSvg(PICTURE_WIDTH - MARGIN, 92, 24, 500, COLOURS.muted, "corridors.uwuapps.org", "end") +
    textSvg(MARGIN, 212, fittingSize(card.title, 40, roomForNumber), 800, COLOURS.brand, card.title) +
    textSvg(MARGIN - 6, 330, fittingSize(card.big, 124, roomForNumber), 800, COLOURS.ink, card.big) +
    textSvg(MARGIN, 388, fittingSize(card.line, 30, roomForNumber * 1.1), 500, COLOURS.muted, card.line) +
    CHARTS[card.chart.kind](card.chart) +
    boxesSvg(card.boxes) +
    `</svg>`
  );
}

// The card as PNG bytes. The drawing library is only loaded here, so a reply
// that never draws one never waits for it.
export async function pictureBytes(card) {
  const { Resvg } = await import("@resvg/resvg-js");
  if (card.chart.kind === "fish") {
    card.chart.kinds = await withFishPictures(card.chart.kinds);
  }
  const drawing = new Resvg(pictureSvg(card, await logoAddress()), {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Inter Share" },
  });
  return drawing.render().asPng();
}
