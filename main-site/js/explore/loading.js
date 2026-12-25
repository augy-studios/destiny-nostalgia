// The loading screen of a map: its picture, its name, a bar that never goes
// back and a line that says what is being done. It lies over the stage until
// the player steps in, so nobody sees a half-built place.
//
// It knows nothing about the world itself: the screen (screen.js) tells it how
// far things are, and is told which button was pressed.

import { escapeHtml } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";
import { mapPicture } from "./places.js";

// Ready this soon, and the player goes in without pressing anything.
const QUICK_MILLISECONDS = 4000;
// The bar hasn't moved for this long: say that it takes a while.
const SLOW_MILLISECONDS = 12000;
// After this long there is a way in without the 3D view.
const GIVE_UP_MILLISECONDS = 45000;

// The markup of the loading screen, for the stage. `id` makes its ids unique.
export function loadingMarkup(id) {
  return `
    <section class="explore-loading" aria-labelledby="${id}Title" hidden>
      <div class="explore-loading-picture" aria-hidden="true"></div>
      <div class="explore-loading-words">
        <h2 class="explore-loading-name" id="${id}Title" tabindex="-1"></h2>
        <p class="explore-loading-place"></p>
        <div class="explore-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="explore-bar-fill"></span></div>
        <p class="explore-loading-step" role="status"></p>
        <div class="explore-loading-buttons">
          <button class="btn btn-primary explore-step-in" type="button" hidden>Step in</button>
          <button class="btn explore-step-still" type="button" hidden>Go in without the view</button>
          <button class="btn explore-step-back" type="button">Back</button>
        </div>
      </div>
    </section>`;
}

// What the line says while the world does one of its steps.
function stepWords(map, step) {
  if (step === "fetch") {
    return "Fetching the place";
  }
  if (step === "ground") {
    if (map.kind === "pond") {
      return "Filling the lake";
    }
    return "Turning the lights on";
  }
  if (step === "place") {
    return `Building ${map.sentenceName}`;
  }
  return "Making it shine";
}

// Makes the loading screen from its element. parts:
//   hasBack      false in a party, where the lobby button does that
//   onStepIn()   the player goes in
//   onStill()    the player goes in without the 3D view
//   onBack()     the player leaves instead
// Returns { show(map), start(), setProgress(share, step), ready(), fail(),
// joining(), focusTitle(), isShown(), hide(), destroy() }.
export function createLoading(element, { hasBack, onStepIn, onStill, onBack }) {
  const picture = element.querySelector(".explore-loading-picture");
  const title = element.querySelector(".explore-loading-name");
  const place = element.querySelector(".explore-loading-place");
  const bar = element.querySelector(".explore-bar");
  const fill = element.querySelector(".explore-bar-fill");
  const stepLine = element.querySelector(".explore-loading-step");
  const stepInButton = element.querySelector(".explore-step-in");
  const stillButton = element.querySelector(".explore-step-still");
  const backButton = element.querySelector(".explore-step-back");
  let map = null;
  let share = 0;
  let startedAt = 0;
  let slowTimer = null;
  let giveUpTimer = null;

  function stopTimers() {
    window.clearTimeout(slowTimer);
    window.clearTimeout(giveUpTimer);
    slowTimer = null;
    giveUpTimer = null;
  }

  // Writes the line, only when it changes, so it is read out once.
  function say(text) {
    if (stepLine.textContent !== text) {
      stepLine.textContent = text;
    }
  }

  // Moves the bar on. It never goes back.
  function moveBar(wanted) {
    if (!(wanted > share)) {
      return false;
    }
    share = Math.min(1, wanted);
    fill.style.transform = `scaleX(${share})`;
    bar.setAttribute("aria-valuenow", String(Math.round(share * 100)));
    return true;
  }

  function watchForSlowness() {
    window.clearTimeout(slowTimer);
    slowTimer = window.setTimeout(function onSlow() {
      say("This one's taking its time.");
    }, SLOW_MILLISECONDS);
  }

  // Shows the screen for a map with an empty bar.
  function show(newMap) {
    stopTimers();
    map = newMap;
    share = 0;
    fill.style.transform = "scaleX(0)";
    bar.setAttribute("aria-valuenow", "0");
    bar.hidden = false;
    title.textContent = map.name;
    place.textContent = map.place;
    stepInButton.hidden = true;
    stepInButton.disabled = false;
    stillButton.hidden = true;
    backButton.hidden = !hasBack;
    say(stepWords(map, "fetch"));
    releasePictures(picture);
    picture.innerHTML = `<img data-picture="${escapeHtml(mapPicture(map))}" alt="" width="960" height="540" decoding="async">`;
    showPictures(picture);
    element.hidden = false;
  }

  // The loading itself begins now (a question about the name may come before).
  function start() {
    startedAt = performance.now();
    watchForSlowness();
    giveUpTimer = window.setTimeout(fail, GIVE_UP_MILLISECONDS);
  }

  function setProgress(newShare, step) {
    if (element.hidden || !stillButton.hidden) {
      return;
    }
    if (moveBar(newShare)) {
      watchForSlowness();
      say(stepWords(map, step));
    }
  }

  // Everything is there: in by itself when it was quick, else at a press. The
  // browser only lets music start for somebody who has pressed something.
  function ready() {
    stopTimers();
    moveBar(1);
    stillButton.hidden = true;
    const wasQuick = performance.now() - startedAt < QUICK_MILLISECONDS;
    const hasPressed = navigator.userActivation !== undefined && navigator.userActivation.hasBeenActive;
    if (wasQuick && hasPressed && !document.hidden) {
      onStepIn();
      return;
    }
    say("Ready when you are.");
    stepInButton.hidden = false;
    // On a tiny screen this brings the button into view.
    stepInButton.focus();
  }

  // It won't load, or takes far too long.
  function fail() {
    stopTimers();
    bar.hidden = true;
    stepInButton.hidden = true;
    say("This place won't load here. You can still hang out and chat.");
    stillButton.hidden = false;
    stillButton.focus();
  }

  // The player is on the way in, and the others are being looked for.
  function joining() {
    stopTimers();
    stepInButton.disabled = true;
    stillButton.hidden = true;
    say("Seeing who's around");
  }

  function hide() {
    stopTimers();
    element.hidden = true;
    releasePictures(picture);
    picture.innerHTML = "";
  }

  stepInButton.addEventListener("click", onStepIn);
  stillButton.addEventListener("click", onStill);
  backButton.addEventListener("click", onBack);

  return {
    show,
    start,
    setProgress,
    ready,
    fail,
    joining,
    hide,
    destroy: hide,
    // For the keyboard and screen readers: what had the focus is gone by now.
    focusTitle() {
      title.focus();
    },
    isShown() {
      return !element.hidden;
    },
  };
}
