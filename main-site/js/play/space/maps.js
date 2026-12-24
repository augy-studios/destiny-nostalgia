// Loading the planet maps of Destinillion's worlds. One loader serves one 3D view for as
// long as it lives. A file is fetched once, opened, handed to the graphics card and
// closed again before the next one is opened, so there is never more than one large
// picture in the page's memory. The maps then stay on the graphics card until the view
// closes. A map that cannot be loaded never stops the game: its world gets null and
// draws a stand-in instead.

import { downloadBytes, otherWidths, OPEN_PICTURE_COPIES } from "./map-plan.js";

// How many files are fetched at the same time: on the loading screen, and quietly
// while somebody plays.
const FETCHES_AT_ONCE = 4;
const QUIET_FETCHES = 2;

// A download counts as stuck when nothing has come for this long. It gets one more try.
const STUCK_MILLISECONDS = 10000;
const FETCH_TRIES = 2;

// Three.js's number for a texture with one channel, which our build does not name.
const RED_FORMAT = 1028;

// Whether this browser opens pictures the way the loader needs: null until tried.
let canOpenBitmaps = null;

// How a picture is turned into a bitmap: upside down, as the graphics card counts rows
// from the bottom, with its numbers left exactly as they are in the file.
const BITMAP_SETTINGS = { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" };

// Opens a picture of two rows, white over black, with the settings above and at half its
// size, and looks whether the black row came out on top. Some browsers know
// createImageBitmap() but not all of its settings.
async function testBitmaps() {
  if (typeof createImageBitmap !== "function") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const canvasContext = canvas.getContext("2d", { willReadFrequently: true });
    canvasContext.fillStyle = "#000000";
    canvasContext.fillRect(0, 0, 16, 16);
    canvasContext.fillStyle = "#ffffff";
    canvasContext.fillRect(0, 0, 16, 8);
    const file = await new Promise((resolve) => {
      canvas.toBlob(resolve);
    });
    const bitmap = await createImageBitmap(file, Object.assign({ resizeWidth: 8, resizeHeight: 8 }, BITMAP_SETTINGS));
    if (bitmap.width !== 8 || bitmap.height !== 8) {
      return false;
    }
    canvasContext.drawImage(bitmap, 0, 0);
    bitmap.close();
    const top = canvasContext.getImageData(4, 1, 1, 1).data[0];
    const bottom = canvasContext.getImageData(4, 6, 1, 1).data[0];
    return top < 60 && bottom > 200;
  } catch (error) {
    return false;
  }
}

