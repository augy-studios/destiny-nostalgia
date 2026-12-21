// Shows pictures without ever putting a picture address on the page.
//
// Every picture is fetched from our own /api/image route as bytes, turned
// into a blob: URL, and only that URL is set on the <img>. The page never
// asks Bungie, a wiki or the storage provider for anything.
//
// A picture "source" is either
//   - a token string starting with "~" (Bungie / wiki pictures, made by the
//     server),
//   - a path to one of the site's own picture files, such as "/DCT-192-v2.png"
//     (fetched as is, with no sign-in header), or
//   - { questionId, version } for an image uploaded with a question. That one
//     is fetched with the Authorization header, never a query string token.
//
// Nothing here touches the document when the file is imported (the server
// imports game modules that import this file).

import { getToken } from "./api.js";

// The browser cache that holds uploaded pictures. The same name is used by
// the service worker (sw.js), and sign out empties it.
export const PRIVATE_IMAGE_CACHE = "destinycorridors-uploads";

// How many fetched pictures are kept in memory so a redraw does not fetch twice.
const MAX_CACHED_BLOBS = 80;
// How many lazy pictures may be loading at the same moment.
const MAX_LOADING_AT_ONCE = 6;
// A token as the server makes it (see api/_lib/picture-token.js).
const TOKEN_PATTERN = /^~[A-Za-z0-9_-]{40,400}$/;
// A path to one of the site's own picture files: it starts with one slash,
// is not under /api/, and ends in a picture extension. ".." and "//" are
// refused by sitePathOf below.
const SITE_FILE_PATTERN = /^\/(?!api\/)[A-Za-z0-9_\-./]{1,200}\.(png|webp|jpe?g|gif|avif|svg)$/i;
// A question id (a uuid).
const QUESTION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The picture version of an uploaded image.
const VERSION_PATTERN = /^[A-Za-z0-9]{1,40}$/;

// Fetched pictures by address: address -> Promise<Blob>, oldest first.
const blobPromises = new Map();
// The object URL currently set on each image element: { address, entry }.
const objectUrlByElement = new WeakMap();
// One object URL per address while any element shows it, so drawing the same
// picture again can set src at once: address -> { url, count }.
const sharedUrls = new Map();
// Which load is the newest for each element, so an older fetch that finishes
// late cannot set a picture.
const loadNumbers = new WeakMap();
let lastLoadNumber = 0;
// Every image element we gave an object URL to, so removed ones can be found.
const trackedElements = new Set();
// Uploaded pictures are keyed by address and need the signed-in token.
const privateAddresses = new Set();

let removalObserver = null;
let safetyNetObserver = null;
// Images the safety net could not load as a blob: the original address that
// was put back on them, so the net does not try the same address again.
const givenUpAddresses = new WeakMap();
let visibilityObserver = null;
let waitingElements = new Map();
let loadingCount = 0;
let queuedLoads = [];

// Returns the path when the text is a path to one of the site's own picture
// files, otherwise null. Paths with ".." or "//" are refused.
function sitePathOf(text) {
  if (typeof text !== "string") {
    return null;
  }
  if (text.includes("..") || text.includes("//") || text.includes("/.")) {
    return null;
  }
  if (!SITE_FILE_PATTERN.test(text)) {
    return null;
  }
  return text;
}

// Returns the address to fetch for a picture source, or null when the source
// is not a token, a site picture path or a question image.
export function imageAddress(source) {
  if (typeof source === "string") {
    if (TOKEN_PATTERN.test(source)) {
      return `/api/image?token=${encodeURIComponent(source)}`;
    }
    return sitePathOf(source);
  }
  if (source === null || source === undefined || typeof source !== "object") {
    return null;
  }
  if (typeof source.questionId !== "string" || !QUESTION_ID_PATTERN.test(source.questionId)) {
    return null;
  }
  let address = `/api/image?id=${encodeURIComponent(source.questionId)}`;
  if (typeof source.version === "string" && VERSION_PATTERN.test(source.version)) {
    address = `${address}&v=${encodeURIComponent(source.version)}`;
  }
  return address;
}

// True when the source is an uploaded question image (needs the sign-in header).
function isUploadSource(source) {
  return typeof source === "object" && source !== null;
}

