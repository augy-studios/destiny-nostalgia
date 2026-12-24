// Which map files Destinillion's flight loads on this device, and how large each one
// is in the graphics memory. It is all settled before anything loads, so that the whole
// route fits under the ceiling of the device's class (space/device.js) and can
// stay loaded for the whole game. The worlds ask for their files through
// sizedMap() in space/levels.js, which reads this plan; the offline copy takes the
// same list, so what is kept is always what is loaded.

import { pixelRatioFor } from "./device.js";
import { textureBytes } from "./memory.js";

const MEGABYTE = 1048576;

// Every map. `sizes` lists the widths it ships in with the size of each file in KB.
//   share         how large its world gets on screen, as a share of the view's height
//                 (measured at every stop in a phone's view, which shows them largest)
//   rows          its height for each pixel of width, 0.5 if left out
//   height        its height in pixels where that is the same at every width
//   isGrey        true for a grey picture, kept in one channel: a quarter of the memory
//   isSmall       true for a map that is wide only from the high level on
//   isRock        true for the shape of a rock (see space/shaped-rocks.js)
//   isUltraRock   the same, and wide on ultra only, to save download
//   isHeight      true for the heights of the Moon and Mercury, which only cast the
//                 shadows of mountains
const MAPS = {
  "earth-colour": { share: 1.74, sizes: [[1024, 67], [2048, 216], [4096, 393]] },
  "earth-relief": { share: 1.74, sizes: [[1024, 60], [2048, 235]] },
  "earth-clouds": { share: 1.74, sizes: [[1024, 75], [2048, 252], [4096, 857]], isGrey: true },
  "earth-lights": { share: 1.74, sizes: [[1024, 18], [2048, 61], [4096, 189]], isGrey: true },
  "milky-way": { share: 2, sizes: [[1024, 23], [2048, 102]] },
  "moon-colour": { share: 0.46, sizes: [[1024, 84], [2048, 219], [4096, 559]] },
  "moon-normal": { share: 0.46, sizes: [[1024, 92], [2048, 321]] },
  "moon-height": { share: 0.46, sizes: [[2048, 198]], isGrey: true, isHeight: true },
  "venus-colour": { share: 0.92, sizes: [[1024, 37], [2048, 108]] },
  "mercury-colour": { share: 0.68, sizes: [[1024, 70], [2048, 240]] },
  "mercury-normal": { share: 0.68, sizes: [[1024, 75], [2048, 248]] },
  "mercury-height": { share: 0.68, sizes: [[2048, 136]], isGrey: true, isHeight: true },
  "sun-light": { share: 0.85, sizes: [[1024, 46], [2048, 157], [4096, 389]], isGrey: true },
  "sun-edge": { share: 0.85, sizes: [[1024, 5], [2048, 16]], rows: 0.125, isGrey: true },
  "sun-corona": { share: 0.85, sizes: [[1024, 4]], rows: 0.25, isGrey: true },
  "mars-colour": { share: 0.6, sizes: [[1024, 38], [2048, 159], [4096, 477]] },
  "mars-normal": { share: 0.6, sizes: [[1024, 43], [2048, 183]] },
  "mars-clouds": { share: 0.6, sizes: [[512, 9], [1024, 21]], isGrey: true, isSmall: true },
  "phobos-colour": { share: 0.1, sizes: [[512, 14], [1024, 49]], isSmall: true },
  "phobos-shape": { share: 0.1, sizes: [[512, 19]] },
  "reef-slab-rock-shape": { share: 0.5, sizes: [[512, 58], [1024, 254]], rows: 2, isGrey: true, isRock: true, isUltraRock: true },
  "reef-block-rock-shape": { share: 0.5, sizes: [[512, 58], [1024, 252]], rows: 2, isGrey: true, isRock: true, isUltraRock: true },
  "bennu-shape": { share: 0.5, sizes: [[512, 58], [1024, 268]], rows: 2, isGrey: true, isRock: true },
  "eros-shape": { share: 0.5, sizes: [[512, 50], [1024, 215]], rows: 2, isGrey: true, isRock: true },
  "itokawa-shape": { share: 0.5, sizes: [[512, 54], [1024, 191]], rows: 2, isGrey: true, isRock: true },
  "vesta-shape": { share: 0.5, sizes: [[512, 44], [1024, 145]], rows: 2, isGrey: true, isRock: true },
  "arrokoth-large-shape": { share: 0.5, sizes: [[512, 29], [1024, 89]], rows: 2, isGrey: true, isRock: true },
  "arrokoth-small-shape": { share: 0.5, sizes: [[512, 30], [1024, 90]], rows: 2, isGrey: true, isRock: true },
  "io-colour": { share: 0.52, sizes: [[1024, 77], [2048, 228], [4096, 450]] },
  "io-normal": { share: 0.52, sizes: [[1024, 33], [2048, 126]] },
  "europa-colour": { share: 0.48, sizes: [[1024, 85], [2048, 313], [3072, 592]] },
  "europa-normal": { share: 0.48, sizes: [[1024, 57], [2048, 187]] },
  "jupiter-colour": { share: 0.65, sizes: [[1024, 80], [2048, 250], [3600, 282]] },
  "saturn-colour": { share: 0.95, sizes: [[1024, 11], [2048, 36]] },
  "saturn-rings-lit": { share: 2, sizes: [[1024, 1], [2048, 2], [4096, 4]], height: 4 },
  "saturn-rings-dark": { share: 2, sizes: [[1024, 1], [2048, 3], [4096, 5]], height: 4 },
  "saturn-rings-opacity": { share: 2, sizes: [[1024, 1], [2048, 1], [4096, 2]], height: 4, isGrey: true },
  "nessus-ground": { share: 0.56, sizes: [[1024, 49], [2048, 135]] },
  "nessus-relief": { share: 0.56, sizes: [[1024, 46], [2048, 151]] },
  "nessus-cloud": { share: 0.56, sizes: [[1024, 31], [2048, 118]], isGrey: true },
  "neptune-colour": { share: 1.02, sizes: [[1024, 8], [2048, 23], [4096, 70]] },
  "kepler-colour": { share: 0.51, sizes: [[1024, 58], [2048, 169]] },
  "kepler-normal": { share: 0.51, sizes: [[1024, 88], [2048, 309]] },
};