// Opens a picture the old way and draws it upside down on a canvas of the size
// wanted, for browsers that cannot do it with a bitmap.
async function drawOnCanvas(file, width, height) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => {
        reject(new Error("the picture does not open"));
      };
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const canvasContext = canvas.getContext("2d");
    canvasContext.translate(0, height);
    canvasContext.scale(1, -1);
    canvasContext.drawImage(image, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Opens a downloaded picture upside down at `width` x `height` pixels. Resolves with an
// ImageBitmap or a canvas; closePicture() lets go of either.
async function openPicture(file, width, height, isResized) {
  if (canOpenBitmaps === null) {
    canOpenBitmaps = await testBitmaps();
  }
  if (!canOpenBitmaps) {
    return drawOnCanvas(file, width, height);
  }
  const wishes = Object.assign({}, BITMAP_SETTINGS);
  if (isResized) {
    Object.assign(wishes, { resizeWidth: width, resizeHeight: height, resizeQuality: "medium" });
  }
  return createImageBitmap(file, wishes);
}

// Frees an opened picture at once, rather than when the browser gets round to it.
function closePicture(picture) {
  if (typeof picture.close === "function") {
    picture.close();
  } else {
    picture.width = 0;
    picture.height = 0;
  }
}

// Makes the loader of a view. `settings`:
//   renderer      the Three.js renderer the maps are handed to
//   textureBase   URL folder of the maps, ending in "/"
//   anisotropy    how sharp maps stay when seen at a slant
//   plan          the map plan (space/map-plan.js)
//   ledger        where the memory is counted (space/memory.js)
//   onOpen(fileName, picture)   called while a picture is open, upside down, for
//                 whoever wants a small copy of it. Must be done when it returns
//   onBytes()     called when more of the files has arrived (see progress())
//   untilResting()   resolves when opening a picture costs nobody a frame; rejects when
//                 the view is over
export function createMapLoader(THREE, settings) {
  const textures = new Map();
  const downloads = new Map();
  const tables = new Map();
  const stopper = new AbortController();
  let isQuiet = false;
  let hasMissingMaps = false;
  // Files waiting for their download, in the order they are wanted.
  let waitingFiles = [];
  let runningFetches = 0;
  // The end of the queue of pictures: each waits until the one before is closed.
  let lastPicture = Promise.resolve();

  /* Downloads. */

  // Fetches a file once. Rejects when it is not there, or when nothing has arrived
  // for STUCK_MILLISECONDS. `download.received` counts the bytes.
  async function fetchFile(url, download) {
    const attempt = new AbortController();
    let stuckTimer = 0;

    // Stops this attempt; the loader's own stop does the same.
    function giveUp() {
      attempt.abort();
    }

    // Starts the clock again whenever something has arrived.
    function watch() {
      clearTimeout(stuckTimer);
      stuckTimer = setTimeout(giveUp, STUCK_MILLISECONDS);
    }

    stopper.signal.addEventListener("abort", giveUp);
    download.received = 0;
    watch();
    try {
      const response = await fetch(url, { signal: attempt.signal });
      if (!response.ok) {
        throw new Error("the file is not there: " + response.status);
      }
      if (response.body === null || response.body === undefined) {
        return await response.blob();
      }
      const reader = response.body.getReader();
      const pieces = [];
      let piece = await reader.read();
      while (!piece.done) {
        watch();
        pieces.push(piece.value);
        download.received = download.received + piece.value.length;
        settings.onBytes();
        piece = await reader.read();
      }
      return new Blob(pieces, { type: "image/webp" });
    } finally {
      clearTimeout(stuckTimer);
      stopper.signal.removeEventListener("abort", giveUp);
    }
  }

  // Fetches a file, with one more try after a failure. Resolves with the file or null.
  async function fetchWithRetry(fileName, download) {
    for (let tryNumber = 1; tryNumber <= FETCH_TRIES; tryNumber += 1) {
      if (stopper.signal.aborted) {
        return null;
      }
      try {
        return await fetchFile(settings.textureBase + fileName, download);
      } catch (error) {
        download.received = 0;
      }
    }
    return null;
  }

  // Starts as many of the waiting downloads as may run at once.
  function startDownloads() {
    let limit = FETCHES_AT_ONCE;
    if (isQuiet) {
      limit = QUIET_FETCHES;
    }
    while (runningFetches < limit && waitingFiles.length > 0) {
      const fileName = waitingFiles.shift();
      const download = downloads.get(fileName);
      runningFetches = runningFetches + 1;
      fetchWithRetry(fileName, download).then((file) => {
        runningFetches = runningFetches - 1;
        download.isDone = true;
        settings.onBytes();
        download.finish(file);
        startDownloads();
      });
    }
  }

  // The download of a file, which begins as soon as there is room. With `isNext` it
  // goes before all others that have not begun. `isExtra` marks one that only
  // stands in for another, so that the progress is not counted over again.
  function downloadOf(fileName, isNext, isExtra) {
    let download = downloads.get(fileName);
    if (download === undefined) {
      download = { file: null, finish: null, received: 0, isDone: false, isExtra };
      download.file = new Promise((resolve) => {
        download.finish = resolve;
      });
      downloads.set(fileName, download);
      if (isNext) {
        waitingFiles.unshift(fileName);
      } else {
        waitingFiles.push(fileName);
      }
    } else if (isNext && waitingFiles.indexOf(fileName) > 0) {
      waitingFiles = waitingFiles.filter((waiting) => {
        return waiting !== fileName;
      });
      waitingFiles.unshift(fileName);
    }
    startDownloads();
    return download.file;
  }

  // Resolves with { file, fileName }: the file itself, or another width of the same map
  // when it cannot be had, or null.
  async function findFile(fileName) {
    const file = await downloadOf(fileName, true, false);
    if (file !== null) {
      return { file, fileName };
    }
    for (const other of otherWidths(fileName)) {
      if (stopper.signal.aborted) {
        return null;
      }
      const otherFile = await downloadOf(other, true, true);
      downloads.delete(other);
      if (otherFile !== null) {
        return { file: otherFile, fileName: other };
      }
    }
    return null;
  }

  /* Pictures. */

  // Runs `work` when every picture before it is closed.
  function queuePicture(work) {
    const result = lastPicture.then(work);
    lastPicture = result.then(
      () => {},
      () => {}
    );
    return result;
  }

  // The size a picture is opened at. One from another width than planned keeps to the
  // planned size at most, and with too little room left it is halved until it fits.
  function openSizeFor(entry, foundName) {
    const foundWidth = Number(/_(\d+)\.webp$/.exec(foundName)[1]);
    let share = Math.min(1, foundWidth / entry.shownWidth);
    let width = entry.shownWidth * share;
    while (width > 256 && !settings.ledger.hasRoomFor(entry.textureBytes * share * share)) {
      share = share / 2;
      width = width / 2;
    }
    let height = entry.shownHeight * share;
    if (entry.shownHeight < 16) {
      height = entry.shownHeight;
    }
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)), foundWidth };
  }

  // Opens a file, makes the texture, hands it to the graphics card and closes the
  // picture. Resolves with the texture or null.
  async function makeTexture(fileName, wishes) {
    const found = await findFile(fileName);
    if (found === null || stopper.signal.aborted) {
      return null;
    }
    const entry = settings.plan.entryOf(fileName);
    return queuePicture(async () => {
      await settings.untilResting();
      const size = openSizeFor(entry, found.fileName);
      const openName = "open " + fileName;
      settings.ledger.set("loading", openName, entry.openBytes * OPEN_PICTURE_COPIES);
      let picture = null;
      try {
        picture = await openPicture(found.file, size.width, size.height, size.width !== size.foundWidth);
        if (stopper.signal.aborted) {
          return null;
        }
        settings.onOpen(fileName, picture);
        if (wishes.whileOpen !== undefined) {
          wishes.whileOpen(picture);
        }
        const texture = new THREE.CanvasTexture(picture);
        texture.flipY = false;
        texture.wrapS = THREE.RepeatWrapping;
        texture.anisotropy = settings.anisotropy;
        if (wishes.isStrip === true) {
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.anisotropy = 1;
        }
        if (wishes.isColour) {
          texture.colorSpace = THREE.SRGBColorSpace;
        }
        if (entry.isGrey) {
          texture.format = RED_FORMAT;
        }
        settings.renderer.initTexture(texture);
        const share = (size.width * size.height) / (entry.shownWidth * entry.shownHeight);
        settings.ledger.set("textures", fileName, Math.round(entry.textureBytes * share));
        return texture;
      } finally {
        if (picture !== null) {
          closePicture(picture);
        }
        settings.ledger.remove("loading", openName);
      }
    });
  }

  // The texture of a file, loaded once and shared by every world that asks for it.
  // `wishes`: isColour, isStrip and whileOpen as in loadMap() below.
  function load(fileName, wishes) {
    let loading = textures.get(fileName);
    if (loading === undefined) {
      loading = makeTexture(fileName, wishes)
        .catch((error) => {
          if (!stopper.signal.aborted) {
            console.warn("[maps] a map could not be used: " + fileName, error);
          }
          return null;
        })
        .then((texture) => {
          if (texture === null && !stopper.signal.aborted) {
            hasMissingMaps = true;
            console.warn("[maps] map did not load: " + fileName);
          }
          // The compressed file is not needed any more.
          const download = downloads.get(fileName);
          if (download !== undefined) {
            download.file = Promise.resolve(null);
          }
          return texture;
        });
      textures.set(fileName, loading);
    }
    return loading;
  }

  return {
    load,
    // Whether a map a world asked for could not be had, so that it looks plain.
    hasMissingMaps() {
      return hasMissingMaps;
    },
    // Starts fetching files ahead of their turn, in the order given.
    fetchAhead(fileNames) {
      for (const fileName of fileNames) {
        downloadOf(fileName, false, false);
      }
    },
    // Quiet loading leaves more of the connection to the game.
    setQuiet(flag) {
      isQuiet = flag;
      startDownloads();
    },
    // How much of `fileNames` has arrived, 0 to 1 by size. A file that cannot be had
    // counts as arrived: nothing more will come of it.
    progress(fileNames) {
      let total = 0;
      let arrived = 0;
      for (const fileName of fileNames) {
        const size = downloadBytes(fileName);
        const download = downloads.get(fileName);
        total = total + size;
        if (download !== undefined && download.isDone) {
          arrived = arrived + size;
        } else if (download !== undefined) {
          arrived = arrived + Math.min(size, download.received);
        }
      }
      if (total === 0) {
        return 1;
      }
      return arrived / total;
    },
    // Opens a file `width` x `height` pixels small, only for `read(picture)`, which gets
    // it upside down. Nothing goes to the graphics card. Resolves when it is closed.
    async readSmall(fileName, width, height, read) {
      const found = await findFile(fileName);
      if (found === null || stopper.signal.aborted) {
        return;
      }
      await queuePicture(async () => {
        const picture = await openPicture(found.file, width, height, true);
        try {
          read(picture);
        } finally {
          closePicture(picture);
        }
      });
    },
    // Numbers read from a picture while it was open (the shapes of rocks), kept for the
    // other worlds that need them. undefined when there are none.
    tableOf(fileName) {
      return tables.get(fileName);
    },
    keepTable(fileName, table) {
      tables.set(fileName, table);
      if (table !== null) {
        settings.ledger.set("loading", "table " + fileName, table.values.byteLength);
      }
    },
    // Drops the tables of every file that is not in `neededFiles` (a Set).
    dropTables(neededFiles) {
      for (const fileName of Array.from(tables.keys())) {
        if (!neededFiles.has(fileName)) {
          tables.delete(fileName);
          settings.ledger.remove("loading", "table " + fileName);
        }
      }
    },
    // Ends every download and frees every map. What is still loading resolves with null.
    dispose() {
      if (stopper.signal.aborted) {
        return;
      }
      stopper.abort();
      for (const fileName of waitingFiles) {
        downloads.get(fileName).finish(null);
      }
      waitingFiles = [];
      for (const loading of textures.values()) {
        loading.then((texture) => {
          if (texture !== null) {
            texture.dispose();
          }
        });
      }
      textures.clear();
      tables.clear();
      downloads.clear();
    },
  };
}

