// Addresses are plain paths, with no "#":
//
//   /                          home
//   /infobase                  the info base
//   /infobase/<table>/<slug>   one row of it, opened
//   /infobase/bungie/<kind>[/<game>-<kind>-<hash>]
//                              Bungie data, and one entry of it
//   /games                     the game gallery
//   /boards  /party  /account  the other views
//   /join?id=CODE              a party invite (see app.js)
//
// vercel.json rewrites each of these to the one page, and sw.js answers them
// with the cached page offline. Changing the address fires "dct:route" on
// window, as does the browser's back and forward, so app.js and the views
// only listen for that one event.

import { VIEWS } from "./tray.js";

const ROUTE_EVENT = "dct:route";

function decode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// The path split into decoded segments: "/infobase/classes/titan" gives
// ["infobase", "classes", "titan"].
export function routeParts() {
  return location.pathname.split("/").filter(Boolean).map(decode);
}

// The view a path belongs to. Anything unknown shows home.
export function viewFromPath() {
  const [first] = routeParts();
  return VIEWS.includes(first) && first !== "home" ? first : "home";
}

export function pathForView(name) {
  return name === "home" || !VIEWS.includes(name) ? "/" : `/${name}`;
}

// Moves to a path. replace swaps the current history entry instead of adding
// one. silent skips "dct:route", for a view that has already drawn the state
// the new address describes.
export function navigate(path, { replace = false, silent = false } = {}) {
  if (path === location.pathname + location.search) return;
  history[replace ? "replaceState" : "pushState"](null, "", path);
  if (!silent) window.dispatchEvent(new Event(ROUTE_EVENT));
}

export function onRoute(handler) {
  window.addEventListener(ROUTE_EVENT, handler);
}

// True when a link should be handled here rather than by a page load.
function isOwnLink(event, link) {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (link.target && link.target !== "_self") return false;
  if (link.hasAttribute("download")) return false;
  if ((link.getAttribute("href") ?? "").startsWith("#")) return false;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return false;
  const [first] = url.pathname.split("/").filter(Boolean);
  return first === undefined || VIEWS.includes(first);
}

export function initRouter() {
  // Older links used "#view" or "#infobase/<table>/<slug>": move them to the
  // matching path, keeping any query string.
  const old = location.hash.replace(/^#\/?/, "");
  if (old && VIEWS.includes(old.split("/")[0])) {
    const path = old.split("/")[0] === "home" ? "/" : `/${old}`;
    history.replaceState(null, "", path + location.search);
  }

  window.addEventListener("popstate", () => window.dispatchEvent(new Event(ROUTE_EVENT)));

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || !isOwnLink(event, link)) return;
    event.preventDefault();
    const url = new URL(link.href, location.href);
    navigate(url.pathname + url.search);
  });
}