// Fetches the picture bytes for a source. Adds the Authorization header when
// signed in and the source is an upload. Throws when the picture is not ok.
export async function fetchPictureBlob(source) {
  const address = imageAddress(source);
  if (address === null) {
    throw new Error("That picture can't be shown.");
  }
  const headers = {};
  if (isUploadSource(source)) {
    privateAddresses.add(address);
    const sessionToken = getToken();
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
  }
  const response = await fetch(address, { headers });
  if (response.status === 401 && isUploadSource(source)) {
    forgetPrivatePictures();
  }
  if (!response.ok) {
    throw new Error("That picture didn't load.");
  }
  return response.blob();
}

// The same as fetchPictureBlob, but a picture already fetched in this page
// (or being fetched right now) is reused. A failed fetch is not kept.
function cachedPictureBlob(source) {
  const address = imageAddress(source);
  if (address === null) {
    return Promise.reject(new Error("That picture can't be shown."));
  }
  const existing = blobPromises.get(address);
  if (existing) {
    blobPromises.delete(address);
    blobPromises.set(address, existing);
    return existing;
  }
  const fresh = fetchPictureBlob(source);
  blobPromises.set(address, fresh);
  fresh.catch(() => {
    if (blobPromises.get(address) === fresh) {
      blobPromises.delete(address);
    }
  });
  while (blobPromises.size > MAX_CACHED_BLOBS) {
    const oldestAddress = blobPromises.keys().next().value;
    blobPromises.delete(oldestAddress);
  }
  return fresh;
}

// Starts watching the page so object URLs of removed images are revoked.
// An image that was only moved (removed and added again) is still connected
// when the observer runs, so it keeps its URL.
function startRemovalObserver() {
  if (removalObserver !== null) {
    return;
  }
  if (typeof MutationObserver === "undefined") {
    return;
  }
  removalObserver = new MutationObserver(() => {
    for (const element of Array.from(trackedElements)) {
      if (!element.isConnected) {
        revokeElementUrl(element);
      }
    }
    // Lazy pictures that were redrawn away before they came near the screen.
    for (const element of Array.from(waitingElements.keys())) {
      if (!element.isConnected) {
        forgetWaiting(element);
      }
    }
  });
  removalObserver.observe(document.documentElement, { childList: true, subtree: true });
}

// Stops waiting for an element to come near the screen.
function forgetWaiting(element) {
  waitingElements.delete(element);
  if (visibilityObserver !== null) {
    visibilityObserver.unobserve(element);
  }
}

// Lets go of the object URL held for an image element, if any (the URL itself
// is revoked when no element uses it any more), and cancels any load that is
// still running for the element.
function revokeElementUrl(element) {
  const held = objectUrlByElement.get(element);
  if (held) {
    held.entry.count = held.entry.count - 1;
    if (held.entry.count <= 0) {
      URL.revokeObjectURL(held.entry.url);
      if (sharedUrls.get(held.address) === held.entry) {
        sharedUrls.delete(held.address);
      }
    }
  }
  objectUrlByElement.delete(element);
  trackedElements.delete(element);
  loadNumbers.delete(element);
  delete element.dataset.pictureState;
  delete element.dataset.pictureToken;
}

// Gives an element the shared object URL for an address, making it from the
// blob when nobody shows the picture yet.
function holdUrl(element, address, blob) {
  let entry = sharedUrls.get(address);
  if (entry === undefined) {
    entry = { url: URL.createObjectURL(blob), count: 0 };
    sharedUrls.set(address, entry);
  }
  entry.count = entry.count + 1;
  objectUrlByElement.set(element, { address, entry });
  trackedElements.add(element);
  element.src = entry.url;
}

// Tells the page how loading went: sets the state and sends a bubbling
// "picture-load" or "picture-error" event from the element.
function announce(element, isLoaded, source) {
  if (isLoaded) {
    element.dataset.pictureState = "ready";
    element.dispatchEvent(new CustomEvent("picture-load", { bubbles: true, detail: { source } }));
    return;
  }
  element.dataset.pictureState = "failed";
  element.dispatchEvent(new CustomEvent("picture-error", { bubbles: true, detail: { source } }));
}

// Waits for an image element to decode the blob URL it was just given.
function decoded(element) {
  return new Promise((resolve) => {
    if (element.complete && element.naturalWidth > 0) {
      resolve(true);
      return;
    }
    element.addEventListener("load", () => {
      resolve(true);
    }, { once: true });
    element.addEventListener("error", () => {
      resolve(false);
    }, { once: true });
  });
}

