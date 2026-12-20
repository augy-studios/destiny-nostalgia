// Service worker for Destiny Corridors Trivia.
//
// BUMP VERSION ON EVERY CHANGE TO THIS SITE. Not only when this file
// changes: any edit under main-site/ is a new build, and the browser only
// sees an update when this file differs byte for byte.
//
// What happens to each request:
//
//   navigation              the shell this worker owns, network if absent;
//                           /join and /r paths (and ?r= / ?watch= on /) are
//                           the site page too
//   /api/                   not intercepted: rounds need the network
//   same origin assets      cache first
//   Google Fonts            cache first, in a cache that outlives versions
//   Supabase public images  cache first, in their own capped cache
//   other cross origin      not intercepted (analytics)
//   anything but GET        not intercepted
//
// Rules that are easy to break here:
//
// 1. skipWaiting and clients.claim happen only when a person presses Reload
//    on the update bar, which posts 'skip-waiting'. Neither appears in
//    install or activate.
//
// 2. Navigations are answered from this worker's own shell, not the network.
//    The shell's modules are cache first, so a network page would pair a new
//    index.html with the previous build's JavaScript. New versions arrive
//    through the update bar, all at once.
//
// 3. Precache entries are fetched one at a time with cache: 'reload'. addAll
//    fails the whole install on one bad path, and without 'reload' a bumped
//    worker can fill its new cache from the HTTP cache's old files.
//
// 4. Nothing under /api/ is ever cached. A cached round or leaderboard is a
//    wrong answer, not a stale one.

const VERSION = "destinycorridors-v42";

const SHELL = `destinycorridors-shell-${VERSION}`;

// Google Fonts, which only the 404 page still asks for (the site's own Inter
// is self-hosted and precached). Not versioned: a font file does not change.
const FONTS = "destinycorridors-fonts-v1";

// Question screenshots from Supabase storage. Not versioned, and capped so
// a long browsing session cannot grow it without limit.
const IMAGES = "destinycorridors-images";
const IMAGE_LIMIT = 200;

// Everything else is deleted on activate, including the template's old
// bare "destinycorridors-v1" cache (the shell cache is named differently).
const KEEP = new Set([SHELL, FONTS, IMAGES]);

// Addresses the browser asks for. "/index.html" is absent because cleanUrls
// redirects it to "/", and a redirected response cannot answer a
// navigation. 404.html is absent: offline, an unknown path gets the shell.
// The og:image is absent because only crawlers fetch it.
const PRECACHE = [
  "/",
  "/css/theme.css",
  "/css/style.css",
  "/css/engine.css",
  "/css/party.css",
  "/css/account.css",
  "/css/infobase.css",
  "/css/home.css",
  "/css/games.css",
  "/css/play.css",

  "/js/app.js",
  "/js/api.js",
  "/js/ui.js",
  "/js/icons.js",
  "/js/theme.js",
  "/js/settings.js",
  "/js/tray.js",
  "/js/router.js",
  "/js/search-suggest.js",
  "/js/update-bar.js",
  "/js/home.js",
  "/js/games.js",
  "/js/infobase.js",
  "/js/infobase-picker.js",
  "/js/weekly.js",
  "/js/leaderboard.js",
  "/js/party.js",
  "/js/account.js",
  "/js/qr.js",
  "/js/engine/seed.js",
  "/js/engine/session.js",
  "/js/engine/rules.js",
  "/js/engine/record.js",
  "/js/engine/replay.js",
  "/js/engine/replay-view.js",
  "/js/engine/share.js",
  "/js/engine/start-panel.js",
  "/js/engine/client.js",
  "/js/engine/p2p.js",
  "/js/games/index.js",
  "/js/games/weapons.js",
  "/js/games/flavour-core.js",
  "/js/games/flavour-text.js",
  "/js/games/flavour-text-armour.js",
  "/js/games/close-up.js",
  "/js/games/timeline.js",
  "/js/games/destinillion.js",
  "/js/games/destinillion-names.js",
  "/js/games/destinillion-prompts.js",
  "/js/play/host.js",
  "/js/play/flavour-text.js",
  "/js/play/flavour-text-armour.js",
  "/js/play/close-up.js",
  "/js/play/timeline.js",
  "/js/play/destinillion.js",
  "/js/play/name-combo.js",
  "/js/play/party-play.js",

  "/fonts/inter-latin.woff2",
  "/fonts/inter-latin-ext.woff2",

  "/manifest.json",
  "/favicon.ico",
  "/DCT-192.png",
  "/DCT-512.png",
  "/images/ghost.png",
  "/images/games/flavour-text.webp",
  "/images/games/flavour-text-armour.webp",
  "/images/games/close-up.webp",
  "/images/games/timeline.webp",
  "/images/games/destinillion.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(fillShell());
  // No skipWaiting. The new worker waits until somebody accepts the update.
});

// Downloads every file in PRECACHE into the new shell cache, one at a time,
// so the site opens offline. A file that fails is only reported, never fatal.
async function fillShell() {
  const cache = await caches.open(SHELL);
  const failed = [];

  await Promise.all(
    PRECACHE.map(async (path) => {
      try {
        const response = await fetch(new Request(path, { cache: "reload" }));
        if (!response.ok) {
          throw new Error(`${response.status}`);
        }
        if (response.redirected) {
          throw new Error("redirected");
        }
        await cache.put(path, response);
      } catch (cause) {
        let causeText = cause;
        if (cause !== null && cause !== undefined && cause.message !== null && cause.message !== undefined) {
          causeText = cause.message;
        }
        failed.push(`${path} (${causeText})`);
      }
    })
  );

  if (failed.length) {
    console.warn(
      `[destinycorridors] ${failed.length} of ${PRECACHE.length} precache entries failed. ` +
        `Offline is degraded, not off:\n  ${failed.join("\n  ")}`
    );
  }
}

