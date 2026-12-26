// The first page of Explore, at /games/explore: a card for every open map with
// how many people are there, the colour of your orb, and how it works. Also the
// two pieces the map's own menu shares with it: the colour buttons and the
// points about flying.

import { releasePictures, showPictures } from "../image-blob.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { COLOURS, readColour } from "./colours.js";
import { exploreOptions } from "./options.js";
import { createPlaceSearch, placeSearchEmptyHtml, placeSearchHtml } from "./place-search.js";
import { mapPicture, mapsToShow } from "./places.js";

// How to fly, for a player with a keyboard and mouse and for one with fingers.
const KEY_POINTS = [
  "Drag to look around. W A S D or the arrow keys to fly.",
  "Space goes up, C goes down.",
  "Hold Shift to race. Scroll, or press + and -, to change your speed.",
  "Where there's water, dip in and you'll leave a wake.",
  "Fly as far out as you like. R brings you back to the start.",
  "P saves a screenshot, T opens the chat.",
];
const TOUCH_POINTS = [
  "Left thumb to fly, drag anywhere else to look.",
  "Push your thumb past the ring to race.",
  "The 1x button takes you up to 3x speed.",
  "Use the up and down buttons to climb and dive.",
  "Where there's water, dip in and you'll leave a wake.",
  "Fly as far out as you like. The home button brings you back to the start.",
  "The camera saves a screenshot, the speech bubble opens the chat.",
];

// Whether the player's main way in is a finger.
export function isTouchFirst() {
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}

// The points about flying, as list items.
export function flyingPointsHtml() {
  let points = KEY_POINTS;
  if (isTouchFirst()) {
    points = TOUCH_POINTS;
  }
  return points.map((point) => {
    return `<li>${escapeHtml(point)}</li>`;
  }).join("");
}

// The seven colours an orb can have, as round radio buttons with their names.
// `name` is the group's name on the page.
export function orbChoiceHtml(name) {
  const choices = COLOURS.map((colour, index) => {
    return `
      <label class="explore-colour">
        <input type="radio" name="${escapeHtml(name)}" value="${index}">
        <span class="explore-colour-dot" style="background: ${colour.swatch}"></span>
        <span class="explore-colour-name">${escapeHtml(colour.name)}</span>
      </label>`;
  });
  return `<legend class="explore-colours-title">Your orb</legend><div class="explore-colour-row">${choices.join("")}</div>`;
}

// Ticks the saved colour in `element` (which holds orbChoiceHtml).
export function showOrbChoice(element) {
  const colour = readColour(exploreOptions.get().colour);
  for (const radio of element.querySelectorAll(".explore-colour input")) {
    radio.checked = Number(radio.value) === colour;
  }
}

// Ticks the saved colour, and saves a new one as it is picked. onPick(index) is
// called after that.
export function followOrbChoice(element, onPick) {
  showOrbChoice(element);
  element.addEventListener("change", function onChange(event) {
    if (event.target.closest(".explore-colour") === null) {
      return;
    }
    const colour = readColour(Number(event.target.value));
    exploreOptions.set({ colour });
    onPick(colour);
  });
}

// How many people are on a map, for its card. countAt is null while nobody can
// tell; hasFailed then says that it was tried without luck.
function headcountWords(countAt, hasFailed, mapId) {
  if (countAt === null) {
    if (hasFailed) {
      return "Can't see who's here right now";
    }
    return "Checking who's here...";
  }
  const count = countAt(mapId);
  if (count === 0) {
    return "Nobody's here yet";
  }
  if (count === 1) {
    return "1 Guardian exploring here";
  }
  return `${count} Guardians exploring here`;
}

// The small tag beside the name of a place that had to be found.
export function secretTagHtml(map) {
  if (map.isSecret === true) {
    return ` <span class="explore-secret-tag">Secret</span>`;
  }
  return "";
}

