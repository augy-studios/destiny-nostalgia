// Close Up's play screen. The board itself is drawn by boardHtml in
// js/games/close-up.js (replays draw the same); this adds the speed meter,
// the guess box with its suggestions, the Give up and Next buttons and the
// clicks. See js/play/host.js.
//
// The suggestions come from every weapon's name, never from the game's own
// pictures, so they cannot give the answer away. The names load once per
// page: from the info base's saved copy first, so suggestions appear at once,
// then the API's list is merged in when it arrives (the saved copy can be
// stale). If neither works the box takes any text.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { call } from "../api.js";
import { getSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import { POINTS, ZOOMS, boardHtml, isRight, shownIndex, zoomLevel } from "../games/close-up.js";
import { preloadPicture, showPictures } from "../image-blob.js";
import { savedWeapons } from "../games/weapons.js";

const MAX_SUGGESTIONS = 8;

// Turns anything into text: nothing (null or undefined) becomes "".
function toText(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

// Lower case, accents gone, spaces squashed: how typed text meets a name.
function normalizeText(text) {
  return toText(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// The weapon names
// ---------------------------------------------------------------------------

// The one loading of the names, shared by every game played on this page.
let namesPromise = null;
// Functions to call when more names are merged in.
const nameWaiters = new Set();

// Turns a list of names into entries { name, key, words }: the name as shown,
// the name in normalised form to compare with, and its normalised words.
// Blank and repeated names are dropped.
function toEntries(list) {
  let givenNames = list;
  if (givenNames === null || givenNames === undefined) {
    givenNames = [];
  }
  const cleanNames = givenNames
    .filter((name) => {
      return typeof name === "string" && name.trim();
    })
    .map((name) => {
      return name.trim();
    });
  const uniqueNames = [...new Set(cleanNames)];
  return uniqueNames.map((name) => {
    return { name, key: normalizeText(name), words: normalizeText(name).split(" ").filter(Boolean) };
  });
}

// Orders entries alphabetically by name.
function compareByName(firstEntry, secondEntry) {
  return firstEntry.name.localeCompare(secondEntry.name);
}

// Does the real work of loadNames: reads the saved names, asks the API for
// its names, and returns the sorted entries (or null when there are none).
async function loadAllNames() {
  let savedNames = [];
  try {
    const rows = await savedWeapons();
    if (Array.isArray(rows)) {
      savedNames = rows.map((row) => {
        if (row === null || row === undefined) {
          return undefined;
        }
        return row.name;
      });
    }
  } catch {
    // The API's names are still to come.
  }
  const namesFromApi = call("GET", "/api/infobase?table=weapons&names=1")
    .then((data) => {
      if (data !== null && data !== undefined && Array.isArray(data.names)) {
        return data.names;
      }
      return [];
    })
    .catch(() => {
      return [];
    });
  const entryList = toEntries(savedNames).sort(compareByName);
  if (!entryList.length) {
    const apiEntries = toEntries(await namesFromApi).sort(compareByName);
    if (apiEntries.length) {
      return apiEntries;
    }
    return null;
  }
  // Merge the API's names in the background.
  namesFromApi.then((apiNames) => {
    const knownKeys = new Set(
      entryList.map((entry) => {
        return entry.key;
      }),
    );
    const extraEntries = toEntries(apiNames).filter((entry) => {
      return !knownKeys.has(entry.key);
    });
    if (!extraEntries.length) {
      return;
    }
    entryList.push(...extraEntries);
    entryList.sort(compareByName);
    for (const waiter of nameWaiters) {
      waiter();
    }
  });
  return entryList;
}

// Every weapon's name, sorted, or null when they could not be had. The list
// returned may grow later, in place, when the API's names arrive.
function loadNames() {
  if (namesPromise === null || namesPromise === undefined) {
    namesPromise = loadAllNames();
  }
  // A failed load is tried again the next time a game starts.
  namesPromise.then((loadedNames) => {
    if (!loadedNames) {
      namesPromise = null;
    }
  });
  return namesPromise;
}

// Names whose words start with the typed words, shortest first. Names in
// skippedKeys (wrong guesses already made) are left out.
function suggest(nameEntries, typedText, skippedKeys) {
  const typedWords = normalizeText(typedText).split(" ").filter(Boolean);
  if (!nameEntries || !typedWords.length) {
    return [];
  }
  return nameEntries
    .filter((entry) => {
      if (skippedKeys.has(entry.key)) {
        return false;
      }
      return typedWords.every((typedWord) => {
        return entry.words.some((entryWord) => {
          return entryWord.startsWith(typedWord);
        });
      });
    })
    .sort((firstEntry, secondEntry) => {
      const lengthDifference = firstEntry.name.length - secondEntry.name.length;
      if (lengthDifference !== 0) {
        return lengthDifference;
      }
      return firstEntry.name.localeCompare(secondEntry.name);
    })
    .slice(0, MAX_SUGGESTIONS)
    .map((entry) => {
      return entry.name;
    });
}

// ---------------------------------------------------------------------------
// How to play, and the look back
// ---------------------------------------------------------------------------

// The "How to play" text for the game's start page.
export function rulesHtml(gameDefinition) {
  const target = Math.round(gameDefinition.turnTargetMilliseconds / 1000);
  const worth = POINTS.map((points, zoomIndex) => {
    let zoomNote = "";
    if (zoomIndex === 0) {
      zoomNote = " (the closest)";
    } else if (zoomIndex === POINTS.length - 1) {
      zoomNote = " (the whole picture)";
    }
    return `<li>Zoom ${zoomIndex + 1}${zoomNote}: ${points} points.</li>`;
  }).join("");
  return `
    <p>You'll see a weapon's picture zoomed right in. Type its name. Each wrong guess zooms out a little, and the last zoom shows the whole picture.</p>
    <ul class="play-list">${worth}</ul>
    <p>Start typing and pick a name from the suggestions, or just press Enter to guess what you've typed. There are ${ZOOMS.length} zooms, so after ${ZOOMS.length} wrong guesses the picture's gone and you get no points for it. Variants count too, so "Bad News XF4354" is fine for "Bad News". If you're stuck, press <strong>Give up</strong> to see the answer and move on.</p>
    <p>If a picture doesn't load, you'll get a different weapon instead. That can happen up to three times a game, as long as you haven't guessed on that picture yet.</p>
    <p>There's no time limit, but being quick pays off. Your speed bonus starts at ×1.5 and drops to ×1.0 by ${target} seconds, then slowly sinks to ×0.5. The clock pauses while you're reading each answer. Each picture is worth a bit more than the one before, and there are ten in a game.</p>`;
}

// The table of pictures shown on the score page: each weapon, how the player
// did on it and the base points it earned.
export function summaryHtml(run) {
  const state = run.session.state;
  const rows = state.questions
    .map((question, questionIndex) => {
      const result = state.results[questionIndex];
      if (!result) {
        return "";
      }
      let how = "Missed it";
      if (result.solved) {
        how = `Zoom ${result.guesses.length}`;
      } else if (result.gaveUp) {
        how = "Gave up";
      }
      let basePoints = 0;
      if (result.solved) {
        basePoints = POINTS[result.guesses.length - 1];
      }
      const rowNumber = questionIndex + 1;
      return `<tr><td>${rowNumber}</td><td><span class="cu-sum-name" data-tier="${escapeHtml(question.tier)}">${escapeHtml(question.answer)}</span></td><td>${how}</td><td class="num">${result.guesses.length}</td><td class="num">${basePoints}</td></tr>`;
    })
    .join("");
  return `
    <section class="panel">
      <h2 class="panel-head">The pictures</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table cu-summary">
          <thead><tr><th>#</th><th>Weapon</th><th>How it went</th><th class="num">Guesses</th><th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Draws Close Up into an element and runs it: the board, the speed meter, the
// guess box with its suggestions and the buttons. over() is called the moment
// the game is over; done() when the player asks for the score. Returns
// { destroy }, which takes the screen down and stops its timers and listeners.
export function play(element, run, { over, done }) {
  const session = run.session;
  const gameDefinition = run.definition;
  const showMeter = getSettings().show_timer !== false;
  const uniqueId = `cu-${Math.random().toString(36).slice(2, 8)}`;
  let meterHiddenAttribute = " hidden";
  if (showMeter) {
    meterHiddenAttribute = "";
  }
  element.innerHTML = `
    <div class="cu">
      <div class="cu-bar panel">
        <div class="cu-meter"${meterHiddenAttribute}>
          <span class="cu-meter-label"><span data-icon="timer"></span><span class="cu-meter-text">Speed ×1.50</span></span>
          <span class="cu-meter-track" aria-hidden="true"><span class="cu-meter-fill"></span><span class="cu-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary cu-go" type="button" hidden></button>
      </div>
      <div class="cu-stage"></div>
      <p class="cu-live visually-hidden" role="status" aria-live="polite"></p>
      <form class="cu-form panel" autocomplete="off" novalidate hidden>
        <div class="cu-combo">
          <label class="visually-hidden" for="${uniqueId}-input">Weapon name</label>
          <input class="field cu-input" id="${uniqueId}-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${uniqueId}-list" maxlength="80" placeholder="Type a weapon's name" autocapitalize="off" spellcheck="false" enterkeyhint="go">
          <ul class="cu-list" id="${uniqueId}-list" role="listbox" aria-label="Suggestions" hidden></ul>
        </div>
        <div class="cu-form-actions">
          <button class="btn btn-primary" type="submit"><span data-icon="check"></span>Guess</button>
          <button class="btn btn-quiet cu-giveup" type="button">Give up</button>
        </div>
        <p class="cu-msg muted" role="status"></p>
      </form>
    </div>`;
  hydrateIcons(element);
  const stage = element.querySelector(".cu-stage");
  const goButton = element.querySelector(".cu-go");
  const form = element.querySelector(".cu-form");
  const input = element.querySelector(".cu-input");
  const suggestionList = element.querySelector(".cu-list");
  const messageElement = element.querySelector(".cu-msg");
  const meterText = element.querySelector(".cu-meter-text");
  const meterFill = element.querySelector(".cu-meter-fill");
  const meter = element.querySelector(".cu-meter");
  const topBar = element.querySelector(".cu-bar");
  const liveRegion = element.querySelector(".cu-live");

  // [{ name, key, words }] once loaded, else null: any text goes.
  let weaponNames = null;
  // The suggestions on screen.
  let shownSuggestions = [];
  // The highlighted suggestion (its index), or -1 for none.
  let activeIndex = -1;
  let isAlive = true;
  loadNames().then((loadedNames) => {
    if (!isAlive) {
      return;
    }
    weaponNames = loadedNames;
    paintList();
  });
  // The list grows in place when the API's names arrive.
  function onMoreNames() {
    if (isAlive) {
      paintList();
    }
  }
  nameWaiters.add(onMoreNames);

  // The normalised wrong guesses so far on this picture.
  function wrongKeys() {
    return new Set(session.state.guesses.map(normalizeText));
  }

  // Redraws the suggestion list under the box from what is typed.
  function paintList() {
    if (session.state.open) {
      shownSuggestions = suggest(weaponNames, input.value, wrongKeys());
    } else {
      shownSuggestions = [];
    }
    if (activeIndex >= shownSuggestions.length) {
      activeIndex = shownSuggestions.length - 1;
    }
    suggestionList.hidden = !shownSuggestions.length;
    suggestionList.innerHTML = shownSuggestions
      .map((suggestion, suggestionIndex) => {
        const isActive = suggestionIndex === activeIndex;
        let optionClass = "cu-opt";
        if (isActive) {
          optionClass = "cu-opt is-active";
        }
        return `<li class="${optionClass}" id="${uniqueId}-opt-${suggestionIndex}" role="option" aria-selected="${isActive}" data-i="${suggestionIndex}">${escapeHtml(suggestion)}</li>`;
      })
      .join("");
    input.setAttribute("aria-expanded", String(shownSuggestions.length > 0));
    if (activeIndex >= 0 && shownSuggestions.length) {
      input.setAttribute("aria-activedescendant", `${uniqueId}-opt-${activeIndex}`);
    } else {
      input.removeAttribute("aria-activedescendant");
    }
    const activeOption = suggestionList.querySelector(".is-active");
    if (activeOption) {
      activeOption.scrollIntoView({ block: "nearest" });
    }
  }

  // Empties and hides the suggestion list.
  function closeList() {
    activeIndex = -1;
    shownSuggestions = [];
    suggestionList.hidden = true;
    suggestionList.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  // Puts a suggestion in the box (it is guessed on the next Enter).
  function pick(suggestionIndex) {
    input.value = shownSuggestions[suggestionIndex];
    messageElement.textContent = "";
    closeList();
    input.focus({ preventScroll: true });
  }

  // Takes the typed guess: checks it is a real weapon name that has not been
  // tried, then hands it to the game. The change handler below repaints.
  function submit() {
    const text = input.value.trim();
    if (!text) {
      messageElement.textContent = "Type a weapon's name first.";
      return;
    }
    const question = session.state.questions[shownIndex(session.state)];
    // The picture's own answer is always allowed, even if the name list lacks it.
    let isKnownName = false;
    if (weaponNames) {
      isKnownName = weaponNames.some((entry) => {
        return entry.key === normalizeText(text);
      });
    }
    let isPicturesAnswer = false;
    if (question) {
      isPicturesAnswer = isRight(question, text);
    }
    if (weaponNames && !isKnownName && !isPicturesAnswer) {
      messageElement.textContent = "That isn't a weapon name. Pick one from the suggestions.";
      return;
    }
    if (wrongKeys().has(normalizeText(text))) {
      messageElement.textContent = "You've already tried that one.";
      return;
    }
    messageElement.textContent = "";
    input.value = "";
    closeList();
    // The change handler repaints; focus stays in the box.
    if (!session.act({ guess: text })) {
      messageElement.textContent = "Couldn't take that guess. Try again.";
    }
  }

  // Shows the guess box while a picture is open, or the Next picture / See
  // your score button once it is closed.
  function paintGo() {
    const state = session.state;
    const isClosed = !state.open || session.over;
    goButton.hidden = !isClosed;
    form.hidden = isClosed;
    // No empty strip when there is neither meter nor button.
    topBar.hidden = !showMeter && goButton.hidden;
    if (!isClosed) {
      return;
    }
    if (session.over) {
      goButton.innerHTML = `<span data-icon="trophy"></span>See your score`;
    } else {
      goButton.innerHTML = `Next picture<span data-icon="chevronRight"></span>`;
    }
    hydrateIcons(goButton);
  }

  // The picture index last drawn, and the screenshot reference (the token the
  // server gave) that was drawn.
  let lastDrawnPictureIndex = -1;
  let lastDrawnImagePath = "";

  // Redraws the board. When it is the same picture as before, the old image
  // element is kept so that the zoom change animates instead of jumping.
  function paint() {
    const oldImage = stage.querySelector(".cu-img");
    let wasBroken = false;
    if (oldImage) {
      wasBroken = oldImage.parentNode.classList.contains("is-broken");
    }
    const pictureIndex = shownIndex(session.state);
    const drawnQuestion = session.state.questions[pictureIndex];
    stage.innerHTML = boardHtml(session.state);
    hydrateIcons(stage);
    const freshImage = stage.querySelector(".cu-img");
    // A swap keeps the picture's number but changes the screenshot, so the old
    // element is only kept when the screenshot is the same one too.
    const isSameScreenshot = drawnQuestion.image === lastDrawnImagePath;
    const isKeepingOldImage = Boolean(oldImage) && Boolean(freshImage) && pictureIndex === lastDrawnPictureIndex && isSameScreenshot;
    if (isKeepingOldImage) {
      // Same picture: keep the old element so its zoom transition runs.
      const { transform, transformOrigin } = freshImage.style;
      oldImage.alt = freshImage.alt;
      freshImage.replaceWith(oldImage);
      if (wasBroken) {
        oldImage.parentNode.classList.add("is-broken");
      }
      // Reading the width makes the browser lay the page out now, so the
      // change below animates.
      const forcedLayoutWidth = oldImage.offsetWidth;
      oldImage.style.transformOrigin = transformOrigin;
      oldImage.style.transform = transform;
    } else {
      // A new picture: fetch its bytes and show them (js/image-blob.js). The
      // kept image already has its own, so it is left alone.
      showPictures(stage);
    }
    lastDrawnPictureIndex = pictureIndex;
    lastDrawnImagePath = drawnQuestion.image;
    paintGo();
    paintList();
  }

  // The speed factor this picture would get if solved now.
  function tick() {
    if (!showMeter) {
      return;
    }
    const isOpen = session.state.open && !session.over;
    const speed = turnSpeed(session.turnElapsed(), gameDefinition.turnTargetMilliseconds);
    meter.classList.toggle("is-paused", !isOpen);
    if (isOpen) {
      meterText.textContent = `Speed ×${(speed / 1000).toFixed(2)}`;
    } else {
      meterText.textContent = "Clock paused";
    }
    // 0.5 to 1.5 across the track; the mark sits at 1.0.
    let fillPercent = 0;
    if (isOpen) {
      fillPercent = ((speed - 500) / 1000) * 100;
    }
    meterFill.style.width = `${fillPercent}%`;
    meterFill.classList.toggle("is-slow", speed < 1000);
  }
  const meterTimer = setInterval(tick, 100);

  // The next picture loads while this one's answer shows.
  function preloadNext() {
    const nextQuestion = session.state.questions[session.state.results.length];
    if (nextQuestion) {
      preloadPicture(nextQuestion.image);
    }
  }

  // Tell screen readers what an action did (the board is redrawn each time).
  function announce() {
    const state = session.state;
    const pictureIndex = shownIndex(state);
    const question = state.questions[pictureIndex];
    if (!state.open) {
      const result = state.results[pictureIndex];
      if (result && result.solved) {
        liveRegion.textContent = `That's right, ${question.answer}. Worth ${POINTS[result.guesses.length - 1]} out of 1,000.`;
      } else {
        liveRegion.textContent = `It was ${question.answer}.`;
      }
    } else if (state.guesses.length) {
      const level = zoomLevel(state);
      liveRegion.textContent = `${state.guesses[state.guesses.length - 1]} isn't it. Zoom ${level + 1} of ${ZOOMS.length}, worth up to ${POINTS[level]}.`;
    } else {
      liveRegion.textContent = `Picture ${pictureIndex + 1} of ${state.questions.length}. Zoom 1 of ${ZOOMS.length}.`;
    }
  }

  // The Next picture / See your score button: shows the score page when the
  // game is over, otherwise opens the next picture.
  function press() {
    if (session.over) {
      done();
    } else if (!session.state.open) {
      session.act({ next: true });
    }
  }

  // The picture on show did not load. While the picture has had no guesses and
  // a spare weapon is left, play the swap action: the game puts the next spare
  // in its place. Otherwise the board's own "This picture didn't load." shows
  // (see the CSS) and the player carries on with the guess box and Give up.
  // js/image-blob.js sends a bubbling "picture-error" when a picture's bytes
  // cannot be fetched or shown.
  function onPictureError(event) {
    const failedImage = event.target;
    if (!(failedImage instanceof HTMLImageElement) || !failedImage.classList.contains("cu-img")) {
      return;
    }
    const failedFrame = failedImage.closest(".cu-frame");
    if (failedFrame !== null) {
      failedFrame.classList.add("is-broken");
    }
    const state = session.state;
    const currentQuestion = state.questions[shownIndex(state)];
    // An image that was already swapped out may still report late: ignore it.
    if (!currentQuestion || failedImage.dataset.picture !== currentQuestion.image) {
      return;
    }
    if (!state.open || session.over) {
      return;
    }
    const canSwap = state.guesses.length === 0 && state.swaps < state.spares.length;
    if (!canSwap) {
      liveRegion.textContent = "This picture didn't load.";
      return;
    }
    if (session.act({ swap: true })) {
      liveRegion.textContent = "That picture didn't load, so here's another weapon.";
    }
  }
  stage.addEventListener("picture-error", onPictureError);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // Enter on a highlighted suggestion picks it; the next Enter guesses.
    if (activeIndex >= 0 && shownSuggestions[activeIndex]) {
      pick(activeIndex);
    } else {
      submit();
    }
  });
  form.querySelector(".cu-giveup").addEventListener("click", () => {
    session.act({ giveUp: true });
  });
  goButton.addEventListener("click", press);

  input.addEventListener("input", () => {
    activeIndex = -1;
    messageElement.textContent = "";
    paintList();
  });
  // Arrow keys move through the suggestions (wrapping round); Escape closes them.
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!shownSuggestions.length) {
        paintList();
      }
      if (!shownSuggestions.length) {
        return;
      }
      event.preventDefault();
      let step = -1;
      if (event.key === "ArrowDown") {
        step = 1;
      }
      if (activeIndex < 0) {
        if (step > 0) {
          activeIndex = 0;
        } else {
          activeIndex = shownSuggestions.length - 1;
        }
      } else {
        activeIndex = (activeIndex + step + shownSuggestions.length) % shownSuggestions.length;
      }
      paintList();
    } else if (event.key === "Escape" && shownSuggestions.length) {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    }
  });
  input.addEventListener("blur", () => {
    // A click on a suggestion lands first (mousedown below); anything else closes it.
    setTimeout(() => {
      if (isAlive && document.activeElement !== input) {
        closeList();
      }
    }, 120);
  });
  input.addEventListener("focus", () => {
    paintList();
  });
  // mousedown, so the input does not lose focus before the click is taken.
  suggestionList.addEventListener("mousedown", (event) => {
    const option = event.target.closest("[data-i]");
    if (!option) {
      return;
    }
    event.preventDefault();
    pick(Number(option.dataset.i));
  });

  // Enter anywhere on the page presses the Next picture button, unless the
  // player is typing, a replay or a dialog is open, or the button is hidden.
  function onKey(event) {
    if (event.key !== "Enter" || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (document.body.classList.contains("replaying") || document.querySelector(".modal-backdrop:not(.hidden)")) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && target.matches("input, textarea, select, button, a")) {
      return;
    }
    if (goButton.hidden) {
      return;
    }
    event.preventDefault();
    press();
  }
  document.addEventListener("keydown", onKey);

  // Redraws after every change to the game, and moves the focus to where the
  // player will want to type or press next.
  const stopListening = [
    session.on("change", (details) => {
      const wasTyping = document.activeElement === input;
      paint();
      if (details.kind === "act") {
        announce();
      }
      if (details.kind === "act" && !session.state.open) {
        preloadNext();
        const revealPanel = stage.querySelector(".cu-reveal");
        if (revealPanel) {
          revealPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
        goButton.focus({ preventScroll: true });
      } else if (details.kind === "act" && session.state.open && !session.state.guesses.length) {
        // A new picture: back to the box.
        input.value = "";
        messageElement.textContent = "";
        input.focus({ preventScroll: true });
        element.scrollIntoView({ block: "start", behavior: "smooth" });
      } else if (wasTyping || (details.kind === "act" && session.state.open)) {
        input.focus({ preventScroll: true });
      }
      tick();
    }),
    session.on("over", () => {
      over();
    }),
  ];

  paint();
  tick();
  if (session.state.open) {
    input.focus({ preventScroll: true });
  }

  return {
    destroy() {
      isAlive = false;
      nameWaiters.delete(onMoreNames);
      clearInterval(meterTimer);
      stage.removeEventListener("error", onPictureError, true);
      document.removeEventListener("keydown", onKey);
      for (const stopListeningToChange of stopListening) {
        stopListeningToChange();
      }
    },
  };
}
