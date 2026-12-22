// The picture a shared Soundtrack score shows in a chat or a social post: a
// 1200 by 630 card with that game's score, how long it took, how each track
// went and how many of each answer were right. api/score/picture.js sends it.
//
// The songs, releases and composers are never named on it, so a preview
// can't give the answers away to someone about to play the same seed.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { marking } from "../../js/games/soundtrack.js";

export const PICTURE_WIDTH = 1200;
export const PICTURE_HEIGHT = 630;

const MARGIN = 64;
const COLOURS = {
  background: "#0c100e",
  panel: "#161c19",
  track: "#222b26",
  brand: "#ccffcc",
  brandDim: "#5f8f6b",
  ink: "#eef2ef",
  muted: "#9aa7a0",
};

// The answers a card counts, in the order it shows them.
const PART_LABELS = [
  ["song", "Song title"],
  ["game", "Game"],
  ["release", "Release"],
  ["year", "Year"],
  ["composers", "Composers"],
];

// Where the bars are drawn: the most a bar can be, and its foot.
const BARS = { left: 560, right: PICTURE_WIDTH - MARGIN, top: 172, foot: 400 };
const FULL_BASE = 1000;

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

// "5:21" for a number of milliseconds.
function clockText(milliseconds) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// What the card shows of a finished game: { score, durationMilliseconds,
// bases, parts }. bases has each track's points out of 1,000 before speed;
// parts is [{ label, right, total }], only for the answers the game asked for.
// The composers are counted one by one, as a track has several.
// The score, the time and the points are the ones kept with the game (summary),
// never worked out again: the rules may have changed since it was played. Only
// the right answers are counted from the game itself, from the state it ended in.
export function pictureFacts(summary, state) {
  const counts = {};
  state.questions.forEach((question, turnIndex) => {
    for (const part of marking(question, state.answers[turnIndex]).parts) {
      if (counts[part.part] === undefined) {
        counts[part.part] = { right: 0, total: 0 };
      }
      const count = counts[part.part];
      if (part.part === "composers") {
        count.right += Number(part.right);
        count.total += part.total;
      } else {
        count.right += Number(part.right === true);
        count.total += 1;
      }
    }
  });
  const bases = summary.breakdown.turns.map((turn) => {
    return turn.base;
  });
  const parts = [];
  for (const [part, label] of PART_LABELS) {
    if (counts[part] !== undefined) {
      parts.push({ label, right: counts[part].right, total: counts[part].total });
    }
  }
  return { score: summary.score, durationMilliseconds: summary.breakdown.durationMs, bases, parts };
}

// One line of text. weight is 500 or 800.
function textSvg(x, y, size, weight, colour, text, anchor = "start") {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${colour}" text-anchor="${anchor}">${text}</text>`;
}

// The bars, one a track, as tall as its points, with its number below.
function barsSvg(bases) {
  const slot = (BARS.right - BARS.left) / bases.length;
  const width = Math.min(40, slot * 0.68);
  const fullHeight = BARS.foot - BARS.top;
  return bases
    .map((base, turnIndex) => {
      const middle = BARS.left + slot * (turnIndex + 0.5);
      const x = middle - width / 2;
      const height = Math.max(width / 2, (fullHeight * Math.min(base, FULL_BASE)) / FULL_BASE);
      let colour = COLOURS.brand;
      if (base === 0) {
        colour = COLOURS.brandDim;
      }
      return (
        `<rect x="${x}" y="${BARS.top}" width="${width}" height="${fullHeight}" rx="8" fill="${COLOURS.track}"/>` +
        `<rect x="${x}" y="${BARS.foot - height}" width="${width}" height="${height}" rx="8" fill="${colour}"/>` +
        textSvg(middle, BARS.foot + 32, 20, 500, COLOURS.muted, String(turnIndex + 1), "middle")
      );
    })
    .join("");
}

// The row of boxes along the bottom: how many of each answer were right.
function partsSvg(parts) {
  const gap = 16;
  const top = 466;
  const height = 104;
  const width = (PICTURE_WIDTH - MARGIN * 2 - gap * (parts.length - 1)) / parts.length;
  return parts
    .map((part, partIndex) => {
      const x = MARGIN + (width + gap) * partIndex;
      return (
        `<rect x="${x}" y="${top}" width="${width}" height="${height}" rx="12" fill="${COLOURS.panel}"/>` +
        textSvg(x + 20, top + 38, 21, 500, COLOURS.muted, part.label) +
        `<text xml:space="preserve" x="${x + 20}" y="${top + 82}" font-size="36" font-weight="800" fill="${COLOURS.ink}">${part.right}<tspan font-size="24" font-weight="500" fill="${COLOURS.muted}"> of ${part.total}</tspan></text>`
      );
    })
    .join("");
}

// The whole card as SVG. facts is what pictureFacts gave.
export function pictureSvg(facts, logo) {
  const scoreText = Math.round(facts.score).toLocaleString("en-GB");
  const trackCount = facts.bases.length;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${PICTURE_WIDTH}" height="${PICTURE_HEIGHT}" viewBox="0 0 ${PICTURE_WIDTH} ${PICTURE_HEIGHT}" font-family="Inter Share">` +
    `<rect width="${PICTURE_WIDTH}" height="${PICTURE_HEIGHT}" fill="${COLOURS.background}"/>` +
    `<rect width="${PICTURE_WIDTH}" height="10" fill="${COLOURS.brand}"/>` +
    `<image x="${MARGIN}" y="52" width="60" height="60" xlink:href="${logo}"/>` +
    textSvg(MARGIN + 78, 92, 28, 800, COLOURS.ink, "Destiny Corridors") +
    textSvg(PICTURE_WIDTH - MARGIN, 92, 24, 500, COLOURS.muted, "corridors.uwuapps.org", "end") +
    textSvg(MARGIN, 212, 40, 800, COLOURS.brand, "Soundtrack") +
    textSvg(MARGIN - 6, 330, 124, 800, COLOURS.ink, scoreText) +
    textSvg(MARGIN, 388, 30, 500, COLOURS.muted, `points, ${trackCount} tracks in ${clockText(facts.durationMilliseconds)}`) +
    barsSvg(facts.bases) +
    partsSvg(facts.parts) +
    `</svg>`
  );
}

// The card as PNG bytes. The drawing library is only loaded here, so a page
// that never draws one never waits for it.
export async function pictureBytes(facts) {
  const { Resvg } = await import("@resvg/resvg-js");
  const drawing = new Resvg(pictureSvg(facts, await logoAddress()), {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Inter Share" },
  });
  return drawing.render().asPng();
}
