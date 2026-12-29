// The fishing journal page (/games/fishing/journal): progress for the whole
// game, the badges, and a grid with one card for each fish. A fish
// that has not been caught shows as a dark shape with "???". Cards open a
// detail panel. The pictures are small 3D renders made on demand, loaded
// lazily as the cards scroll into view, with a drawn fish as the fallback.

import { FISH, RARITIES, canCatchFish, fishById, hasVexWeather, isIndoorPond, isOpenPond, isUndergroundPond, openPonds, pondById, rarityById } from "./fish-data.js";
import { isLargeWeight } from "./rules.js";
import { fishGlyphMarkup, formatWeight } from "./pond-view.js";
import { escapeHtml } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";

// How the journal describes the weather a fish was first caught in.
const FIRST_WEATHER_WORDS = {
  clear: "Clear skies",
  rain: "In the rain",
  storm: "In a thunderstorm",
};
// The same where the rain is Vex milk and the storms are electric.
const FIRST_WEATHER_WORDS_VEX = {
  clear: "Clear skies",
  rain: "In dripping Vex milk",
  storm: "In an electric storm",
};

// The journal's words for the weather ("clear", "rain" or "storm") a fish was
// first caught in at a pond, or undefined for a weather it doesn't know
// and indoors, where there is none.
export function firstWeatherText(weather, pondId) {
  if (isIndoorPond(pondId)) {
    return undefined;
  }
  if (weather === "clear" && isUndergroundPond(pondId)) {
    return "Clear and calm";
  }
  if (hasVexWeather(pondId)) {
    return FIRST_WEATHER_WORDS_VEX[weather];
  }
  return FIRST_WEATHER_WORDS[weather];
}

// How hard the real fish behind one of our own is to catch, by catchDifficulty.
const CATCH_WORDS = ["", "Easy to catch", "Takes some know-how", "Hard to catch", "Catch of a lifetime"];

// The colour of the silhouette glyph for a fish not caught yet.
const SILHOUETTE_COLOUR = "#10161a";
// The thumbnail size in pixels for a card and for the detail panel.
const CARD_PICTURE_WIDTH = 192;

// Turns a caught time (milliseconds since 1970) into a short local date.
function formatDate(milliseconds) {
  return new Date(milliseconds).toLocaleDateString();
}

// Names the ponds a fish lives in, such as "EDZ, Nessus", or "Every pond". Closed
// ponds are left out, unless the fish lives nowhere else.
function pondNames(fish) {
  const isEverywhere = openPonds().every((pond) => {
    return fish.ponds.includes(pond.id);
  });
  if (isEverywhere) {
    return "Every pond";
  }
  const names = [];
  for (const pondId of fish.ponds) {
    const pond = pondById(pondId);
    if (pond !== null && (isOpenPond(pondId) || !canCatchFish(fish))) {
      names.push(pond.shortName);
    }
  }
  return names.join(", ");
}

