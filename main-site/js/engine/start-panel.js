// A reusable "start a game" panel, so every game starts the same way: a Play
// button, and an optional field to paste a seed. A pasted seed makes the game
// playable and replayable but never ranked, and the panel says so before the
// player commits.
//
//   const panel = mountStartPanel(element, { game: "location-finder", onStart: (run) => ... });
//   panel.destroy();
//
// onStart gets the run from startGame (see client.js): its session is ready
// and its clock is running.
//
// A game may have something to get ready first (Destinillion's loading screen):
// prepare(gameId, { isCustomSeed, signal }) is called after the name question and
// before a ticket is asked for, so it costs the player no time. It resolves to
// "cancelled" (nothing starts) or to { close }, called once the game has started or
// was refused. When it rejects, nothing starts and the error's text is shown. signal is
// aborted when the panel goes away meanwhile.
//
// A game that comes in several choices (its definition lists `variants`, as
// Close Up does) also gets a "Weapons" radio group. Each choice is a game of
// its own, so Play starts the chosen choice's game. The last choice is kept in
// this browser, and a pasted seed switches the choice to the one its code
// belongs to.

import { errorText } from "../api.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { askForNameFirst } from "../name-prompt.js";
import { startGame } from "./client.js";
import { readSeedInput } from "./share.js";
import { parseSeed } from "./seed.js";

let counter = 0;

// The browser storage key that remembers the last choice for a base game.
function variantStorageKey(baseGameId) {
  return `destinycorridors.variant.${baseGameId}`;
}

// Reads the remembered choice for a base game, or null when there is none or
// the browser will not let the page read its storage.
function readRememberedVariant(baseGameId) {
  try {
    return localStorage.getItem(variantStorageKey(baseGameId));
  } catch {
    return null;
  }
}

// Remembers the choice for next time. A browser that refuses storage just
// forgets, which is fine.
function rememberVariant(baseGameId, variantId) {
  try {
    localStorage.setItem(variantStorageKey(baseGameId), variantId);
  } catch {
    // Nothing to do: the choice is only a convenience.
  }
}

// The radio group's HTML: one labelled radio button per choice, inside a
// fieldset with a legend so screen readers announce the group's name. The
// legend is the base game's variantLegend, such as "Weapons" or "Questions".
function variantGroupHtml(groupName, choiceDefinitions, selectedId, legendText) {
  const choicesHtml = choiceDefinitions
    .map((choiceDefinition) => {
      const isSelected = choiceDefinition.id === selectedId;
      let checkedAttribute = "";
      let activeClass = "";
      if (isSelected) {
        checkedAttribute = " checked";
        activeClass = " active";
      }
      return `<label class="mode-btn start-variant-choice${activeClass}"><input class="visually-hidden" type="radio" name="${groupName}" value="${escapeHtml(choiceDefinition.id)}"${checkedAttribute}><span>${escapeHtml(choiceDefinition.variantLabel)}</span></label>`;
    })
    .join("");
  return `
      <fieldset class="start-variant">
        <legend class="field-label">${escapeHtml(legendText)}</legend>
        <div class="segmented">${choicesHtml}</div>
      </fieldset>`;
}