// When a new worker takes over, delete every cache that is not one of the
// current ones, so old versions' files do not pile up.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const oldKeys = keys.filter((key) => {
        return !KEEP.has(key);
      });
      await Promise.all(
        oldKeys.map((key) => {
          return caches.delete(key);
        })
      );
    })()
  );
  // No clients.claim, for the same reason there is no skipWaiting above.
});

// Messages from the page: "version" asks which build this worker is, and
// "skip-waiting" accepts a waiting update. The message may be a plain string
// or an object with a `type`.
self.addEventListener("message", (event) => {
  const data = event.data;
  let type;
  if (typeof data === "string") {
    type = data;
  } else if (data !== null && data !== undefined) {
    type = data.type;
  }

  if (type === "version") {
    if (event.source !== null && event.source !== undefined) {
      event.source.postMessage({ type: "version", version: VERSION });
    }
    return;
  }

  // The only way either of these is ever called. js/update-bar.js posts it
  // when the reader presses Reload, and reloads on controllerchange.
  if (type === "skip-waiting") {
    event.waitUntil(
      self.skipWaiting().then(() => {
        return self.clients.claim();
      })
    );
  }
});

// Decides, for every request the page makes, whether this worker answers it
// (and from which cache) or leaves it to the network. See the table at the
// top of this file.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }
  if (request.headers.has("range")) {
    return;
  }

  const url = new URL(request.url);

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(font(request));
    return;
  }

  // Public question images: cache first, so a screenshot seen once works
  // offline. Only that one path on Supabase; the API and signed URLs are not.
  if (url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/storage/v1/object/public/")) {
    event.respondWith(image(request));
    return;
  }

  // Analytics goes straight to the network, and simply fails offline.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Games, scores, questions and accounts: network only, and the page says
  // so offline. Nothing under /api/ is ever cached.
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigation(request, url));
  } else {
    event.respondWith(staticAsset(request, url));
  }
});

// The addresses that are all the one site page (see navigation below).
const SITE_PATHS = /^\/(?:(?:games|infobase|boards|party|account|join)(?:\/.*)?|r(?:\/[A-Za-z0-9]+)?\/?)$/;

// Answers a page navigation from the cached shell, falling back to the
// network and finally to the shell again when offline.
async function navigation(request, url) {
  const shell = await caches.open(SHELL);

  // Every view path (/games, /infobase/..., /boards, /party, /account), a join link
  // and a short replay link open the one site page, which reads its own
  // address (a query string never changes which page is matched here).
  // PeerJS itself is left to the network (STUN-p2p-spec.md): it is cross
  // origin, so this worker never sees it.
  let page = url.pathname;
  if (SITE_PATHS.test(url.pathname)) {
    page = "/";
  }
  const ownPage = await shell.match(page);
  if (ownPage) {
    return ownPage;
  }

  try {
    return await fetch(request);
  } catch {
    // Offline and not a page this worker holds: the site is the only page.
    const shellPage = await shell.match("/");
    if (shellPage === null || shellPage === undefined) {
      return Response.error();
    }
    return shellPage;
  }
}

// Answers a same origin file (script, style, image) cache first. A file that
// was not precached is fetched once and kept if it is safe to store.
async function staticAsset(request, url) {
  const shell = await caches.open(SHELL);

  const cached = await shell.match(url.pathname);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await shell.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

// Answers a Google Fonts request cache first, in the cache that outlives
// versions.
async function font(request) {
  const cache = await caches.open(FONTS);

  const cached = await cache.match(request.url);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    // The stylesheet comes back opaque when the page asks for it without
    // CORS, and says `private`, which isCacheable would refuse. It is the
    // same public file for everyone on this browser, so it is kept anyway.
    if (response.ok || response.type === "opaque") {
      await cache.put(request.url, response.clone());
    }
    return response;
  } catch {
    return new Response("", { status: 503 });
  }
}

// Whether a same origin response may be stored. Every shell write after
// install goes through here.
function isCacheable(response) {
  if (!response || response.status !== 200) {
    return false;
  }
  if (response.type !== "basic" && response.type !== "default") {
    return false;
  }
  if (response.redirected) {
    return false;
  }

  let cacheControl = response.headers.get("Cache-Control");
  if (cacheControl === null || cacheControl === undefined) {
    cacheControl = "";
  }
  const control = cacheControl.toLowerCase();
  if (control.includes("no-store") || control.includes("private")) {
    return false;
  }

  return true;
}

// Question screenshots. The page loads them as plain <img>, so the response
// may be opaque; an opaque one is stored too, since its status is hidden but
// it is the same public file for everyone. Oldest entries go first.
async function image(request) {
  const cache = await caches.open(IMAGES);

  const cached = await cache.match(request.url);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") {
      await cache.put(request.url, response.clone());
      trimImages(cache);
    }
    return response;
  } catch {
    return Response.error();
  }
}

// Deletes the oldest cached images until the cache is back under its cap.
async function trimImages(cache) {
  try {
    const keys = await cache.keys();
    const extra = keys.length - IMAGE_LIMIT;
    for (let index = 0; index < extra; index += 1) {
      await cache.delete(keys[index]);
    }
  } catch {
    // A failed trim only means the cache is briefly over its cap.
  }
}
