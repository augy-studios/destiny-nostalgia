#!/usr/bin/env node
// Works out where Close Up should aim its zoom on each weapon's screenshot,
// and writes the answer to main-site/js/games/close-up-aims.js.
//
// Close Up opens a picture at ×16, so the aim has to land on the weapon
// itself. Most guns sit right of centre and a little above the middle, but a
// sniper rifle, a sword or a glaive runs across the picture on a slant, and a
// fixed aim there shows only the grey backdrop. So this script looks at every
// screenshot ahead of time: it finds the weapon in it (the parts that stand out
// from the smooth backdrop) and picks up to three aims whose ×16 view is mostly
// weapon with some detail in it, and whose ×10 and ×6 views show the weapon
// well too. A view that is flat (a plain stock, a black receiver in shadow)
// or full of glow is used only when a picture has nothing better, and a few
// screenshots the analysis gets wrong have aims picked by hand
// (HAND_PICKED_AIMS). The game picks one of the aims by seed.
//
//   node scripts/close-up-aims.mjs [--cache folder] [--out file] [--report file.json]
//
//   --cache   where the downloaded screenshots are kept (default:
//             close-up-screenshots in the system's temporary folder). A
//             screenshot already there is not downloaded again
//   --out     the module to write (default: main-site/js/games/close-up-aims.js)
//   --report  also write a JSON file with every screenshot's aims and scores
//
// Environment (never commit real values):
//   SUPABASE_URL          e.g. https://abcd1234.supabase.co
//   SUPABASE_SERVICE_KEY  the service role key (server side only)
//
// Only read-only GET requests go to the database. Screenshots come from
// bungie.net a few at a time, with a plain User-Agent and polite retries.
// A screenshot bungie.net says is gone (404 or 410) loses its aims. One that
// could not be downloaded or decoded this time keeps the aims it already has
// in the module, and if more than 5% fail, nothing is written at all.
// Needs Node 20 or newer and ffmpeg on the PATH (to decode the pictures).
// No packages.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readSync, closeSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const BUNGIE_BASE_URL = "https://www.bungie.net";
const USER_AGENT = "DestinyCorridorsTrivia/1.0 (+https://corridors.uwuapps.org; fan trivia site)";
// How many screenshots are downloaded, and decoded, at the same time.
const DOWNLOAD_CONCURRENCY = 4;
const DECODE_CONCURRENCY = 4;
// How long one request may take, and the longest Retry-After honoured.
const REQUEST_TIMEOUT_MILLISECONDS = 30000;
const LONGEST_RETRY_WAIT_MILLISECONDS = 60000;
// The run writes nothing when more than this share of the screenshots could
// not be downloaded or decoded (bungie.net having a bad day, ffmpeg broken):
// a screenshot that fails keeps the aims it had, but so many failures more
// likely mean something is wrong with the run itself.
const MOST_FAILURES_ALLOWED = 0.05;

// The size each screenshot is shrunk to before it is looked at. Bungie's
// screenshots are 1920 × 1080, so one pixel here is three there.
export const RASTER_WIDTH = 640;
export const RASTER_HEIGHT = 360;

// The zoom levels that have to show the weapon: Close Up's first three
// (ZOOMS in js/games/close-up.js). The later ones show most of the picture.
const ZOOM_CLOSEST = 16;
const ZOOM_SECOND = 10;
const ZOOM_THIRD = 6;

// Finding the weapon (see weaponMask). A pixel is weapon when its colour is
// at least DIFFERENCE_THRESHOLD (0 to 255) away from the backdrop's at that
// spot. Thin lines are then rubbed out (an opening OPEN_RADIUS pixels wide),
// gaps closed (CLOSE_RADIUS), holes smaller than MAX_HOLE_SHARE of the picture
// filled in, and only pieces of at least MIN_PIECE_SHARE of the picture, and
// MIN_PIECE_OF_LARGEST of the largest piece, kept.
const DIFFERENCE_THRESHOLD = 13;
const OPEN_RADIUS = 1;
const CLOSE_RADIUS = 2;
const MAX_HOLE_SHARE = 0.004;
const MIN_PIECE_SHARE = 0.0008;
const MIN_PIECE_OF_LARGEST = 0.04;
// The backdrop model: a smooth surface (every power of across and down up to
// this degree) fitted to the backdrop's pixels, refitted this many times.
const BACKDROP_DEGREE = 4;
const BACKDROP_ROUNDS = 4;
// How far from the fitted surface a pixel may be and still count as backdrop
// for the next fit.
const BACKDROP_FIT_TOLERANCE = 10;

// Choosing the aims (see chooseAims). An aim's ×16 view must be at least
// MIN_CLOSEST_COVER weapon. A very thin weapon (a slim sword or bow) may have
// no such spot, and then its aims need only THIN_CLOSEST_COVER. Edge pixels (detail) are those whose brightness
// changes by at least EDGE_THRESHOLD across them (a Sobel magnitude).
const MIN_CLOSEST_COVER = 0.75;
const THIN_CLOSEST_COVER = 0.5;
const EDGE_THRESHOLD = 60;
// The share of edge pixels in a ×16 view that counts as full marks for detail.
const DETAIL_ENOUGH = 0.5;
// A ×16 view is dull, and used only when a picture has nothing better, when
// less than MIN_DETAIL of it is edges on the weapon, or when its brightness
// varies by less than MIN_CONTRAST (a standard deviation, 0 to 255): a flat
// stock, a black receiver in shadow, a plain painted blade.
const MIN_DETAIL = 0.3;
const MIN_CONTRAST = 12;
// A view is dull too when less than MIN_FINE_DETAIL of it is fine detail:
// pixels whose brightness differs from their four neighbours' by at least
// FINE_DETAIL_THRESHOLD in all (a Laplacian). Unlike the edge measure above,
// this stays low on a smooth glow or glare halo, however steep its slope.
const MIN_FINE_DETAIL = 0.2;
const FINE_DETAIL_THRESHOLD = 15;
// Pixels at least GLARE_BRIGHTNESS bright are glow, glare or bare light. A
// ×16 view more than GLARE_ALLOWANCE of them loses GLARE_WEIGHT points for each
// whole share over, since a view full of light shows nothing to recognise
// (an energy blade, a lens flare, a shiny barrel).
const GLARE_BRIGHTNESS = 200;
const GLARE_ALLOWANCE = 0.25;
const GLARE_WEIGHT = 1.5;
// How far apart (in pixels of the full 1920 × 1080 picture) two aims of the
// same picture should be: the first try asks for WIDE_SPACING, a second try
// fills any places left with NARROW_SPACING.
const WIDE_SPACING = 200;
const NARROW_SPACING = 110;
const AIMS_PER_PICTURE = 3;

