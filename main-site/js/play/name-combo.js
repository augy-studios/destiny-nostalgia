// A name box with a suggestions list (an ARIA combobox), for games where the
// player types a name: role="combobox" with aria-expanded, aria-controls on a
// role="listbox" list and aria-activedescendant. ArrowUp and ArrowDown wrap,
// Escape closes the list (and a second Escape empties the box), a click or
// tap on an option sends it (the same as Enter), and Enter sends the
// highlighted option, or the best match for the typed text when none is
// highlighted. Aliases show as "Crow → Uldren Sov". The list keeps clear of
// the on-screen keyboard: its height follows window.visualViewport. It opens
// below the box, shorter if need be, and above it only when there is too
// little room below; even then it stays clear of the elements the page asks
// it not to cover (a sticky timer, the prompt), so it never hides them.
//
// It stores nothing. What was typed is handed to onSend for the page to use
// (a message such as "No name matches ...") and is never put in a game log.
//
// The box is made to stay mounted for a whole game: setSource swaps the list
// it suggests from without touching the <input>, so the focus (and a phone's
// on-screen keyboard) stays put from one prompt to the next. It is never
// disabled by the page while a game runs: setBusy makes Enter call onBusy
// instead of sending, and the box keeps its focus. shake, flashFit and
// selectAll give the page quick feedback on a send without moving the focus.

import { escapeHtml, hydrateIcons } from "../ui.js";

let comboCounter = 0;

// The tallest the list may be, in pixels, however much room there is.
const MAX_LIST_HEIGHT = 288;
// The smallest useful list height, in pixels (about two options): below this
// the list opens above the box instead, when there is room for it there.
const MIN_LIST_HEIGHT = 96;
// The gap kept between the list and the edge of the visible screen.
const SCREEN_MARGIN = 8;