// Loads a picture into an <img>: fetches the bytes, makes an object URL and
// sets it. Resolves true when the picture is showing, false otherwise (and
// then a "picture-error" event has been sent). The element only ever gets a
// blob: address.
export async function loadBlobImage(element, source, { lazy = false } = {}) {
  if (lazy) {
    return loadWhenVisible(element, source);
  }
  startRemovalObserver();
  revokeElementUrl(element);
  element.removeAttribute("src");
  const address = imageAddress(source);
  lastLoadNumber = lastLoadNumber + 1;
  const loadNumber = lastLoadNumber;
  loadNumbers.set(element, loadNumber);
  element.dataset.pictureState = "loading";
  element.dataset.pictureToken = pictureKey(source);
  // A picture somebody is already showing needs no fetch: set it at once, so
  // a redraw does not blank it for a moment.
  const shared = sharedUrls.get(address);
  if (address !== null && shared !== undefined && element.isConnected) {
    objectUrlByElement.set(element, { address, entry: shared });
    shared.count = shared.count + 1;
    trackedElements.add(element);
    element.src = shared.url;
    return finishLoad(element, source, loadNumber);
  }
  let blob = null;
  try {
    blob = await cachedPictureBlob(source);
  } catch {
    if (loadNumbers.get(element) === loadNumber) {
      announce(element, false, source);
    }
    return false;
  }
  // The element was given another picture, released or left the page while
  // we waited.
  if (loadNumbers.get(element) !== loadNumber || !element.isConnected) {
    return false;
  }
  holdUrl(element, address, blob);
  return finishLoad(element, source, loadNumber);
}

// Waits for the element to decode its picture and tells the page how it went.
async function finishLoad(element, source, loadNumber) {
  const isDecoded = await decoded(element);
  if (loadNumbers.get(element) !== loadNumber) {
    return false;
  }
  announce(element, isDecoded, source);
  return isDecoded;
}

// A short text that names a source, used to notice an element was given a
// different picture while a fetch was running.
function pictureKey(source) {
  const address = imageAddress(source);
  if (address === null) {
    return "none";
  }
  return address;
}

// Queues a load until the element is near the screen and fewer than
// MAX_LOADING_AT_ONCE pictures are loading.
function loadWhenVisible(element, source) {
  element.dataset.pictureState = "loading";
  startRemovalObserver();
  return new Promise((resolve) => {
    const start = () => {
      if (!element.isConnected) {
        resolve(false);
        return;
      }
      loadingCount = loadingCount + 1;
      loadBlobImage(element, source).then((isLoaded) => {
        loadingCount = loadingCount - 1;
        runQueue();
        resolve(isLoaded);
      });
    };
    const begin = () => {
      queuedLoads.push(start);
      runQueue();
    };
    if (typeof IntersectionObserver === "undefined") {
      begin();
      return;
    }
    if (visibilityObserver === null) {
      visibilityObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibilityObserver.unobserve(entry.target);
            const callback = waitingElements.get(entry.target);
            waitingElements.delete(entry.target);
            if (callback) {
              callback();
            }
          }
        }
      }, { rootMargin: "200px" });
    }
    waitingElements.set(element, begin);
    visibilityObserver.observe(element);
  });
}

// Starts queued loads while there is room.
function runQueue() {
  while (loadingCount < MAX_LOADING_AT_ONCE && queuedLoads.length > 0) {
    const next = queuedLoads.shift();
    next();
  }
}

// Reads the picture source an <img> asks for from its data attributes:
// data-picture holds a token or a site picture path, data-question-image holds a question id (with
// data-image-version). Returns null when it has neither.
function sourceOfElement(element) {
  if (element.dataset.picture) {
    return element.dataset.picture;
  }
  if (element.dataset.questionImage) {
    return { questionId: element.dataset.questionImage, version: element.dataset.imageVersion };
  }
  return null;
}

// Loads every picture under container that asked for one with data-picture
// or data-question-image and has not started loading yet. With lazy: true
// the pictures load as they come near the screen.
export function showPictures(container, { lazy = false } = {}) {
  if (container === null || container === undefined) {
    return;
  }
  const elements = container.querySelectorAll("img[data-picture], img[data-question-image]");
  for (const element of elements) {
    if (element.dataset.pictureState) {
      continue;
    }
    const source = sourceOfElement(element);
    if (source === null) {
      continue;
    }
    loadBlobImage(element, source, { lazy });
  }
}

// Fetches a picture ahead of time so showing it later is instant. Only warms
// the in-memory cache; failures are ignored.
export function preloadPicture(source) {
  const address = imageAddress(source);
  if (address === null) {
    return;
  }
  cachedPictureBlob(source).catch(() => {});
}

