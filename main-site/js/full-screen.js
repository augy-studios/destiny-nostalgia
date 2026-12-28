// Full screen for a play area (the stage of Fishing and of Explore).
//
// The browser puts the whole page in full screen, and css/fishing.css
// stretches the stage over it. Only what is inside a full screen element is
// drawn, so with the stage alone in there the site's dialogs and messages
// would not be seen. A browser that can't do it (an iPhone's) still gets the
// stage over the whole page.

import { icons } from "./icons.js";

// Wires a full screen button to its stage. `element` holds the stage and is
// hidden while the player is somewhere else. onChange(isOn) is optional.
// Returns { leave, leaveIfHidden, destroy }.
export function createFullScreen({ element, stage, button, onChange }) {
  let isOn = false;
  // How far down the page was before.
  let scrollBefore = 0;

  // Draws the button for what it does now.
  function drawButton() {
    let words = "Full screen";
    let title = words;
    let iconName = "expand";
    if (isOn) {
      words = "Exit full screen";
      title = "Exit full screen (Esc)";
      iconName = "shrink";
    }
    button.setAttribute("aria-label", words);
    button.title = title;
    button.innerHTML = icons[iconName];
  }

  // Stretches the stage over the page, or puts it back in its place.
  function setStretched(shouldStretch) {
    isOn = shouldStretch;
    if (isOn) {
      scrollBefore = window.scrollY;
      // The page keeps its height without the stage, so it doesn't jump.
      element.style.minHeight = `${element.offsetHeight}px`;
    }
    stage.classList.toggle("is-full-screen", isOn);
    document.documentElement.classList.toggle("has-full-screen", isOn);
    if (!isOn) {
      element.style.minHeight = "";
      if (!element.hidden) {
        window.scrollTo({ top: scrollBefore, behavior: "instant" });
      }
    }
    drawButton();
    if (onChange !== undefined) {
      onChange(isOn);
    }
  }

  // Takes the browser out of full screen, if it is in it.
  function closeBrowserFullScreen() {
    if (document.fullscreenElement === document.documentElement) {
      document.exitFullscreen().catch(function onRefused() {
        // It was on its way out already.
      });
    }
  }

  async function enter() {
    setStretched(true);
    if (typeof document.documentElement.requestFullscreen !== "function") {
      return;
    }
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch (error) {
      // Not allowed here: the stage fills the page instead.
      return;
    }
    if (!isOn) {
      // The player left before the browser was done.
      closeBrowserFullScreen();
    }
  }

  function leave() {
    if (!isOn) {
      return;
    }
    setStretched(false);
    closeBrowserFullScreen();
  }

  // Leaves when the stage was put away. It waits a moment, because on the way
  // to another place the stage is hidden and shown again at once.
  function leaveIfHidden() {
    queueMicrotask(function checkHidden() {
      if (element.hidden) {
        leave();
      }
    });
  }

  function handleClick() {
    if (isOn) {
      leave();
    } else {
      enter();
    }
  }

  // The browser left full screen by itself: Escape, F11 or a swipe.
  function handleBrowserChange() {
    if (isOn && document.fullscreenElement === null) {
      setStretched(false);
    }
  }

  // Escape where the browser doesn't do it. It comes before every other use of
  // the key, except closing a dialog.
  function handleKeyDown(event) {
    if (!isOn || event.key !== "Escape" || event.isComposing || document.body.classList.contains("modal-open")) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    leave();
  }

  button.addEventListener("click", handleClick);
  document.addEventListener("fullscreenchange", handleBrowserChange);
  window.addEventListener("keydown", handleKeyDown, { capture: true });
  drawButton();

  function destroy() {
    leave();
    button.removeEventListener("click", handleClick);
    document.removeEventListener("fullscreenchange", handleBrowserChange);
    window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }

  return { leave: leave, leaveIfHidden: leaveIfHidden, destroy: destroy };
}