// Half the way round a world is 3.14 times its width on the screen, but the map goes the
// whole way round and only half is seen, so a map is as sharp as the screen when it is
// this many times as wide as its world is there.
const MAP_PIXELS_PER_SCREEN_PIXEL = Math.PI;

// A map with this share of the wanted width still looks sharp.
const GOOD_ENOUGH = 0.75;

// Rocks are 512 wide wherever the finer ones do not show.
const COARSE_ROCK_WIDTH = 512;
const SMALL_MAP_WIDTH = 512;

// The least a map may shrink to when memory is short.
const LEAST_WIDTH = 256;

// The size of the view the plan is made for: the largest the game's box gets, not what
// it is at the moment, or turning a phone would ask for other files than those kept
// for offline play.
const LARGE_VIEW = { width: 560, height: 620 };
const PHONE_VIEW = { width: 430, height: 320 };
const PHONE_CLASSES = ["strong phone", "phone", "light"];

// The bytes that each pixel of the drawing buffer takes with everything that belongs to
// it (depth, samples, the glare pass's copies, what the browser shows).
const BUFFER_BYTES = { fourSamples: 71, twoSamples: 47, smoothedByBrowser: 40, plain: 16 };

// The shapes of all worlds at each quality, counted twice although Three.js's own copies
// go once a world has been drawn, so that there is some room to spare, and the small pictures of the finish shot.
const SHAPE_BYTES = { ultra: 31 * MEGABYTE, high: 19 * MEGABYTE, medium: 9 * MEGABYTE, low: 5 * MEGABYTE };
const STAND_IN_BYTES = 4 * MEGABYTE;

// How often an open picture is counted: turning it over makes a copy, and handing it to
// the graphics card may make another.
export const OPEN_PICTURE_COPIES = 3;

