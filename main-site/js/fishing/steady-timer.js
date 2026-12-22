// A repeating timer that keeps its pace while the tab is in the background.
// Browsers slow a hidden page's own timers down, to once a minute after a
// while, which is too slow to keep a connection open. A worker's timers are
// left alone, so the ticks come from a tiny one.

// Calls callback every `milliseconds`. Returns a function that stops it.
export function repeatSteadily(callback, milliseconds) {
  let worker = null;
  let address = "";
  try {
    address = URL.createObjectURL(new Blob([`setInterval(function tick() { postMessage(0); }, ${Number(milliseconds)});`], { type: "text/javascript" }));
    worker = new Worker(address);
  } catch (error) {
    // No workers here: the ordinary timer has to do.
    const timer = setInterval(callback, milliseconds);
    return function stopTimer() {
      clearInterval(timer);
    };
  }
  let fallbackTimer = null;
  worker.onmessage = function onTick() {
    callback();
  };
  worker.onerror = function onWorkerError() {
    if (fallbackTimer === null) {
      fallbackTimer = setInterval(callback, milliseconds);
    }
  };
  return function stopWorker() {
    clearInterval(fallbackTimer);
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
    URL.revokeObjectURL(address);
  };
}