// Aims picked by hand, for the few screenshots the analysis gets wrong. They
// replace the worked-out aims. Each was checked in the game's own frame at
// ×16, ×10 and ×6.
const HAND_PICKED_AIMS = Object.freeze({
  // Praxic Blade: the analysis likes the green energy blade, which at ×16 is
  // a bright glow with nothing to recognise. These are on the hilt.
  "3049715579": [38, 62, 29, 70, 25, 73],
  // Lance Ephemeral: the third worked-out aim was mostly lens glare off the
  // white receiver. The third here is on the cyan grip by the gold barrel.
  "688593230": [72, 49, 87, 51, 26, 63],
  // Apostate: the second worked-out aim looked through a hole in the stock at
  // the grey backdrop. The second here is on the red spines and blue barrel.
  "846241149": [80, 47, 64, 51, 40, 58],
  // Good Counsel IX, Wolfsbane and The Ever-Present: an aim landed on the
  // bright bloom round a shiny part, which is mostly light and backdrop at
  // ×16. Each such aim is swapped for one on the receiver, the axe head or
  // the grip.
  "3435238843": [60, 42, 48, 58, 80, 50],
  "1753923263": [73, 47, 82, 57, 80, 35],
  "3177074192": [70, 43, 63, 57, 84, 60],
});
// Aims stay inside this range, in percent of the picture.
const LOWEST_AIM = 5;
const HIGHEST_AIM = 95;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Waits for the given number of milliseconds.
function sleep(milliseconds) {
  return new Promise((resolveWait) => {
    setTimeout(resolveWait, milliseconds);
  });
}

// The value given after a command line flag, or `fallback` when the flag is
// not there.
function flagValue(commandLineArguments, flag, fallback) {
  const position = commandLineArguments.indexOf(flag);
  if (position === -1 || position + 1 >= commandLineArguments.length) {
    return fallback;
  }
  return commandLineArguments[position + 1];
}

// Runs `work` on every item, at most `concurrency` at a time, and resolves to
// the results in the same order as the items.
async function mapWithConcurrency(items, concurrency, work) {
  const results = new Array(items.length);
  let nextIndex = 0;
  // Takes the next item not yet started, until there are none left.
  async function worker() {
    while (nextIndex < items.length) {
      const itemIndex = nextIndex;
      nextIndex += 1;
      results[itemIndex] = await work(items[itemIndex], itemIndex);
    }
  }
  const workers = [];
  for (let workerIndex = 0; workerIndex < concurrency; workerIndex += 1) {
    workers.push(worker());
  }
  await Promise.all(workers);
  return results;
}

// A screenshot's file id: its file name without ".jpg"
// ("/common/destiny2_content/screenshots/1291270049.jpg" gives "1291270049"),
// or null for a path of any other shape. This is the key close-up-aims.js
// uses, and the pattern is the one storedAims in js/games/close-up.js reads
// it with, so the game finds every entry written here.
export function screenshotId(path) {
  const fileName = /\/([A-Za-z0-9_-]+)\.jpg$/.exec(String(path));
  if (fileName === null) {
    return null;
  }
  return fileName[1];
}

// ---------------------------------------------------------------------------
// HTTP with polite retries
// ---------------------------------------------------------------------------

// Retries 429, 5xx, network errors and requests that take longer than
// REQUEST_TIMEOUT_MILLISECONDS, with growing waits, honouring Retry-After up
// to LONGEST_RETRY_WAIT_MILLISECONDS. Resolves to the response for any other
// answer (the caller decides what a 404 means), and throws after five failed
// attempts.
async function fetchPolite(url, options = {}) {
  for (let attempt = 1; ; attempt += 1) {
    let response;
    try {
      response = await fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MILLISECONDS) });
    } catch (error) {
      if (attempt >= 5) {
        throw new Error(`${url}: ${error.message}`);
      }
      await sleep(1000 * attempt);
      continue;
    }
    const isRetryable = response.status === 429 || response.status >= 500;
    if (!isRetryable) {
      return response;
    }
    if (attempt >= 5) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    let waitMilliseconds = Number(response.headers.get("retry-after")) * 1000;
    if (!Number.isFinite(waitMilliseconds) || waitMilliseconds <= 0) {
      waitMilliseconds = 1500 * attempt;
    }
    await sleep(Math.min(waitMilliseconds, LONGEST_RETRY_WAIT_MILLISECONDS));
  }
}

// Every screenshot path in the weapons table (Destiny 2's picture of each
// weapon), without repeats, in a fixed order. Read a page at a time, since
// Supabase stops a read at 1,000 rows.
async function screenshotPaths(supabaseUrl, serviceKey) {
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const paths = new Set();
  for (let offset = 0; ; offset += 1000) {
    const url = `${supabaseUrl}/rest/v1/destinycorridors_weapons?select=look:bungie->d2->>image&bungie->d2->>image=not.is.null&order=id.asc&limit=1000&offset=${offset}`;
    const response = await fetchPolite(url, { headers: headers });
    if (!response.ok) {
      throw new Error(`Reading the weapons table: HTTP ${response.status}`);
    }
    const page = await response.json();
    for (const row of page) {
      if (typeof row.look === "string" && row.look) {
        paths.add(row.look);
      }
    }
    if (page.length < 1000) {
      break;
    }
  }
  return [...paths].sort();
}

// Whether some bytes start the way every JPEG file does (FF D8 FF).
function looksLikeJpeg(bytes) {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

// Whether a file on disk starts like a JPEG (see looksLikeJpeg).
function fileLooksLikeJpeg(filePath) {
  const start = Buffer.alloc(3);
  const handle = openSync(filePath, "r");
  const readCount = readSync(handle, start, 0, 3, 0);
  closeSync(handle);
  return looksLikeJpeg(start.subarray(0, readCount));
}

// Downloads one screenshot into the cache folder, unless it is already there.
// Resolves to the file's path, or to null when bungie.net says the picture is
// gone (404 or 410). Throws for any other failure (another error status, an
// answer that is not a JPEG, a network error), so the caller can tell a
// picture that is gone from one that could not be fetched this time. Only a
// whole JPEG is put in the cache, so a maintenance page or a cut-off download
// is never kept.
async function cachedScreenshot(path, cacheFolder) {
  const filePath = join(cacheFolder, `${screenshotId(path)}.jpg`);
  if (existsSync(filePath) && statSync(filePath).size > 0 && fileLooksLikeJpeg(filePath)) {
    return filePath;
  }
  const response = await fetchPolite(`${BUNGIE_BASE_URL}${path}`, { headers: { "User-Agent": USER_AGENT } });
  if (response.status === 404 || response.status === 410) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!looksLikeJpeg(bytes)) {
    throw new Error(`the answer is not a JPEG (${response.headers.get("content-type")})`);
  }
  // A whole JPEG ends with FF D9; one without it was cut off.
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new Error("the download was cut off");
  }
  const partialPath = `${filePath}.part`;
  writeFileSync(partialPath, bytes);
  renameSync(partialPath, filePath);
  return filePath;
}