// Draws the start panel into `element` and wires it up. `game` is the game's
// id, `onStart(run)` is called once a game has been started, and `label` is
// the text of the Play button. `variant` is an optional choice to start with
// (a variant's id) for a game that has choices. `prepare` is optional (see the
// top of the file). Returns { destroy() }, which empties the panel.
export function mountStartPanel(element, { game, onStart, label = "Play", variant = null, prepare = null }) {
  const baseDefinition = getGame(game);
  counter += 1;
  const id = `startSeed${counter}`;

  // The games the player can choose between: just this one, unless it lists
  // variants.
  let choiceDefinitions = [];
  if (baseDefinition !== null && baseDefinition !== undefined) {
    choiceDefinitions = [baseDefinition];
    if (Array.isArray(baseDefinition.variants)) {
      choiceDefinitions = baseDefinition.variants
        .map((variantId) => {
          return getGame(variantId);
        })
        .filter((choiceDefinition) => {
          return choiceDefinition !== null;
        });
    }
  }
  const hasChoices = choiceDefinitions.length > 1;

  // The choice to start on: the one asked for, else the remembered one, else
  // the base game.
  let selectedId = game;
  if (hasChoices) {
    const wantedIds = [variant, readRememberedVariant(game)];
    for (const wantedId of wantedIds) {
      const isOffered = choiceDefinitions.some((choiceDefinition) => {
        return choiceDefinition.id === wantedId;
      });
      if (isOffered) {
        selectedId = wantedId;
        break;
      }
    }
  }

  // The game the next Play will start.
  function selectedDefinition() {
    const found = choiceDefinitions.find((choiceDefinition) => {
      return choiceDefinition.id === selectedId;
    });
    if (found === undefined) {
      return baseDefinition;
    }
    return found;
  }

  const definition = selectedDefinition();
  let panelTitle = "Game";
  let seedPlaceholderCode = "AB";
  if (definition !== null && definition !== undefined) {
    if (definition.title !== null && definition.title !== undefined) {
      panelTitle = definition.title;
    }
    if (definition.code !== null && definition.code !== undefined) {
      seedPlaceholderCode = definition.code;
    }
  }
  let variantHtml = "";
  if (hasChoices) {
    let legendText = "Choice";
    if (baseDefinition.variantLegend) {
      legendText = baseDefinition.variantLegend;
    }
    variantHtml = variantGroupHtml(`${id}Variant`, choiceDefinitions, selectedId, legendText);
  }
  element.innerHTML = `
    <section class="start-panel panel">
      <h2 class="panel-head start-title">${escapeHtml(panelTitle)}</h2>
      <div class="panel-body">
      ${variantHtml}
      <div class="row">
        <button class="btn btn-primary" type="button" data-play><span data-icon="play"></span>${escapeHtml(label)}</button>
        <button class="btn btn-quiet" type="button" data-seed-toggle aria-expanded="false" aria-controls="${id}Box">
          <span data-icon="seed"></span>Paste a seed<span data-icon="chevronDown" class="start-chevron"></span>
        </button>
      </div>
      <div class="start-seed stack" id="${id}Box" hidden>
        <label class="field-label" for="${id}">Seed</label>
        <input class="field" id="${id}" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${escapeHtml(seedPlaceholderCode)}-XXXX-XXXX" aria-describedby="${id}Note">
        <p class="muted start-note" id="${id}Note">A game from a pasted seed isn't ranked, but you can still play it and watch the replay.</p>
      </div>
      <p class="start-error" role="alert" hidden></p>
      </div>
    </section>`;
  hydrateIcons(element);

  const playButton = element.querySelector("[data-play]");
  const toggleButton = element.querySelector("[data-seed-toggle]");
  const seedBox = element.querySelector(".start-seed");
  const seedInput = element.querySelector(".start-seed input");
  const titleElement = element.querySelector(".start-title");
  const errorElement = element.querySelector(".start-error");

  // Shows an error message, or hides the error line when the text is empty.
  const showError = (text) => {
    errorElement.textContent = text;
    errorElement.hidden = !text;
  };

  // Makes a choice the selected one: ticks its radio button, moves the active
  // look, and updates the heading and the seed hint. Remembers it for next time.
  function selectChoice(choiceId) {
    selectedId = choiceId;
    const chosenDefinition = selectedDefinition();
    for (const choiceLabel of element.querySelectorAll(".start-variant-choice")) {
      const radioInput = choiceLabel.querySelector("input");
      const isChosen = radioInput.value === choiceId;
      radioInput.checked = isChosen;
      choiceLabel.classList.toggle("active", isChosen);
    }
    titleElement.textContent = chosenDefinition.title;
    seedInput.placeholder = `${chosenDefinition.code}-XXXX-XXXX`;
    rememberVariant(game, choiceId);
  }

  // When the pasted seed's code belongs to one of the choices, switches to
  // that choice. A seed that fits none is left for the error message to explain.
  function followPastedSeed() {
    if (!hasChoices) {
      return;
    }
    const pastedSeed = parseSeed(seedInput.value);
    if (pastedSeed === null) {
      return;
    }
    const matchingChoice = choiceDefinitions.find((choiceDefinition) => {
      return choiceDefinition.code === pastedSeed.code;
    });
    if (matchingChoice !== undefined && matchingChoice.id !== selectedId) {
      selectChoice(matchingChoice.id);
    }
  }

  for (const radioInput of element.querySelectorAll(".start-variant input")) {
    radioInput.addEventListener("change", () => {
      if (radioInput.checked) {
        selectChoice(radioInput.value);
      }
    });
  }
  seedInput.addEventListener("input", followPastedSeed);

  toggleButton.addEventListener("click", () => {
    const isOpening = seedBox.hidden;
    seedBox.hidden = !isOpening;
    toggleButton.setAttribute("aria-expanded", String(isOpening));
    element.querySelector(".start-chevron").classList.toggle("is-open", isOpening);
    if (isOpening) {
      seedInput.focus();
    } else {
      seedInput.value = "";
    }
    showError("");
  });

  // Whether a game is being started. The Play button alone can't tell: Enter in
  // the seed box starts one too, even while the button is switched off.
  let isStarting = false;
  // Aborted when the panel goes away, which stops a game's prepare().
  const leaving = new AbortController();

  // Starts a game when Play is pressed (or Enter in the seed box). A pasted
  // seed is checked first. A second press while it starts does nothing.
  async function startFromPanel() {
    if (isStarting) {
      return;
    }
    showError("");
    followPastedSeed();
    const chosenDefinition = selectedDefinition();
    let seedText;
    if (!seedBox.hidden && seedInput.value.trim()) {
      const seedReading = readSeedInput(seedInput.value, chosenDefinition);
      if (!seedReading.ok) {
        showError(seedReading.message);
        return;
      }
      seedText = seedReading.seed.text;
    }
    isStarting = true;
    playButton.disabled = true;
    const gameId = selectedId;
    let isPreparing = false;
    let preparation = null;
    try {
      if (!(await askForNameFirst()) || leaving.signal.aborted) {
        return;
      }
      if (prepare !== null) {
        isPreparing = true;
        preparation = await prepare(gameId, { isCustomSeed: seedText !== undefined, signal: leaving.signal });
        if (preparation === "cancelled" || leaving.signal.aborted) {
          return;
        }
      }
      const run = await startGame(gameId, seedText);
      await onStart(run);
    } catch (error) {
      showError(errorText(error));
    } finally {
      isStarting = false;
      playButton.disabled = false;
      if (preparation !== null && preparation !== "cancelled") {
        preparation.close();
      }
      // Back on the start page: the keyboard goes on from the Play button.
      if (isPreparing && !leaving.signal.aborted) {
        playButton.focus({ preventScroll: true });
      }
    }
  }

  playButton.addEventListener("click", startFromPanel);
  seedInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      startFromPanel();
    }
  });

  return {
    destroy() {
      leaving.abort();
      element.innerHTML = "";
    },
  };
}
