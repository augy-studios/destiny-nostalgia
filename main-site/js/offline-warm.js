// Asks the service worker to keep Destinillion's 3D scene files (Three.js and
// the planet maps this device uses) for offline play. Destinillion calls it when
// its loading is done, so no file is asked for twice at once; the other 3D games
// call it when a game starts. It does nothing without a service worker, and
// repeats cost nothing because the worker skips files it already holds.
// The worker fetches the files itself, so this works on the very first visit
// too, while the page is not yet controlled by the worker.

// Sends the 'warm-destinillion' message, with the files to keep (site paths;
// the worker takes only the ones on its own list), to the active worker.
export function warmDestinillionAssets(files) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  let fileList = [];
  if (Array.isArray(files)) {
    fileList = files;
  }
  navigator.serviceWorker.ready.then(
    (registration) => {
      if (registration.active !== null && registration.active !== undefined) {
        registration.active.postMessage({ type: "warm-destinillion", files: fileList });
      }
    },
    () => {
      // No worker: nothing to keep.
    },
  );
}