// ---------------------------------------------------------------------------
// Decoding a screenshot
// ---------------------------------------------------------------------------

// Shrinks a picture file to RASTER_WIDTH × RASTER_HEIGHT with ffmpeg and
// resolves to its pixels: a Uint8Array of red, green, blue for each pixel,
// row by row. The game shows the picture in a 16:9 frame with object-fit:
// cover, so a picture of another shape (some of Bungie's are 1920 × 1051,
// 1790 × 1089 or 1902 × 989) is cut to the 16:9 middle first, just as the
// frame cuts it, and the aims' percentages are of that middle part.
export function decodeScreenshot(filePath) {
  return new Promise((resolvePixels, rejectPixels) => {
    // The backslashes keep the commas inside min() from ending the filter.
    const ffmpegArguments = [
      "-v", "error", "-i", filePath,
      "-vf", `crop=w=min(iw\\,ih*16/9):h=min(ih\\,iw*9/16),scale=${RASTER_WIDTH}:${RASTER_HEIGHT}:flags=area`,
      "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
    ];
    const decoder = spawn("ffmpeg", ffmpegArguments, { stdio: ["ignore", "pipe", "pipe"] });
    const chunks = [];
    let errorText = "";
    decoder.stdout.on("data", (chunk) => {
      chunks.push(chunk);
    });
    decoder.stderr.on("data", (chunk) => {
      errorText += chunk.toString();
    });
    decoder.on("error", rejectPixels);
    decoder.on("close", (exitCode) => {
      const pixels = new Uint8Array(Buffer.concat(chunks));
      if (exitCode !== 0 || pixels.length !== RASTER_WIDTH * RASTER_HEIGHT * 3) {
        rejectPixels(new Error(`ffmpeg could not decode ${filePath}: ${errorText.trim()}`));
        return;
      }
      resolvePixels(pixels);
    });
  });
}

// ---------------------------------------------------------------------------
// The backdrop: a smooth surface fitted to the picture
// ---------------------------------------------------------------------------

// The powers of across and down that make up the backdrop surface: every
// [acrossPower, downPower] whose sum is at most BACKDROP_DEGREE.
function surfaceTerms() {
  const terms = [];
  for (let acrossPower = 0; acrossPower <= BACKDROP_DEGREE; acrossPower += 1) {
    for (let downPower = 0; acrossPower + downPower <= BACKDROP_DEGREE; downPower += 1) {
      terms.push([acrossPower, downPower]);
    }
  }
  return terms;
}

// The value of each surface term at one spot (across and down from -1 to 1).
function termValues(terms, across, down) {
  const values = new Float64Array(terms.length);
  for (let termIndex = 0; termIndex < terms.length; termIndex += 1) {
    values[termIndex] = Math.pow(across, terms[termIndex][0]) * Math.pow(down, terms[termIndex][1]);
  }
  return values;
}

// Solves the square system matrix × answer = right side (Gaussian elimination
// with the largest pivot first). Both arrays are changed. Returns the answer,
// or null when the system has no single answer.
function solveLinearSystem(matrix, rightSide) {
  const size = rightSide.length;
  for (let column = 0; column < size; column += 1) {
    let pivotRow = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivotRow][column])) {
        pivotRow = row;
      }
    }
    if (Math.abs(matrix[pivotRow][column]) < 1e-12) {
      return null;
    }
    const swappedRow = matrix[column];
    matrix[column] = matrix[pivotRow];
    matrix[pivotRow] = swappedRow;
    const swappedValue = rightSide[column];
    rightSide[column] = rightSide[pivotRow];
    rightSide[pivotRow] = swappedValue;
    for (let row = column + 1; row < size; row += 1) {
      const factor = matrix[row][column] / matrix[column][column];
      for (let otherColumn = column; otherColumn < size; otherColumn += 1) {
        matrix[row][otherColumn] -= factor * matrix[column][otherColumn];
      }
      rightSide[row] -= factor * rightSide[column];
    }
  }
  const answer = new Float64Array(size);
  for (let row = size - 1; row >= 0; row -= 1) {
    let sum = rightSide[row];
    for (let column = row + 1; column < size; column += 1) {
      sum -= matrix[row][column] * answer[column];
    }
    answer[row] = sum / matrix[row][row];
  }
  return answer;
}

