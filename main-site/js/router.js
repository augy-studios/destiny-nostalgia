// Addresses are plain paths, with no "#":
//
//   /                          home
//   /infobase                  the info base
//   /infobase/<table>/<slug>   one row of it, opened
//   /infobase/bungie/<kind>[/<game>-<kind>-<hash>]
//                              Bungie data, and one entry of it
//   /games                     the game gallery
//   /boards  /party  /account  the other views
//   /patch-notes[#v<number>]   what changed, version by version
//   /join?id=CODE              a party invite (see app.js)
//   /s/<id>                    a shared score (see app.js)
//
// vercel.json rewrites each of these to the one page, and sw.js answers them
// with the cached page offline. Changing the address fires "dct:route" on
// window, as does the browser's back and forward, so app.js and the views
// only listen for that one event. This file is the whole router: reading the
// address, changing it, and catching clicks on links inside the site.

import { VIEWS } from "./tray.js";

// The name of the event fired on window whenever the address changes.
const ROUTE_EVENT = "dct:route";

// The name of the event fired on window after every address change, silent
// ones included. Things that only depend on the address (such as which
// footer credits show) listen for this one.
const PATH_EVENT = "dct:path";

// Decodes one piece of an address (turning "%20" back into a space). A piece
// that is not valid encoding is returned untouched.
function decodePathPart(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// The path split into decoded segments: "/infobase/classes/titan" gives
// ["infobase", "classes", "titan"].
export function routeParts() {
  return location.pathname.split("/").filter(Boolean).map(decodePathPart);
}

// The view a path belongs to. Anything unknown shows home.
export function viewFromPath() {
  const [firstPart] = routeParts();
  if (VIEWS.includes(firstPart) && firstPart !== "home") {
    return firstPart;
  }
  return "home";
}

// The address a view lives at: "/" for home (or any unknown name), otherwise
// "/" followed by the view's name.
export function pathForView(name) {
  if (name === "home" || !VIEWS.includes(name)) {
    return "/";
  }
  return `/${name}`;
}

// Moves to a path. replace swaps the current history entry instead of adding
// one. silent skips "dct:route", for a view that has already drawn the state
// the new address describes.
export function navigate(path, { replace = false, silent = false } = {}) {
  if (path === location.pathname + location.search || path === location.pathname + location.search + location.hash) {
    return;
  }
  if (replace) {
    history.replaceState(null, "", path);
  } else {
    history.pushState(null, "", path);
  }
  if (!silent) {
    window.dispatchEvent(new Event(ROUTE_EVENT));
  }
  window.dispatchEvent(new Event(PATH_EVENT));
}

// Calls handler every time the address changes (including back and forward).
export function onRoute(handler) {
  window.addEventListener(ROUTE_EVENT, handler);
}

// Calls handler after every address change, including silent ones and back
// and forward.
export function onPathChange(handler) {
  window.addEventListener(PATH_EVENT, handler);
}

// True when a link should be handled here rather than by a page load.
function isOwnLink(event, link) {
  if (event.defaultPrevented || event.button !== 0) {
    return false;
  }
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  if (link.target && link.target !== "_self") {
    return false;
  }
  if (link.hasAttribute("download")) {
    return false;
  }
  let hrefText = link.getAttribute("href");
  if (hrefText === null || hrefText === undefined) {
    hrefText = "";
  }
  if (hrefText.startsWith("#")) {
    return false;
  }
  const linkUrl = new URL(link.href, location.href);
  if (linkUrl.origin !== location.origin || linkUrl.pathname.startsWith("/api/")) {
    return false;
  }
  const [firstPart] = linkUrl.pathname.split("/").filter(Boolean);
  return firstPart === undefined || VIEWS.includes(firstPart);
}

// Starts the router: converts old "#view" addresses to paths, turns back and
// forward into route events, and handles clicks on links inside the site
// without a page load. Call once when the page boots.
export function initRouter() {
  // Older links used "#view" or "#infobase/<table>/<slug>": move them to the
  // matching path, keeping any query string.
  const oldHashPath = location.hash.replace(/^#\/?/, "");
  if (oldHashPath && VIEWS.includes(oldHashPath.split("/")[0])) {
    let newPath = `/${oldHashPath}`;
    if (oldHashPath.split("/")[0] === "home") {
      newPath = "/";
    }
    history.replaceState(null, "", newPath + location.search);
  }

  window.addEventListener("popstate", () => {
    window.dispatchEvent(new Event(ROUTE_EVENT));
    window.dispatchEvent(new Event(PATH_EVENT));
  });

  document.addEventListener("click", (event) => {
    let link = undefined;
    if (typeof event.target.closest === "function") {
      link = event.target.closest("a[href]");
    }
    if (!link || !isOwnLink(event, link)) {
      return;
    }
    event.preventDefault();
    const linkUrl = new URL(link.href, location.href);
    navigate(linkUrl.pathname + linkUrl.search + linkUrl.hash);
  });
}
