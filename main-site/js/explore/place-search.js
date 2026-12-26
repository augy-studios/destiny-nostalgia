// The search over a list of places: the matching, and the field that narrows the
// list as somebody types. The first page of Explore (picker.js) and the menu on a
// map (map-view.js) use it.
//
// It knows nothing about Explore itself: any list of links will do whose rows carry
// data-place with the place's id, for places with a name and a place, so Fishing's
// ponds fit as well.
//
// It only ever looks through the places it is given. Whoever makes the list decides
// what is in it, so a place that is left out there can't be found here either, and
// the words for "nothing found" are the same for all.

import { escapeHtml } from "../ui.js";

// How long after the last letter the number of matches is read out.
const ANNOUNCE_MILLISECONDS = 500;
// A piece from the middle of a word only counts from this many letters on: "yards"
// finds the Mothyards, but short names like "RoN" aren't found in the middle of
// everything.
const LEAST_INSIDE_LETTERS = 4;
// The room left under an open list above the keyboard on the screen.
const GAP_BELOW = 8;
// With less room than this above the keyboard, the page moves up. The list never
// gets lower than LEAST_HEIGHT.
const COMFORTABLE_HEIGHT = 300;
const LEAST_HEIGHT = 110;

/* ---------- the matching ---------- */

// The words of a text without capitals, accents and punctuation: "Savathûn's
// Throne World" gives ["savathuns", "throne", "world"].
export function plainWords(text) {
  const plain = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’‘`]/g, "");
  return plain.split(/[^\p{L}\p{N}]+/u).filter((word) => {
    return word !== "";
  });
}

// The words somebody typed that have to be found. "The" says nothing about a place.
function wantedWords(query) {
  return plainWords(query).filter((word) => {
    return word !== "the";
  });
}

// Whether one typed word is in a text, given as its plain words: at the start of a
// word, also across a missing space ("throneworld"), or inside one.
function isWordIn(wanted, words) {
  for (let index = 0; index < words.length; index += 1) {
    if (words.slice(index).join("").startsWith(wanted)) {
      return true;
    }
    if (wanted.length >= LEAST_INSIDE_LETTERS && words[index].includes(wanted)) {
      return true;
    }
  }
  return false;
}

// Everything a place can be found by, each text as its plain words.
function textsOf(place) {
  const texts = [place.name, place.sentenceName, place.place, place.shortName];
  if (Array.isArray(place.searchWords)) {
    texts.push(...place.searchWords);
  }
  return texts.filter((text) => {
    return typeof text === "string";
  }).map(plainWords);
}

// Whether each of the words typed is somewhere in one text.
function areAllIn(wanted, words) {
  return wanted.every((word) => {
    return isWordIn(word, words);
  });
}

// The places that fit what was typed, in the order they came in: each word has to be
// somewhere in the place's texts. Places that have them all in one text push out
// those that only have them here and there: "last city" is the Last City, not a place
// from the Last Wish raid in the Dreaming City. Nothing typed gives all of them.
export function findPlaces(places, query) {
  const wanted = wantedWords(query);
  if (wanted.length === 0) {
    return [...places];
  }
  const closest = places.filter((place) => {
    return textsOf(place).some((words) => {
      return areAllIn(wanted, words);
    });
  });
  if (closest.length > 0) {
    return closest;
  }
  return places.filter((place) => {
    const texts = textsOf(place);
    return wanted.every((word) => {
      return texts.some((words) => {
        return isWordIn(word, words);
      });
    });
  });
}

/* ---------- the field ---------- */

// The markup of the field. `listId` is the id of the list it narrows. The line for
// "nothing found" comes from emptyHtml(), so that it can stand where the list is.
export function placeSearchHtml(listId) {
  return `
    <div class="place-search" role="search">
      <span class="place-search-icon" data-icon="search"></span>
      <input class="field place-search-field" type="search" placeholder="Find a place" aria-label="Find a place" aria-controls="${escapeHtml(listId)}" enterkeyhint="go" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
      <button class="place-search-clear" type="button" aria-label="Clear the search" title="Clear the search" data-search-clear hidden><span data-icon="close"></span></button>
      <p class="visually-hidden" role="status" data-search-news></p>
    </div>`;
}

// The line that shows instead of the list when nothing fits.
export function placeSearchEmptyHtml() {
  return `<p class="place-search-empty" data-search-empty hidden><span>No place like that here. Try a shorter word?</span> <button class="place-search-reset" type="button" data-search-clear>Show them all</button></p>`;
}

// How many places fit, for screen readers.
function countWords(count) {
  if (count === 0) {
    return "No place like that here.";
  }
  if (count === 1) {
    return "1 place found.";
  }
  return `${count} places found.`;
}

// Makes the field work. `element` holds the field, the empty line and the list.
//   list          the element with the rows; its rows may be drawn anew at any time
//   getPlaces()   the places that are in the list now
//   hasListKeys   whether arrow up and down go along the list, and letters typed
//                 there go on in the field. Not for a page that scrolls with the arrows
//   onChange(isSearching)   called after the list was narrowed or came back whole
// Returns { focus(), clear(), destroy() }. clear() is quiet: it is for closing.
export function createPlaceSearch(element, { list, getPlaces, hasListKeys, onChange }) {
  const field = element.querySelector(".place-search-field");
  const clearButton = element.querySelector(".place-search-clear");
  const emptyLine = element.querySelector("[data-search-empty]");
  const news = element.querySelector("[data-search-news]");
  let newsTimer = null;
  // Whether a key may still be held down from before the field got the cursor.
  let isKeyLeftOver = false;

  // The links of the places that show, from top to bottom.
  function shownLinks() {
    return [...list.querySelectorAll("[data-place]:not([hidden]) a")];
  }

  // Says how many places there are, once the typing has stopped for a moment.
  function announceSoon(text) {
    window.clearTimeout(newsTimer);
    news.textContent = "";
    newsTimer = window.setTimeout(function announceNow() {
      news.textContent = text;
    }, ANNOUNCE_MILLISECONDS);
  }

  // Shows only the rows that fit what is typed. Returns how many there are.
  function narrow() {
    const found = new Set(findPlaces(getPlaces(), field.value).map((place) => {
      return place.id;
    }));
    // Counted by the rows, so that what is said is what shows.
    let count = 0;
    for (const row of list.querySelectorAll("[data-place]")) {
      row.hidden = !found.has(row.dataset.place);
      if (!row.hidden) {
        count += 1;
      }
    }
    clearButton.hidden = field.value === "";
    emptyLine.hidden = count > 0;
    onChange(field.value.trim() !== "");
    return count;
  }

  function handleInput() {
    const count = narrow();
    if (field.value.trim() === "") {
      announceSoon("Showing all places.");
    } else {
      announceSoon(countWords(count));
    }
  }

  // Empties the field and brings the whole list back, without a word.
  function clear() {
    window.clearTimeout(newsTimer);
    news.textContent = "";
    if (field.value !== "") {
      field.value = "";
      narrow();
    }
  }

  // The same for somebody who goes on searching.
  function clearAndGoOn() {
    clear();
    field.focus({ preventScroll: true });
    announceSoon("Showing all places.");
  }

  // A key in the field that means something here. Returns whether it did.
  function useFieldKey(event) {
    if (event.key === "Enter") {
      const links = shownLinks();
      // A key that is held down must not open what comes next.
      if (field.value.trim() !== "" && links.length > 0 && !event.repeat) {
        links[0].click();
      }
      return true;
    }
    if (event.key === "ArrowDown") {
      const links = shownLinks();
      if (links.length > 0) {
        links[0].focus();
      }
      return true;
    }
    return false;
  }

  // The same for a key pressed on a place in the list.
  function useListKey(event) {
    const links = shownLinks();
    const index = links.indexOf(event.target);
    if (index === -1) {
      return false;
    }
    if (event.key === "ArrowDown") {
      if (index + 1 < links.length) {
        links[index + 1].focus();
      }
      return true;
    }
    if (event.key === "ArrowUp") {
      if (index === 0) {
        field.focus({ preventScroll: true });
      } else {
        links[index - 1].focus();
      }
      return true;
    }
    return false;
  }

  function handleKeyDown(event) {
    // Whoever holds W to fly and opens the menu doesn't want "wwww" in the field.
    if (isKeyLeftOver && event.repeat) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    isKeyLeftOver = false;
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (event.key === "Escape") {
      // The first press only clears. The next one is for whatever is around this.
      if (field.value !== "") {
        event.preventDefault();
        event.stopPropagation();
        clearAndGoOn();
      }
      return;
    }
    let isUsed = false;
    if (event.target === field) {
      isUsed = useFieldKey(event);
    } else if (hasListKeys && list.contains(event.target)) {
      isUsed = useListKey(event);
      if (!isUsed && event.key.length === 1 && event.key !== " ") {
        // Whoever goes on typing means the search. The letter lands in the field,
        // since the browser only writes it after this.
        field.focus({ preventScroll: true });
        event.stopPropagation();
      }
    }
    if (isUsed) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function handleClick(event) {
    if (event.target.closest("[data-search-clear]") !== null) {
      clearAndGoOn();
    }
  }

  field.addEventListener("input", handleInput);
  element.addEventListener("keydown", handleKeyDown);
  element.addEventListener("click", handleClick);

  return {
    focus() {
      isKeyLeftOver = true;
      field.focus({ preventScroll: true });
    },
    clear,
    destroy() {
      window.clearTimeout(newsTimer);
      field.removeEventListener("input", handleInput);
      element.removeEventListener("keydown", handleKeyDown);
      element.removeEventListener("click", handleClick);
    },
  };
}

/* ---------- above the keyboard on the screen ---------- */

// Keeps an open menu with a search above a phone's keyboard, which lies over the page
// without making it smaller. Where hardly anything would be left of the menu (a phone
// held sideways), the page moves up as well, and back again afterwards.
// Returns { start(), refit(), stop() }, for when the menu opens, changes and closes.
export function createKeyboardGuard(menu) {
  const viewport = window.visualViewport;
  let isWatching = false;
  // How far the page was moved, so that it can go back.
  let movedBy = 0;

  function fit(event) {
    menu.style.maxHeight = "";
    // Without a keyboard, or when somebody has zoomed in, the menu is as the CSS says.
    if (viewport.scale > 1.05 || document.documentElement.clientHeight - viewport.height < 100) {
      return;
    }
    const visibleBottom = viewport.offsetTop + viewport.height;
    let top = menu.getBoundingClientRect().top;
    // Not while the browser itself, or the player, moves the view.
    const mayMove = event === undefined || event.type !== "scroll";
    if (mayMove && visibleBottom - top < COMFORTABLE_HEIGHT && menu.contains(document.activeElement)) {
      const before = window.scrollY;
      window.scrollBy({ top: top - viewport.offsetTop - GAP_BELOW, behavior: "instant" });
      movedBy += window.scrollY - before;
      top = menu.getBoundingClientRect().top;
    }
    const room = Math.max(LEAST_HEIGHT, visibleBottom - top - GAP_BELOW);
    if (menu.getBoundingClientRect().height > room) {
      menu.style.maxHeight = `${Math.floor(room)}px`;
    }
  }

  return {
    start() {
      // Old browsers don't tell.
      if (isWatching || viewport === undefined || viewport === null) {
        return;
      }
      isWatching = true;
      viewport.addEventListener("resize", fit);
      viewport.addEventListener("scroll", fit);
    },
    // Needed again when the menu's contents have changed its height.
    refit() {
      if (isWatching) {
        fit();
      }
    },
    stop() {
      if (!isWatching) {
        return;
      }
      isWatching = false;
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      menu.style.maxHeight = "";
      if (movedBy !== 0) {
        window.scrollBy({ top: -movedBy, behavior: "instant" });
        movedBy = 0;
      }
    },
  };
}