// The card of one map.
function cardHtml(map) {
  return `
    <li data-place="${escapeHtml(map.id)}">
      <a class="fishing-pond-card glass" href="/games/explore/${escapeHtml(map.id)}">
        <span class="fishing-pond-art"><img data-picture="${escapeHtml(mapPicture(map))}" alt="" width="960" height="540" decoding="async"></span>
        <span class="fishing-pond-info">
          <span class="fishing-pond-title">${escapeHtml(map.name)}${secretTagHtml(map)}</span>
          <span class="fishing-pond-place">${escapeHtml(map.place)}</span>
          <span class="explore-card-line">${escapeHtml(map.line)}</span>
          <span class="fishing-pond-headcount" data-headcount="${escapeHtml(map.id)}"></span>
        </span>
      </a>
    </li>`;
}

// Makes the picker in `element`. Returns { show(), hide(), isShown(),
// focusTitle(), refreshOptions(), setCounts(countAt, hasFailed), destroy() }.
export function createPicker(element) {
  let lastCountAt = null;
  let hasLastFailed = false;
  // The search over the cards, while they are drawn.
  let placeSearch = null;

  // Lets go of the search before the cards are drawn again or taken away.
  function dropSearch() {
    if (placeSearch !== null) {
      placeSearch.destroy();
      placeSearch = null;
    }
  }

  function setCounts(countAt, hasFailed) {
    lastCountAt = countAt;
    hasLastFailed = hasFailed;
    for (const line of element.querySelectorAll("[data-headcount]")) {
      line.textContent = headcountWords(countAt, hasFailed, line.getAttribute("data-headcount"));
    }
  }

  function show() {
    const maps = mapsToShow(exploreOptions.get().hasFoundSecret);
    dropSearch();
    releasePictures(element);
    element.innerHTML = `
      <div class="fishing-picker-inner stack">
        <header class="page-head">
          <div>
            <p class="section-label">Games</p>
            <h1 class="page-title fishing-title" tabindex="-1"><span class="explore-title-orb" aria-hidden="true"></span><span>Explore</span></h1>
          </div>
          <a class="btn btn-outline small" href="/games">Back to games</a>
        </header>
        <p class="page-sub">Pick a place, turn into a tiny glowing orb and float about. Chat with whoever's there, or <a href="/party?game=explore">bring your party</a>.</p>
        <div class="explore-places">
          ${placeSearchHtml("explorePlaces")}
          <ul class="fishing-pond-cards" id="explorePlaces" aria-label="Places">${maps.map(cardHtml).join("")}</ul>
          ${placeSearchEmptyHtml()}
        </div>
        <fieldset class="explore-colours card glass">${orbChoiceHtml("exploreColour")}</fieldset>
        <section class="fishing-how card glass" aria-labelledby="exploreHowTitle">
          <h2 class="fishing-block-title" id="exploreHowTitle">How it works</h2>
          <ul class="fishing-how-list">${flyingPointsHtml()}</ul>
        </section>
      </div>`;
    hydrateIcons(element);
    showPictures(element);
    placeSearch = createPlaceSearch(element.querySelector(".explore-places"), {
      list: element.querySelector(".fishing-pond-cards"),
      getPlaces: function getPlaces() {
        return maps;
      },
      hasListKeys: false,
      onChange: function onSearchChange() {},
    });
    followOrbChoice(element.querySelector(".explore-colours"), function onPick() {});
    setCounts(lastCountAt, hasLastFailed);
    element.hidden = false;
  }

  // Hides it, and forgets the numbers: by the next time they may be long gone.
  function hide() {
    element.hidden = true;
    lastCountAt = null;
    hasLastFailed = false;
  }

  return {
    show,
    hide,
    setCounts,
    isShown() {
      return !element.hidden;
    },
    // For screen readers, after the address changed.
    focusTitle() {
      element.querySelector(".page-title").focus({ preventScroll: true });
    },
    // The colour was changed in another tab.
    refreshOptions() {
      if (!element.hidden) {
        showOrbChoice(element);
      }
    },
    destroy() {
      dropSearch();
      releasePictures(element);
      element.innerHTML = "";
    },
  };
}