// The backdrop colour at every pixel: a Float32Array laid out like the
// pixels. Bungie's backdrops are a smooth grey gradient (lighter in the middle
// or at the top), so a low-degree surface per colour fits them well. The first
// fit uses only a band round the edges, where the weapon hardly ever is; each
// later fit uses every pixel (a sample of them) that the previous surface
// explained to within BACKDROP_FIT_TOLERANCE, which leaves the weapon out.
function backdropColours(pixels) {
  const terms = surfaceTerms();
  const termCount = terms.length;
  const sampleStep = 3;
  const sampleSpots = [];
  for (let row = 0; row < RASTER_HEIGHT; row += sampleStep) {
    for (let column = 0; column < RASTER_WIDTH; column += sampleStep) {
      const across = (column / (RASTER_WIDTH - 1)) * 2 - 1;
      const down = (row / (RASTER_HEIGHT - 1)) * 2 - 1;
      sampleSpots.push({ pixelIndex: row * RASTER_WIDTH + column, across: across, down: down, values: termValues(terms, across, down) });
    }
  }

  // Whether a sample spot is in the outer band used for the first fit.
  function isInEdgeBand(spot) {
    return Math.abs(spot.across) > 0.84 || Math.abs(spot.down) > 0.8;
  }

  let coefficients = null;
  for (let round = 0; round < BACKDROP_ROUNDS; round += 1) {
    const matrix = [];
    for (let row = 0; row < termCount; row += 1) {
      matrix.push(new Float64Array(termCount));
    }
    const rightSides = [new Float64Array(termCount), new Float64Array(termCount), new Float64Array(termCount)];
    let usedCount = 0;
    for (const spot of sampleSpots) {
      let isUsed = false;
      if (coefficients === null) {
        isUsed = isInEdgeBand(spot);
      } else {
        isUsed = true;
        for (let channel = 0; channel < 3; channel += 1) {
          let fitted = 0;
          for (let termIndex = 0; termIndex < termCount; termIndex += 1) {
            fitted += coefficients[channel][termIndex] * spot.values[termIndex];
          }
          if (Math.abs(pixels[spot.pixelIndex * 3 + channel] - fitted) > BACKDROP_FIT_TOLERANCE) {
            isUsed = false;
          }
        }
      }
      if (!isUsed) {
        continue;
      }
      usedCount += 1;
      for (let row = 0; row < termCount; row += 1) {
        for (let column = row; column < termCount; column += 1) {
          matrix[row][column] += spot.values[row] * spot.values[column];
        }
        for (let channel = 0; channel < 3; channel += 1) {
          rightSides[channel][row] += spot.values[row] * pixels[spot.pixelIndex * 3 + channel];
        }
      }
    }
    if (usedCount < termCount * 4) {
      break;
    }
    for (let row = 0; row < termCount; row += 1) {
      for (let column = 0; column < row; column += 1) {
        matrix[row][column] = matrix[column][row];
      }
    }
    const newCoefficients = [];
    for (let channel = 0; channel < 3; channel += 1) {
      const matrixCopy = matrix.map((matrixRow) => {
        return Float64Array.from(matrixRow);
      });
      const answer = solveLinearSystem(matrixCopy, Float64Array.from(rightSides[channel]));
      if (answer === null) {
        break;
      }
      newCoefficients.push(answer);
    }
    if (newCoefficients.length < 3) {
      break;
    }
    coefficients = newCoefficients;
  }

  const backdrop = new Float32Array(RASTER_WIDTH * RASTER_HEIGHT * 3);
  if (coefficients === null) {
    return backdrop;
  }
  // Each row's surface is a polynomial in `across` alone: its coefficients
  // (one per power of across) are worked out once per row, which is much
  // quicker than every term at every pixel.
  const acrossPowers = [];
  for (let column = 0; column < RASTER_WIDTH; column += 1) {
    const across = (column / (RASTER_WIDTH - 1)) * 2 - 1;
    const powers = new Float64Array(BACKDROP_DEGREE + 1);
    for (let power = 0; power <= BACKDROP_DEGREE; power += 1) {
      powers[power] = Math.pow(across, power);
    }
    acrossPowers.push(powers);
  }
  for (let row = 0; row < RASTER_HEIGHT; row += 1) {
    const down = (row / (RASTER_HEIGHT - 1)) * 2 - 1;
    const rowCoefficients = [];
    for (let channel = 0; channel < 3; channel += 1) {
      const coefficientsByPower = new Float64Array(BACKDROP_DEGREE + 1);
      for (let termIndex = 0; termIndex < termCount; termIndex += 1) {
        const acrossPower = terms[termIndex][0];
        const downPower = terms[termIndex][1];
        coefficientsByPower[acrossPower] += coefficients[channel][termIndex] * Math.pow(down, downPower);
      }
      rowCoefficients.push(coefficientsByPower);
    }
    for (let column = 0; column < RASTER_WIDTH; column += 1) {
      const pixelIndex = row * RASTER_WIDTH + column;
      const powers = acrossPowers[column];
      for (let channel = 0; channel < 3; channel += 1) {
        let fitted = 0;
        for (let power = 0; power <= BACKDROP_DEGREE; power += 1) {
          fitted += rowCoefficients[channel][power] * powers[power];
        }
        backdrop[pixelIndex * 3 + channel] = fitted;
      }
    }
  }
  return backdrop;
}

// ---------------------------------------------------------------------------
// Masks (one byte per pixel: 1 inside, 0 outside)
// ---------------------------------------------------------------------------

// A summed-area table of a per-pixel array: entry (row, column) of the
// (width + 1) × (height + 1) table is the sum of every value above and left
// of that pixel. Any rectangle's sum then takes four lookups (rectangleSum).
function summedAreaTable(values, width, height) {
  const table = new Float64Array((width + 1) * (height + 1));
  for (let row = 0; row < height; row += 1) {
    let rowSum = 0;
    for (let column = 0; column < width; column += 1) {
      rowSum += values[row * width + column];
      table[(row + 1) * (width + 1) + column + 1] = table[row * (width + 1) + column + 1] + rowSum;
    }
  }
  return table;
}

// The sum of the values in columns left..right-1 and rows top..bottom-1, from
// a summed-area table of a picture `width` pixels wide. The edges are clamped
// to the picture.
function rectangleSum(table, width, height, left, top, right, bottom) {
  const clampedLeft = Math.max(0, Math.min(width, left));
  const clampedRight = Math.max(0, Math.min(width, right));
  const clampedTop = Math.max(0, Math.min(height, top));
  const clampedBottom = Math.max(0, Math.min(height, bottom));
  const stride = width + 1;
  return table[clampedBottom * stride + clampedRight] - table[clampedTop * stride + clampedRight]
    - table[clampedBottom * stride + clampedLeft] + table[clampedTop * stride + clampedLeft];
}

// Grows a mask (a dilation) or shrinks it (an erosion) by a square
// `radius` pixels each way. Outside the picture counts as outside the mask.
function growOrShrink(mask, radius, isGrowing) {
  const table = summedAreaTable(mask, RASTER_WIDTH, RASTER_HEIGHT);
  const fullCount = (radius * 2 + 1) * (radius * 2 + 1);
  const result = new Uint8Array(mask.length);
  for (let row = 0; row < RASTER_HEIGHT; row += 1) {
    for (let column = 0; column < RASTER_WIDTH; column += 1) {
      const count = rectangleSum(table, RASTER_WIDTH, RASTER_HEIGHT, column - radius, row - radius, column + radius + 1, row + radius + 1);
      if (isGrowing && count > 0) {
        result[row * RASTER_WIDTH + column] = 1;
      }
      if (!isGrowing && count >= fullCount) {
        result[row * RASTER_WIDTH + column] = 1;
      }
    }
  }
  return result;
}