// Revokes the object URLs of every picture under container. Call before the
// container is redrawn.
export function releasePictures(container) {
  if (container === null || container === undefined) {
    return;
  }
  const elements = container.querySelectorAll("img");
  for (const element of elements) {
    revokeElementUrl(element);
    forgetWaiting(element);
  }
}

// Forgets uploaded pictures (memory and the browser cache). Called on sign
// out so the next person on this browser cannot see someone's pending images.
export function forgetPrivatePictures() {
  for (const address of privateAddresses) {
    blobPromises.delete(address);
  }
  for (const element of Array.from(trackedElements)) {
    if (element.dataset.questionImage) {
      revokeElementUrl(element);
    }
  }
  for (const address of privateAddresses) {
    const entry = sharedUrls.get(address);
    if (entry !== undefined) {
      URL.revokeObjectURL(entry.url);
      sharedUrls.delete(address);
    }
  }
  privateAddresses.clear();
  if (typeof caches !== "undefined") {
    caches.delete(PRIVATE_IMAGE_CACHE).catch(() => {});
  }
}

// Saves a blob to the person's device under the file name they see.
export function saveBlob(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 10000);
}

// Opens the picture an <img> is showing in a new tab. Must be called straight
// from a click so the browser allows the new tab. The tab shows a blob: address.
export function openPicture(element) {
  const held = objectUrlByElement.get(element);
  if (!held) {
    return;
  }
  window.open(held.entry.url, "_blank", "noopener");
}

// Reads the address on an <img>'s src attribute and returns the site picture
// path it names, or null. Only a same-origin, non-blob address with no query
// or hash that matches the site picture pattern counts; blob:, data: and
// cross-origin addresses are never returned.
function siteSourceOfAttribute(rawSource) {
  if (typeof rawSource !== "string" || rawSource === "") {
    return null;
  }
  if (rawSource.startsWith("blob:") || rawSource.startsWith("data:")) {
    return null;
  }
  let parsed = null;
  try {
    parsed = new URL(rawSource, window.location.href);
  } catch {
    return null;
  }
  if (parsed.origin !== window.location.origin) {
    return null;
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    return null;
  }
  return sitePathOf(parsed.pathname);
}

// Swaps one <img> that points at a site picture file over to a blob: URL.
// Pictures that asked for one with data-picture or data-question-image are
// left to showPictures. The original address is taken off first so the
// browser stops fetching it. If the blob cannot be made, the original
// address is put back (and remembered, so there is no loop) so the picture
// still shows. alt, sizes, classes and loading="lazy" are kept; a lazy
// picture is loaded when it comes near the screen.
function swapSiteImage(element) {
  if (element.tagName !== "IMG") {
    return;
  }
  if (element.dataset.picture || element.dataset.questionImage) {
    return;
  }
  const rawSource = element.getAttribute("src");
  const sitePath = siteSourceOfAttribute(rawSource);
  if (sitePath === null) {
    return;
  }
  if (givenUpAddresses.get(element) === rawSource) {
    return;
  }
  const isLazy = element.getAttribute("loading") === "lazy";
  element.removeAttribute("src");
  loadBlobImage(element, sitePath, { lazy: isLazy }).then((isShown) => {
    if (isShown) {
      return;
    }
    if (element.dataset.pictureState === "failed" && !element.hasAttribute("src")) {
      givenUpAddresses.set(element, rawSource);
      element.setAttribute("src", rawSource);
    }
  });
}

// Looks at a node the page added (and everything inside it) for images to swap.
function swapSiteImagesIn(node) {
  if (node.nodeType !== 1) {
    return;
  }
  if (node.tagName === "IMG") {
    swapSiteImage(node);
    return;
  }
  for (const element of node.querySelectorAll("img")) {
    swapSiteImage(element);
  }
}

// Starts the page-wide safety net once: any <img> that gets (or is added with)
// a site picture address, whoever wrote it, is swapped to a blob: URL through
// the same loader. Safe to call again.
export function startPictureSafetyNet() {
  if (safetyNetObserver !== null) {
    return;
  }
  if (typeof MutationObserver === "undefined" || !document.body) {
    return;
  }
  safetyNetObserver = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        swapSiteImage(record.target);
        continue;
      }
      for (const node of record.addedNodes) {
        swapSiteImagesIn(node);
      }
    }
  });
  safetyNetObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src"]
  });
  swapSiteImagesIn(document.body);
}
