// Ways for the flight's loading to wait without holding up the page: giving the
// browser a turn, and waiting until the graphics card has really drawn something.

// The longest to wait for the graphics card. If it takes longer something is
// wrong, and going on is better than hanging.
const CARD_LIMIT_MILLISECONDS = 15000;

// How often to look whether the card is done, after the first quick looks.
const QUICK_LOOKS = 30;
const LOOK_MILLISECONDS = 4;

// Resolves on the browser's next turn, so it can handle clicks and draw the page.
// A message is used rather than a timer or an animation frame, because a hidden tab
// slows those down or stops them.
export function giveTurn() {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

// Resolves after `milliseconds`.
function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// Resolves when the graphics card has done everything asked of it so far.
// `graphics` is the WebGL 2 context. A hidden tab, whose timers are slow, reads one
// pixel back instead, which holds the page up until the card is done, where nobody
// sees it. A lost context ends the wait at once.
export async function waitForGraphics(graphics) {
  if (document.visibilityState === "hidden") {
    graphics.readPixels(0, 0, 1, 1, graphics.RGBA, graphics.UNSIGNED_BYTE, new Uint8Array(4));
    return;
  }
  const fence = graphics.fenceSync(graphics.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (fence === null) {
    return;
  }
  graphics.flush();
  const startedAt = performance.now();
  let looks = 0;
  while (!graphics.isContextLost() && performance.now() - startedAt < CARD_LIMIT_MILLISECONDS) {
    const answer = graphics.clientWaitSync(fence, 0, 0);
    if (answer !== graphics.TIMEOUT_EXPIRED) {
      break;
    }
    looks = looks + 1;
    if (looks < QUICK_LOOKS) {
      await giveTurn();
    } else {
      await wait(LOOK_MILLISECONDS);
    }
  }
  graphics.deleteSync(fence);
}