// The connected pieces of a mask (pixels touching side by side or corner to
// corner): an Int32Array giving each pixel its piece's number (0 for none,
// pieces counted from 1), and each piece's size.
function maskPieces(mask) {
  const labels = new Int32Array(mask.length);
  const sizes = [0];
  const stack = new Int32Array(mask.length);
  for (let startIndex = 0; startIndex < mask.length; startIndex += 1) {
    if (!mask[startIndex] || labels[startIndex]) {
      continue;
    }
    const label = sizes.length;
    let size = 0;
    let stackLength = 0;
    stack[stackLength] = startIndex;
    stackLength += 1;
    labels[startIndex] = label;
    while (stackLength > 0) {
      stackLength -= 1;
      const pixelIndex = stack[stackLength];
      size += 1;
      const row = Math.floor(pixelIndex / RASTER_WIDTH);
      const column = pixelIndex - row * RASTER_WIDTH;
      for (let rowStep = -1; rowStep <= 1; rowStep += 1) {
        for (let columnStep = -1; columnStep <= 1; columnStep += 1) {
          const neighbourRow = row + rowStep;
          const neighbourColumn = column + columnStep;
          if (neighbourRow < 0 || neighbourRow >= RASTER_HEIGHT || neighbourColumn < 0 || neighbourColumn >= RASTER_WIDTH) {
            continue;
          }
          const neighbourIndex = neighbourRow * RASTER_WIDTH + neighbourColumn;
          if (mask[neighbourIndex] && !labels[neighbourIndex]) {
            labels[neighbourIndex] = label;
            stack[stackLength] = neighbourIndex;
            stackLength += 1;
          }
        }
      }
    }
    sizes.push(size);
  }
  return { labels: labels, sizes: sizes };
}

// Fills the holes of a mask smaller than `maxHoleSize` pixels: pieces of the
// outside that do not touch the picture's edge. Bigger holes (the space
// inside a bow's string, say) stay open, since they show the backdrop.
function fillSmallHoles(mask, maxHoleSize) {
  const outside = new Uint8Array(mask.length);
  for (let pixelIndex = 0; pixelIndex < mask.length; pixelIndex += 1) {
    if (!mask[pixelIndex]) {
      outside[pixelIndex] = 1;
    }
  }
  const pieces = maskPieces(outside);
  const touchesEdge = new Uint8Array(pieces.sizes.length);
  for (let column = 0; column < RASTER_WIDTH; column += 1) {
    touchesEdge[pieces.labels[column]] = 1;
    touchesEdge[pieces.labels[(RASTER_HEIGHT - 1) * RASTER_WIDTH + column]] = 1;
  }
  for (let row = 0; row < RASTER_HEIGHT; row += 1) {
    touchesEdge[pieces.labels[row * RASTER_WIDTH]] = 1;
    touchesEdge[pieces.labels[row * RASTER_WIDTH + RASTER_WIDTH - 1]] = 1;
  }
  const filled = Uint8Array.from(mask);
  for (let pixelIndex = 0; pixelIndex < mask.length; pixelIndex += 1) {
    const label = pieces.labels[pixelIndex];
    if (label && !touchesEdge[label] && pieces.sizes[label] <= maxHoleSize) {
      filled[pixelIndex] = 1;
    }
  }
  return filled;
}

// The brightness of each pixel (0 to 255), weighing red, green and blue the
// way the eye does.
function brightnessOf(pixels) {
  const brightness = new Float32Array(RASTER_WIDTH * RASTER_HEIGHT);
  for (let pixelIndex = 0; pixelIndex < brightness.length; pixelIndex += 1) {
    brightness[pixelIndex] = 0.299 * pixels[pixelIndex * 3] + 0.587 * pixels[pixelIndex * 3 + 1] + 0.114 * pixels[pixelIndex * 3 + 2];
  }
  return brightness;
}

// How sharply the brightness changes at each pixel (a Sobel magnitude, 0 to
// about 1,400): high on edges, markings and small parts, low on flat paint
// and on the backdrop.
function edgeStrengths(brightness) {
  const strengths = new Float32Array(brightness.length);
  for (let row = 1; row < RASTER_HEIGHT - 1; row += 1) {
    for (let column = 1; column < RASTER_WIDTH - 1; column += 1) {
      const pixelIndex = row * RASTER_WIDTH + column;
      const above = pixelIndex - RASTER_WIDTH;
      const below = pixelIndex + RASTER_WIDTH;
      const acrossChange = (brightness[above + 1] + 2 * brightness[pixelIndex + 1] + brightness[below + 1])
        - (brightness[above - 1] + 2 * brightness[pixelIndex - 1] + brightness[below - 1]);
      const downChange = (brightness[below - 1] + 2 * brightness[below] + brightness[below + 1])
        - (brightness[above - 1] + 2 * brightness[above] + brightness[above + 1]);
      strengths[pixelIndex] = Math.sqrt(acrossChange * acrossChange + downChange * downChange);
    }
  }
  return strengths;
}

// Where the weapon is: a mask of the pixels that stand out from the fitted
// backdrop (brighter, darker or more colourful), with the backdrop's faint
// line art and specks rubbed out, gaps between a weapon's parts closed, small
// holes filled, and stray bits (glints, lens flare speckle) dropped.
export function weaponMask(pixels) {
  const backdrop = backdropColours(pixels);
  const standsOut = new Uint8Array(RASTER_WIDTH * RASTER_HEIGHT);
  for (let pixelIndex = 0; pixelIndex < standsOut.length; pixelIndex += 1) {
    let largestDifference = 0;
    for (let channel = 0; channel < 3; channel += 1) {
      const difference = Math.abs(pixels[pixelIndex * 3 + channel] - backdrop[pixelIndex * 3 + channel]);
      if (difference > largestDifference) {
        largestDifference = difference;
      }
    }
    if (largestDifference >= DIFFERENCE_THRESHOLD) {
      standsOut[pixelIndex] = 1;
    }
  }
  const opened = growOrShrink(growOrShrink(standsOut, OPEN_RADIUS, false), OPEN_RADIUS, true);
  const closed = growOrShrink(growOrShrink(opened, CLOSE_RADIUS, true), CLOSE_RADIUS, false);
  const filled = fillSmallHoles(closed, Math.round(MAX_HOLE_SHARE * RASTER_WIDTH * RASTER_HEIGHT));
  const pieces = maskPieces(filled);
  let largestSize = 0;
  for (let label = 1; label < pieces.sizes.length; label += 1) {
    if (pieces.sizes[label] > largestSize) {
      largestSize = pieces.sizes[label];
    }
  }
  const minimumSize = Math.max(MIN_PIECE_SHARE * RASTER_WIDTH * RASTER_HEIGHT, MIN_PIECE_OF_LARGEST * largestSize);
  const mask = new Uint8Array(filled.length);
  for (let pixelIndex = 0; pixelIndex < filled.length; pixelIndex += 1) {
    const label = pieces.labels[pixelIndex];
    if (label && pieces.sizes[label] >= minimumSize) {
      mask[pixelIndex] = 1;
    }
  }
  return mask;
}