// Loads one file from the maps' folder for a world. Resolves with the texture, or with
// null when it cannot be had or `fileName` is null (a map the plan leaves out).
// `isColour` is true for a picture in ordinary (sRGB) colours, which the shader then
// reads as linear light, and false for numbers: relief, masks, cloud cover, night
// lights. Everything about a texture has to be said here, because it is on the
// graphics card before this resolves. `wishes` (optional):
//   isStrip             for the strips of Saturn's rings: ends that do not wrap round,
//                       and no sharpening for slanted views, which would make them glitter
//   whileOpen(picture)  reads the picture itself, which is closed afterwards. It is upside
//                       down. Only the first world that asks for a file gets this call
export function loadMap(context, fileName, isColour, wishes) {
  if (fileName === null) {
    return Promise.resolve(null);
  }
  return context.options.mapLoader.load(fileName, Object.assign({ isColour }, wishes));
}

// The two shader inputs of a map called `name`: the texture under its name,
// and 1 or 0 under "has" + Name for whether it loaded. For example
// mapInputs("colourMap", texture) gives { colourMap, hasColourMap }.
export function mapInputs(name, texture) {
  let hasMap = 0;
  if (texture !== null) {
    hasMap = 1;
  }
  const inputs = {};
  inputs[name] = { value: texture };
  inputs["has" + name.charAt(0).toUpperCase() + name.slice(1)] = { value: hasMap };
  return inputs;
}