// Mounts the box into element and returns its controls:
// {
//   focus(),                 // focus the input
//   clear(),                 // empty the box and close the list (the focus stays)
//   setDisabled(isDisabled), // turn the box and its button off or on
//   typedText() -> string,   // what is in the box now (for the time-out)
//   setSource({ loadEntries, placeholder }),  // a new list to suggest from
//                            // (the next prompt): closes the list, keeps the
//                            // same <input> and its focus
//   setBusy(isBusy),         // while busy, Enter and Send call onBusy() and
//                            // send nothing; the box stays usable
//   highlight(name) -> bool, // opens the list with that name's option
//                            // highlighted (a "Did you mean ...?"), when the
//                            // list for the typed text holds it
//   shake(kind),             // "wrong" or "unknown": an error border, and a
//                            // shake unless motion is reduced (the page shows
//                            // its own still badge then)
//   flashFit(),              // the border flashes the brand colour once
//   selectAll(),             // selects the typed text (typing replaces it)
//   input,                   // the <input> element itself (never replaced)
//   destroy()
// }
// options:
// {
//   loadEntries() -> Promise<Entry[]>,   // the list to suggest from, e.g.
//                                        // loadKindEntries(kind) from
//                                        // js/games/destinillion.js; called once
//                                        // (once more after a failed load)
//   suggest(entries, typed) -> Suggestion[],          // destinillion-names.js suggest
//   resolve(entries, typed) -> { name, isStrong },    // destinillion-names.js resolve
//   onSend(name, typed, details),  // name is the chosen or resolved name, or
//                           // "" when nothing matches (or nothing was
//                           // typed); typed is for the page only and is never
//                           // stored. details: { isStrong, isHighlighted }:
//                           // isHighlighted when an option was picked from
//                           // the list (always strong), isStrong as resolve
//                           // says for typed text
//   onBusy(),               // optional: Enter or Send while setBusy(true)
//   labelledBy: "dn-prompt-heading",   // id of the prompt heading (aria-labelledby)
//   placeholder: "Type a name",
//   sendLabel: "Send",
//   hint: "...",            // optional: the hidden description of how the box
//                           // works, in place of the standard one
//   suggestWhenEmpty: true, // optional (default false): an empty box suggests
//                           // too, on focus, on a click and on an arrow key.
//                           // suggest is then also called with ""
//   keepClear() -> Element[]  // optional: elements above the box that the list
//                             // must not cover when it opens above it, most
//                             // important first (a sticky timer, then the
//                             // prompt). When the list does not fit under
//                             // all of them it may cover the later ones, never
//                             // the first.
// }
export function mountNameCombo(element, options) {
  comboCounter += 1;
  const baseId = `name-combo-${comboCounter}`;
  let placeholder = "Type a name";
  if (options.placeholder) {
    placeholder = options.placeholder;
  }
  let sendLabel = "Send";
  if (options.sendLabel) {
    sendLabel = options.sendLabel;
  }
  let hint = "Suggestions pop up as you type. Use the up and down arrows to pick one, then press Enter to send it. Clicking or tapping a suggestion sends it too.";
  if (options.hint) {
    hint = options.hint;
  }
  const shouldSuggestWhenEmpty = options.suggestWhenEmpty === true;
  // The input is named by the prompt heading when there is one, so a screen
  // reader reads the prompt on focus; otherwise by a hidden label.
  let labelHtml = "";
  let labelAttribute = "";
  if (options.labelledBy) {
    labelAttribute = ` aria-labelledby="${escapeHtml(options.labelledBy)}"`;
  } else {
    labelHtml = `<label class="visually-hidden" for="${baseId}-input">Name</label>`;
  }

  element.innerHTML = `
    <form class="name-combo" autocomplete="off" novalidate>
      <div class="name-combo-row">
        <div class="name-combo-box">
          ${labelHtml}
          <input class="field name-combo-input" id="${baseId}-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${baseId}-list" aria-describedby="${baseId}-hint"${labelAttribute} maxlength="80" placeholder="${escapeHtml(placeholder)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" enterkeyhint="send">
          <ul class="name-combo-list" id="${baseId}-list" role="listbox" aria-label="Suggestions" hidden></ul>
        </div>
        <button class="btn btn-primary name-combo-send" type="submit"><span data-icon="check" aria-hidden="true"></span><span>${escapeHtml(sendLabel)}</span></button>
      </div>
      <p class="visually-hidden" id="${baseId}-hint">${escapeHtml(hint)}</p>
    </form>`;

  hydrateIcons(element);
  const form = element.querySelector(".name-combo");
  const input = element.querySelector(".name-combo-input");
  const suggestionList = element.querySelector(".name-combo-list");
  const sendButton = element.querySelector(".name-combo-send");

  // The entries once loaded, else null (suggestions wait for them).
  let entries = null;
  // The one loading of the entries, or null before it starts and after it failed.
  let entriesPromise = null;
  // The suggestions on screen.
  let shownSuggestions = [];
  // The highlighted suggestion's index, or -1 for none.
  let activeIndex = -1;
  let isAlive = true;
  let isDisabled = false;
  let isBusy = false;
  // The list's source, swapped by setSource for each new prompt.
  let sourceLoader = options.loadEntries;
  // Bumped by setSource, so a load still under way for the old list is dropped.
  let sourceVersion = 0;
  // The timers that end a shake, the error border and the fit flash.
  const feedbackTimers = new Map();

  // Starts loading the entries, unless that is already done or under way.
  // A failed load leaves the list empty and is tried again next time.
  function loadEntries() {
    if (entriesPromise !== null) {
      return entriesPromise;
    }
    const loadingVersion = sourceVersion;
    const loader = sourceLoader;
    const loading = Promise.resolve()
      .then(() => {
        return loader();
      })
      .then((loadedEntries) => {
        let readyEntries = [];
        if (Array.isArray(loadedEntries)) {
          readyEntries = loadedEntries;
        }
        if (loadingVersion !== sourceVersion) {
          return readyEntries;
        }
        entries = readyEntries;
        if (isAlive && document.activeElement === input && hasSomethingToSuggest()) {
          paintList();
        }
        return entries;
      })
      .catch(() => {
        if (loadingVersion === sourceVersion) {
          entriesPromise = null;
        }
        return [];
      });
    entriesPromise = loading;
    return loading;
  }
  loadEntries();

  // The elements the list must not cover when it opens above the box (see
  // keepClear in the options), or [].
  function elementsToKeepClear() {
    if (typeof options.keepClear !== "function") {
      return [];
    }
    const elements = options.keepClear();
    if (!Array.isArray(elements)) {
      return [];
    }
    return elements.filter((candidate) => {
      return candidate instanceof Element;
    });
  }

  // How many pixels of the visible screen (above the on-screen keyboard, when
  // there is one) are free below the input, and above it: aboveClear is the
  // room under every element to keep clear, aboveFirst the room under the
  // first (most important) one only.
  function freeSpace() {
    const inputBox = input.getBoundingClientRect();
    let visibleTop = 0;
    let visibleBottom = window.innerHeight;
    if (window.visualViewport) {
      visibleTop = window.visualViewport.offsetTop;
      visibleBottom = window.visualViewport.offsetTop + window.visualViewport.height;
    }
    let clearTop = visibleTop;
    let firstTop = visibleTop;
    elementsToKeepClear().forEach((keptElement, keptIndex) => {
      const keptBox = keptElement.getBoundingClientRect();
      // Only what sits above the box (and is on the page) limits the list.
      if (keptBox.height === 0 || keptBox.bottom > inputBox.top) {
        return;
      }
      clearTop = Math.max(clearTop, keptBox.bottom);
      if (keptIndex === 0) {
        firstTop = Math.max(firstTop, keptBox.bottom);
      }
    });
    return {
      below: visibleBottom - inputBox.bottom - SCREEN_MARGIN,
      aboveClear: inputBox.top - clearTop - SCREEN_MARGIN,
      aboveFirst: inputBox.top - firstTop - SCREEN_MARGIN,
    };
  }

  // Sizes the open list to the room it has. It opens below the box, shorter
  // if need be. Only when less than MIN_LIST_HEIGHT is left below (a phone
  // keyboard) does it open above, in the room under everything to keep clear
  // if that is enough, else under the most important one, and never taller
  // than that room. With no room either way it stays below.
  function placeList() {
    if (suggestionList.hidden) {
      return;
    }
    const space = freeSpace();
    let isAbove = false;
    let room = space.below;
    if (space.below < MIN_LIST_HEIGHT) {
      if (space.aboveClear >= MIN_LIST_HEIGHT) {
        isAbove = true;
        room = space.aboveClear;
      } else if (space.aboveFirst >= MIN_LIST_HEIGHT) {
        isAbove = true;
        room = space.aboveFirst;
      }
    }
    suggestionList.classList.toggle("is-above", isAbove);
    suggestionList.style.maxHeight = `${Math.max(MIN_LIST_HEIGHT, Math.min(MAX_LIST_HEIGHT, Math.floor(room)))}px`;
  }

  // One option's HTML. An alias match shows the alias, then the name it means.
  function optionHtml(suggestion, suggestionIndex) {
    const isActive = suggestionIndex === activeIndex;
    let optionClass = "name-combo-option";
    if (isActive) {
      optionClass = "name-combo-option is-active";
    }
    let labelText = `<span class="name-combo-name">${escapeHtml(suggestion.name)}</span>`;
    if (suggestion.alias) {
      labelText = `<span class="name-combo-alias">${escapeHtml(suggestion.alias)}</span><span aria-hidden="true"> → </span><span class="visually-hidden">, meaning </span><span class="name-combo-name">${escapeHtml(suggestion.name)}</span>`;
    }
    return `<li class="${optionClass}" id="${baseId}-option-${suggestionIndex}" role="option" aria-selected="${isActive}" data-option-index="${suggestionIndex}">${labelText}</li>`;
  }

  // Whether the box holds something to suggest for: some text, or nothing at
  // all when the page asked for suggestions in an empty box.
  function hasSomethingToSuggest() {
    return shouldSuggestWhenEmpty || input.value.trim() !== "";
  }

  // Redraws the suggestion list from what is typed.
  function paintList() {
    const typed = input.value;
    if (isDisabled || entries === null || !hasSomethingToSuggest()) {
      shownSuggestions = [];
    } else {
      shownSuggestions = options.suggest(entries, typed);
      if (!Array.isArray(shownSuggestions)) {
        shownSuggestions = [];
      }
    }
    if (activeIndex >= shownSuggestions.length) {
      activeIndex = shownSuggestions.length - 1;
    }
    suggestionList.innerHTML = shownSuggestions.map(optionHtml).join("");
    suggestionList.hidden = shownSuggestions.length === 0;
    input.setAttribute("aria-expanded", String(shownSuggestions.length > 0));
    if (activeIndex >= 0 && shownSuggestions.length > 0) {
      input.setAttribute("aria-activedescendant", `${baseId}-option-${activeIndex}`);
    } else {
      input.removeAttribute("aria-activedescendant");
    }
    placeList();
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
    suggestionList.classList.remove("is-above");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  // Sends a name: the suggestion at suggestionIndex, or (when it is -1) the
  // best match for the typed text, worked out once the entries are in.
  // While busy (setBusy) nothing is sent: onBusy is told instead.
  async function send(suggestionIndex) {
    if (isDisabled) {
      return;
    }
    if (isBusy) {
      if (typeof options.onBusy === "function") {
        options.onBusy();
      }
      return;
    }
    const typed = input.value;
    if (suggestionIndex >= 0 && suggestionIndex < shownSuggestions.length) {
      const chosenName = shownSuggestions[suggestionIndex].name;
      closeList();
      options.onSend(chosenName, typed, { isStrong: true, isHighlighted: true });
      return;
    }
    if (!typed.trim()) {
      closeList();
      options.onSend("", typed, { isStrong: false, isHighlighted: false });
      return;
    }
    const sendingVersion = sourceVersion;
    const loadedEntries = await loadEntries();
    if (!isAlive || isDisabled || sendingVersion !== sourceVersion) {
      return;
    }
    if (isBusy) {
      if (typeof options.onBusy === "function") {
        options.onBusy();
      }
      return;
    }
    const result = options.resolve(loadedEntries, typed);
    let resolvedName = "";
    let isStrong = false;
    if (result !== null && result !== undefined && result.name) {
      resolvedName = result.name;
      isStrong = result.isStrong === true;
    }
    closeList();
    options.onSend(resolvedName, typed, { isStrong: isStrong, isHighlighted: false });
  }

  // Whether motion should be kept still: the player's system setting, or the
  // site's background setting "off" (see js/settings.js).
  function isMotionReduced() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return true;
    }
    return document.documentElement.getAttribute("data-motion") === "off";
  }

  // Adds a class to the form for a while, then takes it off again. Adding it
  // again restarts it (its animation plays from the start).
  function flagFor(className, milliseconds) {
    if (feedbackTimers.has(className)) {
      clearTimeout(feedbackTimers.get(className));
    }
    form.classList.remove(className);
    // Reading the layout between remove and add restarts a CSS animation.
    if (form.offsetWidth >= 0) {
      form.classList.add(className);
    }
    const timer = setTimeout(() => {
      feedbackTimers.delete(className);
      form.classList.remove(className);
    }, milliseconds);
    feedbackTimers.set(className, timer);
  }

  // Enter, or the Send button.
  function onSubmit(event) {
    event.preventDefault();
    send(activeIndex);
  }

  // Typing redraws the suggestions; nothing is highlighted until an arrow key.
  function onInput() {
    activeIndex = -1;
    if (entries === null) {
      loadEntries();
    }
    paintList();
  }

  // Arrow keys move through the suggestions, wrapping round; Escape closes
  // them, and empties the box when they are already closed.
  function onKeyDown(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (shownSuggestions.length === 0) {
        paintList();
      }
      if (shownSuggestions.length === 0) {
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
    } else if (event.key === "Escape") {
      if (shownSuggestions.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        closeList();
      } else if (input.value) {
        event.preventDefault();
        event.stopPropagation();
        input.value = "";
      }
    } else if (event.key === "Tab") {
      closeList();
    }
  }

  // A click in an empty box that already has the focus opens its list again.
  function onInputClick() {
    if (shouldSuggestWhenEmpty && shownSuggestions.length === 0) {
      paintList();
    }
  }

  // A press on an option keeps the focus in the box (the click sends it).
  function onListMouseDown(event) {
    if (event.target.closest("[data-option-index]")) {
      event.preventDefault();
    }
  }

  // A click or tap on an option sends it, the same as Enter.
  function onListClick(event) {
    const option = event.target.closest("[data-option-index]");
    if (!option) {
      return;
    }
    send(Number(option.dataset.optionIndex));
    input.focus({ preventScroll: true });
  }

  // Leaving the box closes the list (after a moment, so a click on an option
  // lands first).
  function onBlur() {
    setTimeout(() => {
      if (isAlive && document.activeElement !== input) {
        closeList();
      }
    }, 150);
  }

  // The keyboard opening or the page scrolling changes the room the list has.
  function onViewportChange() {
    placeList();
  }

  form.addEventListener("submit", onSubmit);
  input.addEventListener("input", onInput);
  input.addEventListener("keydown", onKeyDown);
  input.addEventListener("blur", onBlur);
  input.addEventListener("focus", paintList);
  input.addEventListener("click", onInputClick);
  suggestionList.addEventListener("mousedown", onListMouseDown);
  suggestionList.addEventListener("click", onListClick);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onViewportChange);
    window.visualViewport.addEventListener("scroll", onViewportChange);
  }
  window.addEventListener("resize", onViewportChange);

  return {
    // Puts the focus in the box without scrolling the page.
    focus() {
      input.focus({ preventScroll: true });
    },
    // Empties the box and closes the list.
    clear() {
      input.value = "";
      closeList();
    },
    // Turns the box and its button off (true) or on (false).
    setDisabled(shouldDisable) {
      isDisabled = Boolean(shouldDisable);
      input.disabled = isDisabled;
      sendButton.disabled = isDisabled;
      if (isDisabled) {
        closeList();
      }
    },
    // What is in the box now.
    typedText() {
      return input.value;
    },
    // The <input> itself: it is never replaced while the box is mounted.
    input: input,
    // Swaps the list to suggest from (the next prompt), and the placeholder.
    // The list closes; the input, its text and its focus are left alone (the
    // page clears the text itself when it wants to).
    setSource(source) {
      sourceVersion = sourceVersion + 1;
      if (source && typeof source.loadEntries === "function") {
        sourceLoader = source.loadEntries;
      }
      if (source && typeof source.placeholder === "string" && source.placeholder !== "") {
        input.placeholder = source.placeholder;
      }
      entries = null;
      entriesPromise = null;
      closeList();
      loadEntries();
    },
    // While busy, Enter and Send call onBusy() and send nothing.
    setBusy(shouldBeBusy) {
      isBusy = Boolean(shouldBeBusy);
      form.classList.toggle("is-busy", isBusy);
      if (isBusy) {
        closeList();
      }
    },
    // Opens the list for the typed text with `name` highlighted. Returns
    // whether the list holds it.
    highlight(name) {
      if (entries === null || !input.value.trim()) {
        return false;
      }
      let suggestions = options.suggest(entries, input.value);
      if (!Array.isArray(suggestions)) {
        suggestions = [];
      }
      const foundIndex = suggestions.findIndex((suggestion) => {
        return suggestion.name === name;
      });
      if (foundIndex < 0) {
        return false;
      }
      activeIndex = foundIndex;
      paintList();
      return true;
    },
    // A name that does not fit ("wrong") or that matches nothing
    // ("unknown"): an error border for a second, and a shake (smaller for
    // "unknown") unless motion is reduced.
    shake(kind) {
      flagFor("is-error", 1000);
      if (isMotionReduced()) {
        return;
      }
      if (kind === "unknown") {
        flagFor("is-shake-small", 320);
      } else {
        flagFor("is-shake", 320);
      }
    },
    // A name that fits: the border flashes the brand colour once.
    flashFit() {
      flagFor("is-fit", 700);
    },
    // Selects the typed text, so typing replaces it and the arrow keys can
    // fix a typo.
    selectAll() {
      input.select();
    },
    // Takes the box down and stops listening.
    destroy() {
      isAlive = false;
      for (const timer of feedbackTimers.values()) {
        clearTimeout(timer);
      }
      feedbackTimers.clear();
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", onViewportChange);
        window.visualViewport.removeEventListener("scroll", onViewportChange);
      }
      window.removeEventListener("resize", onViewportChange);
      element.innerHTML = "";
    },
  };
}