// ---------------------------------------------------------------------------
// Choosing the aims
// ---------------------------------------------------------------------------

// The part of the picture on show at a zoom, as Close Up draws it: the
// picture is scaled by `zoom` with transform-origin at (aimAcross%, aimDown%),
// so that point stays put and the view runs from aim × (1 - 1 / zoom) for
// 100 / zoom percent each way. Returns the view's edges in percent.
export function visibleWindow(aimAcross, aimDown, zoom) {
  const left = aimAcross * (1 - 1 / zoom);
  const top = aimDown * (1 - 1 / zoom);
  return { left: left, top: top, right: left + 100 / zoom, bottom: top + 100 / zoom };
}

// The share (0 to 1) of a view whose values in a summed-area table are set,
// for a view given in percent of the picture.
function windowShare(table, view) {
  const left = Math.round((view.left / 100) * RASTER_WIDTH);
  const right = Math.round((view.right / 100) * RASTER_WIDTH);
  const top = Math.round((view.top / 100) * RASTER_HEIGHT);
  const bottom = Math.round((view.bottom / 100) * RASTER_HEIGHT);
  const area = Math.max(1, (right - left) * (bottom - top));
  return rectangleSum(table, RASTER_WIDTH, RASTER_HEIGHT, left, top, right, bottom) / area;
}

// How well each possible aim (every whole percent from LOWEST_AIM to
// HIGHEST_AIM each way) shows the weapon: the share of weapon in its ×16, ×10
// and ×6 views, the share of edge pixels on the weapon in its ×16 view, and a
// score that weighs them up. Only aims whose ×16 view is at least
// THIN_CLOSEST_COVER weapon are listed, best score first.
export function scoreAims(mask, edges, brightness) {
  const maskTable = summedAreaTable(mask, RASTER_WIDTH, RASTER_HEIGHT);
  const brightnessTable = summedAreaTable(brightness, RASTER_WIDTH, RASTER_HEIGHT);
  const squaredBrightness = new Float32Array(brightness.length);
  const isBright = new Uint8Array(brightness.length);
  for (let pixelIndex = 0; pixelIndex < brightness.length; pixelIndex += 1) {
    squaredBrightness[pixelIndex] = brightness[pixelIndex] * brightness[pixelIndex];
    if (brightness[pixelIndex] >= GLARE_BRIGHTNESS) {
      isBright[pixelIndex] = 1;
    }
  }
  const squaredTable = summedAreaTable(squaredBrightness, RASTER_WIDTH, RASTER_HEIGHT);
  const brightTable = summedAreaTable(isBright, RASTER_WIDTH, RASTER_HEIGHT);
  const edgeMeanTable = summedAreaTable(edges, RASTER_WIDTH, RASTER_HEIGHT);
  const isFineDetail = new Uint8Array(brightness.length);
  for (let row = 1; row < RASTER_HEIGHT - 1; row += 1) {
    for (let column = 1; column < RASTER_WIDTH - 1; column += 1) {
      const pixelIndex = row * RASTER_WIDTH + column;
      const laplacian = 4 * brightness[pixelIndex] - brightness[pixelIndex - 1] - brightness[pixelIndex + 1]
        - brightness[pixelIndex - RASTER_WIDTH] - brightness[pixelIndex + RASTER_WIDTH];
      if (Math.abs(laplacian) >= FINE_DETAIL_THRESHOLD) {
        isFineDetail[pixelIndex] = 1;
      }
    }
  }
  const fineDetailTable = summedAreaTable(isFineDetail, RASTER_WIDTH, RASTER_HEIGHT);
  const edgeOnWeapon = new Uint8Array(mask.length);
  for (let pixelIndex = 0; pixelIndex < mask.length; pixelIndex += 1) {
    if (mask[pixelIndex] && edges[pixelIndex] >= EDGE_THRESHOLD) {
      edgeOnWeapon[pixelIndex] = 1;
    }
  }
  const edgeTable = summedAreaTable(edgeOnWeapon, RASTER_WIDTH, RASTER_HEIGHT);
  const candidates = [];
  for (let aimAcross = LOWEST_AIM; aimAcross <= HIGHEST_AIM; aimAcross += 1) {
    for (let aimDown = LOWEST_AIM; aimDown <= HIGHEST_AIM; aimDown += 1) {
      const closestView = visibleWindow(aimAcross, aimDown, ZOOM_CLOSEST);
      const closestCover = windowShare(maskTable, closestView);
      if (closestCover < THIN_CLOSEST_COVER) {
        continue;
      }
      const secondCover = windowShare(maskTable, visibleWindow(aimAcross, aimDown, ZOOM_SECOND));
      const thirdCover = windowShare(maskTable, visibleWindow(aimAcross, aimDown, ZOOM_THIRD));
      const detail = windowShare(edgeTable, closestView);
      const viewBrightness = windowShare(brightnessTable, closestView);
      const viewContrast = Math.sqrt(Math.max(0, windowShare(squaredTable, closestView) - viewBrightness * viewBrightness));
      const brightShare = windowShare(brightTable, closestView);
      const edgeMean = windowShare(edgeMeanTable, closestView);
      const fineDetail = windowShare(fineDetailTable, closestView);
      // How much weapon there is round the ×16 view (a square three times
      // as wide, centred on it): high on a gun's body, low on a thin barrel
      // tip, so the aims favour the parts that say most about the weapon.
      const closestMiddleAcross = (closestView.left + closestView.right) / 2;
      const closestMiddleDown = (closestView.top + closestView.bottom) / 2;
      const surroundHalf = (3 * 100) / ZOOM_CLOSEST / 2;
      const surroundCover = windowShare(maskTable, {
        left: closestMiddleAcross - surroundHalf,
        top: closestMiddleDown - surroundHalf,
        right: closestMiddleAcross + surroundHalf,
        bottom: closestMiddleDown + surroundHalf,
      });
      // Each part counts up to a point: a view half edges is as good as any.
      const detailScore = Math.min(1, detail / DETAIL_ENOUGH);
      // The ×16 view being weapon counts most, then the weapon round it and
      // the detail in it, then the ×10 view, and the ×6 view least (by then
      // almost any aim on the weapon shows plenty of it).
      // A view full of glow or glare loses points (see GLARE_ALLOWANCE).
      const glarePenalty = GLARE_WEIGHT * Math.max(0, brightShare - GLARE_ALLOWANCE);
      const score = 2 * closestCover + 0.7 * Math.min(1, secondCover / 0.8) + 0.3 * Math.min(1, thirdCover / 0.55)
        + 1.5 * surroundCover + 1 * detailScore - glarePenalty;
      const isDull = detail < MIN_DETAIL || viewContrast < MIN_CONTRAST || fineDetail < MIN_FINE_DETAIL;
      candidates.push({
        aimAcross: aimAcross,
        aimDown: aimDown,
        closestCover: closestCover,
        secondCover: secondCover,
        thirdCover: thirdCover,
        surroundCover: surroundCover,
        detail: detail,
        viewBrightness: viewBrightness,
        viewContrast: viewContrast,
        brightShare: brightShare,
        edgeMean: edgeMean,
        fineDetail: fineDetail,
        isDull: isDull,
        score: score,
      });
    }
  }
  candidates.sort((firstCandidate, secondCandidate) => {
    return secondCandidate.score - firstCandidate.score;
  });
  return candidates;
}