// Builds the journal page inside `element`. options: journal (the journal
// object), threeUrl (where Three.js lives, handed to the thumbnail
// renderer), getThumbnails() (optional: resolves with a shared thumbnail
// renderer or null; without it the page makes and disposes its own).
// Returns { show, hide, destroy }.
export function createJournalView(element, { journal, threeUrl, getThumbnails }) {
  let isShown = false;
  let isDestroyed = false;
  let activeTab = "all";
  let selectedFishId = null;
  let unsubscribeJournal = null;
  let observer = null;
  let ownRenderer = null;
  let ownRendererPromise = null;
  // Thumbnail jobs run one after another, so the offscreen renderer is
  // never asked for two pictures at once.
  let queue = Promise.resolve();

  // Gives back the thumbnail renderer (shared or our own), or null.
  function findRenderer() {
    if (typeof getThumbnails === "function") {
      return Promise.resolve(getThumbnails());
    }
    if (ownRendererPromise === null) {
      ownRendererPromise = makeOwnRenderer();
    }
    return ownRendererPromise;
  }

  // Makes our own renderer; resolves null when 3D pictures are not possible.
  async function makeOwnRenderer() {
    try {
      const thumbnails = await import("./fish-thumbnails.js");
      ownRenderer = await thumbnails.createThumbnailRenderer({ threeUrl: threeUrl, width: CARD_PICTURE_WIDTH, height: 120 });
      return ownRenderer;
    } catch (error) {
      console.warn("[fishing] fish pictures could not start; showing drawn fish", error);
      return null;
    }
  }

  // Fills one picture holder with the 3D thumbnail of its fish.
  function loadPicture(holder) {
    if (holder.dataset.loaded === "yes") {
      return;
    }
    holder.dataset.loaded = "yes";
    const fishId = holder.dataset.fish;
    const isSilhouette = holder.dataset.silhouette === "yes";
    queue = queue.then(async function renderPicture() {
      if (isDestroyed || !holder.isConnected) {
        return;
      }
      let url = null;
      try {
        const renderer = await findRenderer();
        if (renderer !== null && renderer !== undefined) {
          url = await renderer.render(fishId, { isSilhouette: isSilhouette });
        }
      } catch (error) {
        url = null;
      }
      if (url !== null && holder.isConnected) {
        holder.innerHTML = `<img src="${escapeHtml(url)}" alt="" width="${CARD_PICTURE_WIDTH}" height="120" loading="lazy">`;
      }
    });
  }

  // Starts loading the pictures inside `scope`: when they scroll into view,
  // or all at once where the browser has no IntersectionObserver.
  function watchPictures(scope) {
    const holders = scope.querySelectorAll(".fishing-thumb[data-fish]");
    if (observer !== null) {
      observer.disconnect();
      observer = null;
    }
    if (typeof IntersectionObserver === "undefined") {
      for (const holder of holders) {
        loadPicture(holder);
      }
      return;
    }
    observer = new IntersectionObserver(function onIntersect(entries) {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          loadPicture(entry.target);
        }
      }
    }, { rootMargin: "120px" });
    for (const holder of holders) {
      observer.observe(holder);
    }
  }

  // The picture holder markup for one fish: a drawn fish now, the 3D
  // picture once it has loaded.
  function pictureMarkup(fish, isCaught) {
    const rarity = rarityById(fish.rarity);
    let colour = SILHOUETTE_COLOUR;
    let silhouette = "yes";
    if (isCaught) {
      colour = rarity.glow;
      silhouette = "no";
    }
    return `<span class="fishing-thumb" data-fish="${escapeHtml(fish.id)}" data-silhouette="${silhouette}">${fishGlyphMarkup(colour)}</span>`;
  }

  // One progress bar with a label such as "EDZ  5 of 17".
  function progressMarkup(label, found, total) {
    return `<div class="fishing-progress-row"><span class="fishing-progress-label">${escapeHtml(label)}</span><progress class="fishing-progress" max="${total}" value="${found}" aria-label="${escapeHtml(label)}: ${found} of ${total}"></progress><span class="fishing-progress-count">${found} of ${total}</span></div>`;
  }

  // The header: picture, title and the big numbers.
  function headerMarkup(summary) {
    return `
      <header class="fishing-journal-head">
        <img class="fishing-journal-ghost" data-picture="/images/fishing/ghost-angler.webp" alt="" width="96" height="96">
        <div class="fishing-journal-title">
          <p class="section-label">Fishing</p>
          <h1 class="page-title" tabindex="-1">Your fish journal</h1>
          <p class="muted">Every catch lands here, even if you close the tab mid-flop.</p>
        </div>
        <a class="btn btn-outline small" href="/games/fishing">Back to the ponds</a>
      </header>
      <dl class="fishing-stats">
        <div><dt>Fish found</dt><dd>${summary.speciesCaught} of ${summary.speciesTotal}</dd></div>
        <div><dt>Total catches</dt><dd>${summary.totalCount}</dd></div>
        <div><dt>Large fish</dt><dd>${summary.largeCount}</dd></div>
        <div><dt>Perfect Catches</dt><dd>${summary.perfectCount}</dd></div>
      </dl>`;
  }

  // The progress bars per pond and per rarity.
  function progressSectionMarkup(summary) {
    let pondRows = "";
    for (const pond of openPonds()) {
      const progress = summary.ponds[pond.id];
      pondRows = pondRows + progressMarkup(pond.shortName, progress.found, progress.total);
    }
    let rarityRows = "";
    for (const rarity of RARITIES) {
      const progress = summary.rarities[rarity.id];
      rarityRows = rarityRows + progressMarkup(rarity.name, progress.found, progress.total);
    }
    return `
      <section class="fishing-journal-block" aria-labelledby="fishingProgressTitle">
        <h2 class="fishing-block-title" id="fishingProgressTitle">Progress</h2>
        <div class="fishing-progress-grid">
          <div><h3 class="fishing-block-sub">By pond</h3>${pondRows}<p class="muted fishing-small">Ponds count their everyday fish; Exotics show as a gold star.</p></div>
          <div><h3 class="fishing-block-sub">By rarity</h3>${rarityRows}</div>
        </div>
      </section>`;
  }

  // The badge list.
  function badgeSectionMarkup() {
    let items = "";
    for (const badge of journal.badges()) {
      let stepText = String(badge.progress) + " of " + String(badge.goal);
      let doneClass = "";
      if (badge.isDone) {
        stepText = "Done";
        doneClass = " is-done";
      }
      let stepsText = "";
      if (badge.stepCount > 1) {
        stepsText = ` <span class="fishing-small muted">(step ${Math.min(badge.stepIndex + 1, badge.stepCount)} of ${badge.stepCount})</span>`;
      }
      items = items + `
        <li class="fishing-badge${doneClass}">
          <p class="fishing-badge-title">${escapeHtml(badge.title)}</p>
          <p class="fishing-small muted">${escapeHtml(badge.description)}</p>
          <progress class="fishing-progress" max="${badge.goal}" value="${badge.progress}" aria-label="${escapeHtml(badge.title)}: ${escapeHtml(stepText)}"></progress>
          <p class="fishing-small">${escapeHtml(stepText)}${stepsText}</p>
        </li>`;
    }
    return `
      <section class="fishing-journal-block" aria-labelledby="fishingBadgesTitle">
        <h2 class="fishing-block-title" id="fishingBadgesTitle">Badges</h2>
        <ul class="fishing-badges">${items}</ul>
      </section>`;
  }

  // True when a fish shows on the current tab. Exotics you have not caught
  // yet only show on the All tab, so their pond stays a surprise.
  function isOnTab(fish) {
    if (!journal.isListed(fish)) {
      return false;
    }
    if (activeTab === "all") {
      return true;
    }
    if (!fish.ponds.includes(activeTab)) {
      return false;
    }
    if (fish.rarity === "exotic" && !journal.isCaught(fish.id)) {
      return false;
    }
    return true;
  }

  // The tab buttons.
  function tabsMarkup() {
    const tabs = [{ id: "all", label: "All" }];
    for (const pond of openPonds()) {
      tabs.push({ id: pond.id, label: pond.shortName });
    }
    let buttons = "";
    for (const tab of tabs) {
      let selected = "false";
      let tabIndex = "-1";
      if (tab.id === activeTab) {
        selected = "true";
        tabIndex = "0";
      }
      buttons = buttons + `<button class="fishing-tab" type="button" role="tab" id="fishingTab-${escapeHtml(tab.id)}" data-tab="${escapeHtml(tab.id)}" aria-selected="${selected}" aria-controls="fishingJournalPanel" tabindex="${tabIndex}">${escapeHtml(tab.label)}</button>`;
    }
    return `<div class="fishing-tabs" role="tablist" aria-label="Show fish from">${buttons}</div>`;
  }

  // One fish card.
  function cardMarkup(fish) {
    const rarity = rarityById(fish.rarity);
    const entry = journal.entryFor(fish.id);
    let name = "???";
    let label = "Not caught yet, " + rarity.name;
    let extra = `<span class="fishing-fish-count">Not caught yet</span>`;
    let caughtClass = "";
    if (entry !== null) {
      name = fish.name;
      caughtClass = " is-caught";
      let timesText = "caught once";
      if (entry.count !== 1) {
        timesText = "caught " + String(entry.count) + " times";
      }
      label = fish.name + ", " + rarity.name + ", " + timesText;
      extra = `<span class="fishing-fish-count">${escapeHtml(timesText.charAt(0).toUpperCase() + timesText.slice(1))}</span>`;
    }
    let pressed = "false";
    if (fish.id === selectedFishId) {
      pressed = "true";
    }
    return `
      <li>
        <button class="fishing-fish-card${caughtClass}" type="button" data-fish="${escapeHtml(fish.id)}" data-rarity="${escapeHtml(fish.rarity)}" aria-pressed="${pressed}" aria-label="${escapeHtml(label)}" style="--rarity-colour: ${rarity.colour}; --rarity-glow: ${rarity.glow};">
          ${pictureMarkup(fish, entry !== null)}
          <span class="fishing-fish-name">${escapeHtml(name)}</span>
          <span class="fishing-fish-rarity">${escapeHtml(rarity.name)}</span>
          ${extra}
        </button>
      </li>`;
  }

  // The detail panel of the selected fish, or an empty note.
  function detailMarkup() {
    if (selectedFishId === null) {
      return "";
    }
    const fish = fishById(selectedFishId);
    if (fish === null) {
      return "";
    }
    const rarity = rarityById(fish.rarity);
    const entry = journal.entryFor(fish.id);
    let rows = "";
    let title = "???";
    let pondText = "Somewhere out there";
    if (fish.rarity !== "exotic") {
      pondText = pondNames(fish);
    }
    if (entry !== null) {
      title = fish.name;
      pondText = pondNames(fish);
      let largeTag = "";
      if (isLargeWeight(entry.heaviestKilograms)) {
        largeTag = ` <span class="fishing-tag">Large</span>`;
      }
      let timesWord = "times";
      if (entry.count === 1) {
        timesWord = "time";
      }
      rows = rows + `<div><dt>Caught</dt><dd>${entry.count} ${timesWord}</dd></div>`;
      rows = rows + `<div><dt>Heaviest</dt><dd>${escapeHtml(formatWeight(entry.heaviestKilograms))}${largeTag}</dd></div>`;
      rows = rows + `<div><dt>First caught</dt><dd>${escapeHtml(formatDate(entry.firstCaughtAt))}</dd></div>`;
      // Weather: the sky the fish was first caught under (older journals
      // don't know it, and then the row is left out).
      const firstWeather = firstWeatherText(entry.firstWeather, entry.ponds[0]);
      if (firstWeather !== undefined) {
        rows = rows + `<div><dt>Weather</dt><dd>${escapeHtml(firstWeather)}</dd></div>`;
      }
      if (entry.perfectCount > 0) {
        rows = rows + `<div><dt>Perfect Catches</dt><dd>${entry.perfectCount}</dd></div>`;
      }
      if (fish.namedAfter) {
        rows = rows + `<div><dt>Named after</dt><dd>${escapeHtml(fish.namedAfter)}</dd></div>`;
      }
      if (!fish.isFromGame) {
        rows = rows + `<div><dt>Real fish</dt><dd>${escapeHtml(fish.realFish)}</dd></div>`;
        rows = rows + `<div><dt>In real life</dt><dd>${escapeHtml(CATCH_WORDS[fish.catchDifficulty])}</dd></div>`;
      }
    } else {
      rows = rows + `<div><dt>Status</dt><dd>Not caught yet. Keep casting!</dd></div>`;
    }
    rows = `<div><dt>Rarity</dt><dd>${escapeHtml(rarity.name)}</dd></div><div><dt>Found at</dt><dd>${escapeHtml(pondText)}</dd></div>` + rows;
    let noteMarkup = "";
    if (entry !== null && !fish.isFromGame) {
      noteMarkup = `<p class="fishing-detail-note">You won't find this one in Destiny 2. We made it up.</p>`;
    } else if (entry !== null && fish.note) {
      noteMarkup = `<p class="fishing-detail-note">${escapeHtml(fish.note)}</p>`;
    }
    return `
      <div class="fishing-detail-picture" style="--rarity-colour: ${rarity.colour}; --rarity-glow: ${rarity.glow};">${pictureMarkup(fish, entry !== null)}</div>
      <div class="fishing-detail-body">
        <h3 class="fishing-detail-name" tabindex="-1">${escapeHtml(title)}</h3>
        <dl class="fishing-detail-list">${rows}</dl>
        ${noteMarkup}
        <button class="btn btn-quiet small fishing-detail-close" type="button">Close details</button>
      </div>`;
  }

  // Draws the whole page.
  function render() {
    const summary = journal.summary();
    // The fish from Destiny 2, then our own, each under its own heading.
    let gameCards = "";
    let ownCards = "";
    for (const fish of FISH) {
      if (!isOnTab(fish)) {
        continue;
      }
      if (fish.isFromGame) {
        gameCards = gameCards + cardMarkup(fish);
      } else {
        ownCards = ownCards + cardMarkup(fish);
      }
    }
    let banner = "";
    if (!journal.canSave()) {
      banner = `<div class="banner warn" role="alert"><span>Your journal can't be saved on this device right now. Catches still count while this page is open.</span></div>`;
    }
    let detailClass = "";
    let detailHidden = " hidden";
    const detail = detailMarkup();
    if (detail !== "") {
      detailHidden = "";
      detailClass = " is-open";
    }
    releasePictures(element);
    element.innerHTML = `
      <div class="fishing-journal stack">
        ${headerMarkup(summary)}
        ${banner}
        ${progressSectionMarkup(summary)}
        ${badgeSectionMarkup()}
        <section class="fishing-journal-block" aria-labelledby="fishingCardsTitle">
          <h2 class="fishing-block-title" id="fishingCardsTitle">Fish</h2>
          ${tabsMarkup()}
          <div class="fishing-detail${detailClass}" role="region" aria-label="Fish details"${detailHidden}>${detail}</div>
          <div id="fishingJournalPanel" role="tabpanel" aria-labelledby="fishingTab-${escapeHtml(activeTab)}">
            <h3 class="fishing-block-sub" id="fishingGameFishTitle">From Destiny 2</h3>
            <ul class="fishing-fish-grid" aria-labelledby="fishingGameFishTitle">${gameCards}</ul>
            <h3 class="fishing-block-sub fishing-own-title" id="fishingOwnFishTitle">Our own</h3>
            <p class="muted fishing-small">These aren't in Destiny 2. We crossed real fish with Destiny 2 weapons.</p>
            <ul class="fishing-fish-grid" aria-labelledby="fishingOwnFishTitle">${ownCards}</ul>
          </div>
        </section>
        <p class="fishing-clear-row"><button class="fishing-clear" type="button">Clear journal</button></p>
      </div>`;
    showPictures(element);
    watchPictures(element);
  }

  // Changes tab and redraws, keeping the keyboard focus on the new tab.
  function selectTab(tabId, shouldFocus) {
    activeTab = tabId;
    selectedFishId = null;
    render();
    if (shouldFocus) {
      const tabButton = element.querySelector(`.fishing-tab[data-tab="${tabId}"]`);
      if (tabButton !== null) {
        tabButton.focus();
      }
    }
  }

  // Opens (or closes, when it is already open) a fish's details.
  function toggleFish(fishId) {
    if (selectedFishId === fishId) {
      selectedFishId = null;
      render();
      const cardButton = element.querySelector(`.fishing-fish-card[data-fish="${fishId}"]`);
      if (cardButton !== null) {
        cardButton.focus();
      }
      return;
    }
    selectedFishId = fishId;
    render();
    const heading = element.querySelector(".fishing-detail-name");
    if (heading !== null) {
      heading.focus();
    }
  }

  // Moves between tabs with the arrow keys, Home and End.
  function handleTabKey(event) {
    const tabButtons = Array.from(element.querySelectorAll(".fishing-tab"));
    const current = tabButtons.indexOf(event.target);
    if (current < 0) {
      return;
    }
    let next = current;
    if (event.key === "ArrowRight") {
      next = (current + 1) % tabButtons.length;
    } else if (event.key === "ArrowLeft") {
      next = (current + tabButtons.length - 1) % tabButtons.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = tabButtons.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    selectTab(tabButtons[next].dataset.tab, true);
  }

  // One click handler for the whole page: tabs, cards, detail close, clear.
  function handleClick(event) {
    const tabButton = event.target.closest(".fishing-tab");
    if (tabButton !== null) {
      selectTab(tabButton.dataset.tab, true);
      return;
    }
    const cardButton = event.target.closest(".fishing-fish-card");
    if (cardButton !== null) {
      toggleFish(cardButton.dataset.fish);
      return;
    }
    if (event.target.closest(".fishing-detail-close") !== null) {
      toggleFish(selectedFishId);
      return;
    }
    if (event.target.closest(".fishing-clear") !== null) {
      if (window.confirm("Start your journal over? This can't be undone.")) {
        journal.clear();
        selectedFishId = null;
        render();
        const pageHeading = element.querySelector(".page-title");
        if (pageHeading !== null) {
          pageHeading.focus();
        }
      }
    }
  }

  // The journal changed (a catch, or another tab): redraw if we are showing.
  function handleJournalChange() {
    if (isShown && !isDestroyed) {
      const active = document.activeElement;
      let selector = "";
      if (active !== null && element.contains(active)) {
        if (active.dataset.tab !== undefined) {
          selector = `.fishing-tab[data-tab="${active.dataset.tab}"]`;
        } else if (active.dataset.fish !== undefined && active.classList.contains("fishing-fish-card")) {
          selector = `.fishing-fish-card[data-fish="${active.dataset.fish}"]`;
        }
      }
      render();
      if (selector !== "") {
        const again = element.querySelector(selector);
        if (again !== null) {
          again.focus();
        }
      }
    }
  }

  // Shows the page and draws it fresh.
  function show() {
    if (isDestroyed) {
      return;
    }
    isShown = true;
    element.hidden = false;
    if (unsubscribeJournal === null) {
      unsubscribeJournal = journal.onChange(handleJournalChange);
    }
    render();
  }

  // Hides the page, stops listening, and lets go of our own renderer.
  function hide() {
    isShown = false;
    element.hidden = true;
    if (unsubscribeJournal !== null) {
      unsubscribeJournal();
      unsubscribeJournal = null;
    }
    if (observer !== null) {
      observer.disconnect();
      observer = null;
    }
    if (ownRenderer !== null) {
      ownRenderer.dispose();
      ownRenderer = null;
      ownRendererPromise = null;
    }
  }

  // Takes the page down for good.
  function destroy() {
    hide();
    isDestroyed = true;
    element.removeEventListener("click", handleClick);
    element.removeEventListener("keydown", handleKeyDown);
    releasePictures(element);
    element.innerHTML = "";
  }

  // Routes key presses on the tabs.
  function handleKeyDown(event) {
    if (event.target.closest(".fishing-tab") !== null) {
      handleTabKey(event);
    }
  }

  element.addEventListener("click", handleClick);
  element.addEventListener("keydown", handleKeyDown);
  element.hidden = true;

  return { show: show, hide: hide, destroy: destroy };
}
