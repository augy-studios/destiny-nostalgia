// Update prompt bar, per update-bar-spec.md.
//
// A new worker never activates on its own. It downloads, installs, and
// waits. The only thing that promotes it is a person pressing Reload.
// Nothing here reloads on a timer.

import { escapeHtml } from "./ui.js";

const SERVICE_WORKER_URL = "/sw.js";

const COPY = {
  label: "Update",
  ready: "There's a new version of Destiny Corridors Trivia ready.",
  reload: "Reload",
  later: "Not now",
};

// The service worker registration for this page.
let registration = null;
// A new worker that has installed and is waiting for the person to reload.
let waitingWorker = null;
// True once a reload has started, so it only happens once.
let isReloading = false;
// True when the person pressed "Not now" during this page view.
let isDismissed = false;
// Watches the bar and keeps its published height up to date.
let heightObserver = null;

// Publishes the bar's height so the edge tray starts below it (tray spec 6.3).
// Passing null (no bar) resets the height to zero. The custom property name
// --banner-h is read by the stylesheets, so it keeps its name.
function publishHeight(bar) {
  const root = document.documentElement;
  if (!bar) {
    if (heightObserver !== null && heightObserver !== undefined) {
      heightObserver.disconnect();
    }
    root.style.setProperty("--banner-h", "0px");
    return;
  }
  if (typeof ResizeObserver === "undefined") {
    root.style.setProperty("--banner-h", `${bar.offsetHeight}px`);
    return;
  }
  if (heightObserver === null || heightObserver === undefined) {
    heightObserver = new ResizeObserver(([entry]) => {
      root.style.setProperty("--banner-h", `${entry.target.offsetHeight}px`);
    });
  }
  heightObserver.disconnect();
  heightObserver.observe(bar);
}

// Shows the update bar when a new version is waiting (and the person has not
// dismissed it), or removes the bar otherwise. Safe to call repeatedly: it
// reuses the bar element if one is already on the page.
function render() {
  const existingBar = document.querySelector(".update-notice");

  if (!waitingWorker || isDismissed) {
    if (existingBar !== null) {
      existingBar.remove();
    }
    publishHeight(null);
    return;
  }

  let bar = existingBar;
  if (bar === null || bar === undefined) {
    bar = document.createElement("div");
  }
  bar.className = "update-notice";
  // role="status", not role="alert". Nothing is wrong.
  bar.setAttribute("role", "status");
  bar.setAttribute("aria-label", COPY.label);
  bar.innerHTML = `
    <div class="update-notice-inner">
      <p>${escapeHtml(COPY.ready)}</p>
      <button type="button" class="btn btn-primary" data-sw-update>
        ${escapeHtml(COPY.reload)}
      </button>
      <button type="button" class="btn btn-quiet" data-sw-later>
        ${escapeHtml(COPY.later)}
      </button>
    </div>
  `;

  bar.querySelector("[data-sw-update]").addEventListener("click", () => {
    // The only place anything asks for skipWaiting. The reload happens on
    // controllerchange, not here.
    if (waitingWorker !== null && waitingWorker !== undefined) {
      waitingWorker.postMessage("skip-waiting");
    }
  });

  bar.querySelector("[data-sw-later]").addEventListener("click", () => {
    // This page view only. Never stored: persisting it would mean somebody
    // who dismisses once never hears about an update again.
    isDismissed = true;
    render();
  });

  if (!existingBar) {
    document.body.prepend(bar);
  }
  publishHeight(bar);
}

// Watches the service worker registration for a new version, and shows the
// update bar once one has installed and is waiting.
function watchForUpdate() {
  if (!registration) {
    return;
  }

  // A worker already waiting when the page opened. The ordinary case on the
  // second page view after a deploy.
  if (registration.waiting && navigator.serviceWorker.controller) {
    waitingWorker = registration.waiting;
    render();
  }

  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    if (!installing) {
      return;
    }

    installing.addEventListener("statechange", () => {
      // `installed` with no controller is a first install, which has no
      // previous version on screen to protect and nothing to prompt about.
      if (installing.state === "installed" && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting;
        if (waitingWorker === null || waitingWorker === undefined) {
          waitingWorker = installing;
        }
        render();
      }
    });
  });
}

// Registers the service worker, starts watching it for updates, and reloads
// the page once a new worker takes over.
function registerWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  navigator.serviceWorker
    .register(SERVICE_WORKER_URL)
    .then((workerRegistration) => {
      registration = workerRegistration;
      watchForUpdate();
    })
    .catch((cause) => {
      // A refused registration is not a reason to break the page.
      console.warn("service worker registration failed:", cause);
    });

  // Reloading here rather than in the click handler is what brings the page
  // back on the new version. The flag stops a second event reload-looping.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (isReloading) {
      return;
    }
    isReloading = true;
    window.location.reload();
  });
}

// Starts the update prompt: registers the service worker once the page has
// loaded. Called once at startup.
export function initUpdateBar() {
  // On load, not immediately, so precaching does not compete with the
  // page's own first fetches.
  if (document.readyState === "complete") {
    registerWorker();
  } else {
    window.addEventListener("load", registerWorker, { once: true });
  }
}