// The distance between two aims in pixels of the full 1920 × 1080 picture.
function aimDistance(firstAim, secondAim) {
  const acrossPixels = ((firstAim.aimAcross - secondAim.aimAcross) / 100) * 1920;
  const downPixels = ((firstAim.aimDown - secondAim.aimDown) / 100) * 1080;
  return Math.sqrt(acrossPixels * acrossPixels + downPixels * downPixels);
}

// Up to AIMS_PER_PICTURE aims from the scored candidates (best first): the
// best one, then the best ones at least WIDE_SPACING from every aim chosen so
// far, then, if places are left, at least NARROW_SPACING. Only candidates
// whose ×16 view is at least MIN_CLOSEST_COVER weapon and not dull are used.
// When a picture has none of those, its dull ones that are MIN_CLOSEST_COVER
// weapon are used, and failing that a thin weapon makes do with
// THIN_CLOSEST_COVER. A small weapon may have room for fewer aims, and a
// picture with no candidate gets none.
export function chooseAims(candidates) {
  let usable = candidates.filter((candidate) => {
    return candidate.closestCover >= MIN_CLOSEST_COVER && !candidate.isDull;
  });
  if (usable.length === 0) {
    usable = candidates.filter((candidate) => {
      return candidate.closestCover >= MIN_CLOSEST_COVER;
    });
  }
  if (usable.length === 0) {
    usable = candidates;
  }
  const chosen = [];
  for (const spacing of [WIDE_SPACING, NARROW_SPACING]) {
    for (const candidate of usable) {
      if (chosen.length >= AIMS_PER_PICTURE) {
        break;
      }
      const isFarEnough = chosen.every((chosenAim) => {
        return aimDistance(chosenAim, candidate) >= spacing;
      });
      if (isFarEnough) {
        chosen.push(candidate);
      }
    }
  }
  return chosen;
}

// Everything about one screenshot's pixels: the weapon mask, the edge
// strengths, the scored candidates and the chosen aims.
export function analysePixels(pixels) {
  const mask = weaponMask(pixels);
  const brightness = brightnessOf(pixels);
  const edges = edgeStrengths(brightness);
  const candidates = scoreAims(mask, edges, brightness);
  const aims = chooseAims(candidates);
  let weaponShare = 0;
  for (const value of mask) {
    weaponShare += value;
  }
  weaponShare = weaponShare / mask.length;
  return { mask: mask, edges: edges, candidates: candidates, aims: aims, weaponShare: weaponShare };
}

// ---------------------------------------------------------------------------
// Writing the module
// ---------------------------------------------------------------------------