// The bytes of the drawing buffers for `pixels` pixels.
export function bufferBytes(profile, pixels) {
  if (profile.glareSamples > 2) {
    return pixels * BUFFER_BYTES.fourSamples;
  }
  if (profile.glareSamples > 0) {
    return pixels * BUFFER_BYTES.twoSamples;
  }
  if (profile.isAntialiased) {
    return pixels * BUFFER_BYTES.smoothedByBrowser;
  }
  return pixels * BUFFER_BYTES.plain;
}

// The widest map of its kind the profile allows.
function widthLimit(name, map, profile) {
  if (name === "earth-colour") {
    return profile.earthWidth;
  }
  if (map.isRock === true) {
    const isFine = profile.hasFineRocks && profile.mapWidth > 1024 && (map.isUltraRock !== true || profile.quality === "ultra");
    if (!isFine) {
      return COARSE_ROCK_WIDTH;
    }
  }
  if (map.isSmall === true && profile.mapWidth <= 1024) {
    return SMALL_MAP_WIDTH;
  }
  return profile.mapWidth;
}

// The width of the file to load: the widest under `limit`, or with `wanted` (0 for no
// such wish) the narrowest that is good enough for it. The narrowest file there is when all
// are too wide.
function pickWidth(map, limit, wanted) {
  let chosen = map.sizes[0][0];
  for (const [width] of map.sizes) {
    const isGoodEnough = wanted > 0 && chosen >= wanted * GOOD_ENOUGH;
    if (width <= limit && !isGoodEnough) {
      chosen = width;
    }
  }
  return chosen;
}

// The plan's entry for one map: the file, and the size it has in the graphics memory
// (`shownWidth` x `shownHeight`), which is smaller than the file where the limit is.
function makeEntry(name, map, fileWidth, limit, wanted) {
  const shownWidth = Math.min(fileWidth, limit);
  let rows = 0.5;
  if (map.rows !== undefined) {
    rows = map.rows;
  }
  let fileHeight = fileWidth * rows;
  let shownHeight = shownWidth * rows;
  if (map.height !== undefined) {
    fileHeight = map.height;
    shownHeight = map.height;
  }
  let bytesPerPixel = 4;
  if (map.isGrey === true) {
    bytesPerPixel = 1;
  }
  return {
    name,
    fileName: `${name}_${fileWidth}.webp`,
    fileWidth,
    shownWidth,
    shownHeight,
    isGrey: map.isGrey === true,
    wanted,
    openBytes: fileWidth * fileHeight * 4,
    textureBytes: textureBytes(shownWidth, shownHeight, bytesPerPixel),
  };
}

// The size in bytes of a shipped file, for the loading bar.
export function downloadBytes(fileName) {
  const match = /^(.+)_(\d+)\.webp$/.exec(fileName);
  if (match === null || MAPS[match[1]] === undefined) {
    return 0;
  }
  for (const [width, kilobytes] of MAPS[match[1]].sizes) {
    if (width === Number(match[2])) {
      return kilobytes * 1024;
    }
  }
  return 0;
}

// The other shipped files of the same map, narrower ones first (widest of them first),
// then wider ones: what to try when `fileName` cannot be had.
export function otherWidths(fileName) {
  const match = /^(.+)_(\d+)\.webp$/.exec(fileName);
  if (match === null || MAPS[match[1]] === undefined) {
    return [];
  }
  const own = Number(match[2]);
  const widths = MAPS[match[1]].sizes.map((size) => {
    return size[0];
  });
  const narrower = widths
    .filter((width) => {
      return width < own;
    })
    .reverse();
  const wider = widths.filter((width) => {
    return width > own;
  });
  return narrower.concat(wider).map((width) => {
    return `${match[1]}_${width}.webp`;
  });
}