// The text of close-up-aims.js: a header comment, then one line per
// screenshot with its aims as a flat list [across, down, across, down, ...].
function aimsModuleText(aimsById) {
  const lines = [
    "// Where Close Up aims its zoom on each weapon's screenshot. Made by",
    "// scripts/close-up-aims.mjs: do not edit it by hand, run the script again",
    "// (node scripts/close-up-aims.mjs) after a sync brings in new weapons.",
    "//",
    "// The script found the weapon in every screenshot (the parts that stand out",
    "// from the smooth grey backdrop) and picked up to three aims whose ×16 view",
    "// is mostly weapon with some detail in it, and whose ×10 and ×6 views show",
    "// the weapon well too. Long weapons (sniper rifles, swords, glaives) sit on",
    "// a slant across the picture, so a fixed aim would show only the backdrop.",
    "// A few were picked by hand (HAND_PICKED_AIMS in the script).",
    "//",
    "// Keys are the screenshot's file id (the number in its path on bungie.net,",
    "// \"/common/destiny2_content/screenshots/1291270049.jpg\" is \"1291270049\").",
    "// Each value is a flat list of aims, two whole percentages each: across,",
    "// then down, [across1, down1, across2, down2, ...]. They are transform-origin",
    "// values, as close-up.js uses them, in percent of the picture as the 16:9",
    "// frame shows it (object-fit: cover). A screenshot that is not listed (a",
    "// weapon added since) is aimed the old way.",
    "",
    "export const CLOSE_UP_AIMS = Object.freeze({",
  ];
  const ids = Object.keys(aimsById).sort();
  for (const id of ids) {
    lines.push(`  "${id}": [${aimsById[id].join(",")}],`);
  }
  lines.push("});");
  lines.push("");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

// Resolves when ffmpeg runs, and throws a clear error when it does not, so a
// run without it stops before it looks at anything.
function checkFfmpeg() {
  return new Promise((resolveCheck, rejectCheck) => {
    const checker = spawn("ffmpeg", ["-version"], { stdio: "ignore" });
    checker.on("error", () => {
      rejectCheck(new Error("ffmpeg is not on the PATH. Install it first (see scripts/README.md)."));
    });
    checker.on("close", (exitCode) => {
      if (exitCode !== 0) {
        rejectCheck(new Error(`ffmpeg -version failed (exit code ${exitCode}).`));
        return;
      }
      resolveCheck();
    });
  });
}

// The aims already in the module at `outputPath`, keyed by file id, or an
// empty object when there is no module yet. A screenshot that cannot be
// downloaded or decoded this run keeps the aims it has here.
async function existingAims(outputPath) {
  if (!existsSync(outputPath)) {
    return {};
  }
  const aimsModule = await import(`${pathToFileURL(outputPath).href}?read=${Date.now()}`);
  if (typeof aimsModule.CLOSE_UP_AIMS !== "object" || aimsModule.CLOSE_UP_AIMS === null) {
    throw new Error(`${outputPath} has no CLOSE_UP_AIMS. Move it aside to start afresh.`);
  }
  return aimsModule.CLOSE_UP_AIMS;
}

// Reads the screenshot list, downloads what is missing, works out every
// screenshot's aims and writes the module (and the report, if asked).
// A screenshot that bungie.net says is gone loses its aims; one that could
// not be downloaded or decoded this time keeps the aims it had. When too
// many fail (MOST_FAILURES_ALLOWED), or the table gives no screenshots,
// nothing is written and the run ends with an error.
async function main() {
  const commandLineArguments = process.argv.slice(2);
  const scriptFolder = dirname(fileURLToPath(import.meta.url));
  const cacheFolder = resolve(flagValue(commandLineArguments, "--cache", join(tmpdir(), "close-up-screenshots")));
  const outputPath = resolve(flagValue(commandLineArguments, "--out", join(scriptFolder, "..", "main-site", "js", "games", "close-up-aims.js")));
  const reportPath = flagValue(commandLineArguments, "--report", null);

  let supabaseUrl = process.env.SUPABASE_URL;
  if (supabaseUrl === null || supabaseUrl === undefined) {
    supabaseUrl = "";
  }
  supabaseUrl = supabaseUrl.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first. See scripts/README.md.");
    process.exit(1);
  }
  await checkFfmpeg();
  const previousAims = await existingAims(outputPath);
  mkdirSync(cacheFolder, { recursive: true });

  const paths = [];
  for (const path of await screenshotPaths(supabaseUrl, serviceKey)) {
    if (screenshotId(path) === null) {
      console.log(`  Skipping ${path}: not a /<id>.jpg path, so the game could not look it up.`);
      continue;
    }
    paths.push(path);
  }
  if (paths.length === 0) {
    throw new Error("The weapons table gave no screenshots, so nothing was written. Is the service key right?");
  }
  console.log(`${paths.length} screenshots in the weapons table.`);

  let readyCount = 0;
  const failedIds = new Set();
  const goneIds = new Set();
  const filePaths = await mapWithConcurrency(paths, DOWNLOAD_CONCURRENCY, async (path) => {
    try {
      const filePath = await cachedScreenshot(path, cacheFolder);
      readyCount += 1;
      if (readyCount % 100 === 0) {
        console.log(`  ${readyCount} of ${paths.length} ready`);
      }
      if (filePath === null) {
        goneIds.add(screenshotId(path));
      }
      return filePath;
    } catch (error) {
      console.log(`  ${path}: ${error.message}`);
      failedIds.add(screenshotId(path));
      return null;
    }
  });

  const aimsById = {};
  const reportEntries = [];
  const undecodedFiles = [];
  const aimCounts = [0, 0, 0, 0];
  let handPickedCount = 0;
  await mapWithConcurrency(paths, DECODE_CONCURRENCY, async (path, pathIndex) => {
    const id = screenshotId(path);
    const filePath = filePaths[pathIndex];
    if (filePath === null) {
      reportEntries.push({ id: id, path: path, gone: goneIds.has(id), failed: failedIds.has(id), aims: [] });
      return;
    }
    let analysis;
    try {
      analysis = analysePixels(await decodeScreenshot(filePath));
    } catch (error) {
      console.log(`  ${path}: ${error.message}`);
      failedIds.add(id);
      undecodedFiles.push(filePath);
      reportEntries.push({ id: id, path: path, failed: true, aims: [] });
      return;
    }
    const flatAims = [];
    for (const aim of analysis.aims) {
      flatAims.push(aim.aimAcross, aim.aimDown);
    }
    let isHandPicked = false;
    if (Object.hasOwn(HAND_PICKED_AIMS, id)) {
      isHandPicked = true;
      handPickedCount += 1;
      flatAims.splice(0, flatAims.length, ...HAND_PICKED_AIMS[id]);
    }
    aimCounts[Math.min(AIMS_PER_PICTURE, flatAims.length / 2)] += 1;
    if (flatAims.length) {
      aimsById[id] = flatAims;
    }
    let bestCover = 0;
    if (analysis.candidates.length) {
      bestCover = analysis.candidates[0].closestCover;
    }
    reportEntries.push({ id: id, path: path, weaponShare: analysis.weaponShare, candidateCount: analysis.candidates.length, bestCover: bestCover, handPicked: isHandPicked, aims: analysis.aims });
  });

  // A screenshot that failed this time keeps the aims it had.
  let keptCount = 0;
  for (const id of failedIds) {
    if (Object.hasOwn(previousAims, id)) {
      aimsById[id] = Array.from(previousAims[id]);
      keptCount += 1;
    }
  }
  console.log(`Aims: ${aimCounts[3]} screenshots with 3, ${aimCounts[2]} with 2, ${aimCounts[1]} with 1, ${aimCounts[0]} with none (${handPickedCount} picked by hand).`);
  console.log(`${goneIds.size} gone from bungie.net (404 or 410); ${failedIds.size} could not be downloaded or decoded this time, ${keptCount} of them keeping their earlier aims.`);
  if (reportPath !== null) {
    reportEntries.sort((firstEntry, secondEntry) => {
      if (firstEntry.id < secondEntry.id) {
        return -1;
      }
      return 1;
    });
    writeFileSync(resolve(reportPath), JSON.stringify(reportEntries, null, 1));
    console.log(`Wrote the report to ${reportPath}.`);
  }
  if (failedIds.size > MOST_FAILURES_ALLOWED * paths.length) {
    throw new Error(`Too many screenshots failed (${failedIds.size} of ${paths.length}), so ${outputPath} was left as it was. Run again later.`);
  }
  writeFileSync(outputPath, aimsModuleText(aimsById));
  console.log(`Wrote ${outputPath}.`);
  // The few files ffmpeg could not read are dropped from the cache, so the
  // next run downloads them again. (When nearly all fail, ffmpeg itself is
  // more likely at fault, and the run stopped above with the cache intact.)
  for (const filePath of undecodedFiles) {
    unlinkSync(filePath);
  }
}

// Runs only when started as a script, so a test can import the functions.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