// Chooses every map for a profile (see profileFor in space/device.js), a view
// `viewHeight` CSS pixels high and `pixelRatio` screen pixels for each of them. The plan:
//   entries                 by map name (see makeEntry)
//   widthOf(name)           the width of the file to load, 0 for a map left out
//   entryOf(fileName)       the entry of a file, or null
//   files()                 every file name
//   textureTotal()          bytes of graphics memory for all maps
//   largestOpen()           bytes of the largest picture while it is open, leaving out
//                           Earth's colour, which comes first when little else is held
export function planMaps({ profile, viewHeight, pixelRatio }) {
  const entries = new Map();
  for (const [name, map] of Object.entries(MAPS)) {
    const hasShadows = profile.hasHeights && (profile.quality === "ultra" || profile.quality === "high");
    if (map.isHeight === true && !hasShadows) {
      continue;
    }
    const wanted = MAP_PIXELS_PER_SCREEN_PIXEL * map.share * viewHeight * pixelRatio;
    // The strips of Saturn's rings weigh next to nothing, so they are never narrower
    // than the narrowest file.
    let limit = widthLimit(name, map, profile);
    if (map.height !== undefined) {
      limit = Math.max(limit, map.sizes[0][0]);
    }
    let wish = wanted;
    if (profile.takesFullMaps) {
      wish = 0;
    }
    entries.set(name, makeEntry(name, map, pickWidth(map, limit, wish), limit, wanted));
  }

  return {
    entries,
    widthOf(name) {
      const entry = entries.get(name);
      if (entry === undefined) {
        return 0;
      }
      return entry.fileWidth;
    },
    entryOf(fileName) {
      const found = Array.from(entries.values()).find((entry) => {
        return entry.fileName === fileName;
      });
      if (found === undefined) {
        return null;
      }
      return found;
    },
    files() {
      return Array.from(entries.values()).map((entry) => {
        return entry.fileName;
      });
    },
    textureTotal() {
      let total = 0;
      for (const entry of entries.values()) {
        total = total + entry.textureBytes;
      }
      return total;
    },
    largestOpen() {
      let largest = 0;
      for (const entry of entries.values()) {
        if (entry.name !== "earth-colour") {
          largest = Math.max(largest, entry.openBytes);
        }
      }
      return largest;
    },
  };
}

// The entry one step smaller, or null when it cannot shrink any more: first the next
// narrower file, then half the size in the graphics memory.
function smallerEntry(entry) {
  const map = MAPS[entry.name];
  let narrower = 0;
  for (const [width] of map.sizes) {
    if (width < entry.shownWidth) {
      narrower = width;
    }
  }
  if (narrower > 0) {
    return makeEntry(entry.name, map, narrower, narrower, entry.wanted);
  }
  if (entry.shownWidth / 2 < LEAST_WIDTH || map.height !== undefined) {
    return null;
  }
  return makeEntry(entry.name, map, entry.fileWidth, entry.shownWidth / 2, entry.wanted);
}

// Shrinks maps a step at a time until they take at most `room` bytes together, counting
// the largest picture while it is open. The map that is widest for what the screen can show
// goes first, so the picture changes as little as possible. Changes and returns the
// plan. It always ends: every step makes one map smaller, and at the smallest it stops.
export function fitUnder(plan, room) {
  while (plan.textureTotal() + plan.largestOpen() * OPEN_PICTURE_COPIES > room) {
    let chosen = null;
    let largestSpare = 0;
    for (const entry of plan.entries.values()) {
      const smaller = smallerEntry(entry);
      const spare = entry.shownWidth / entry.wanted;
      if (smaller !== null && entry.textureBytes > MEGABYTE && spare > largestSpare) {
        largestSpare = spare;
        chosen = smaller;
      }
    }
    if (chosen === null) {
      break;
    }
    plan.entries.set(chosen.name, chosen);
  }
  return plan;
}

// The plan for a device: what planMaps() chooses for the largest view the game has
// there, made to fit under the class's ceiling beside everything else the flight holds.
// `screenRatio` is the screen's own pixels per CSS pixel.
export function planForDevice(profile, screenRatio) {
  let view = LARGE_VIEW;
  if (PHONE_CLASSES.indexOf(profile.className) >= 0) {
    view = PHONE_VIEW;
  }
  const pixelRatio = pixelRatioFor(profile, view.width, view.height, screenRatio);
  const pixels = view.width * view.height * pixelRatio * pixelRatio;
  const taken = bufferBytes(profile, pixels) + SHAPE_BYTES[profile.quality] + STAND_IN_BYTES;
  return fitUnder(planMaps({ profile, viewHeight: view.height, pixelRatio }), profile.ceiling - taken);
}
