// Asks a player who hasn't set a leaderboard name for one before their first
// game. They can skip it, and then aren't asked again until the page is
// opened afresh.

import { checkAndSaveName, getSettings } from "./settings.js";
import { closeModal, hydrateIcons, openModal } from "./ui.js";

const MODAL_ID = "namePrompt";
const USUAL_TEXT = "Pick a name for the leaderboards. Other players see it when you catch a fish too.";
// The router says so on `window` when the address changes (js/router.js).
const PATH_EVENT = "dct:path";
let hasSkipped = false;
// The question on screen now, as a promise, or null.
let asking = null;

// Adds the (hidden) dialog to the page once.
function ensureModal() {
  if (document.getElementById(MODAL_ID) !== null) {
    return;
  }
  const wrapper = document.createElement("div");
  wrapper.className = "modal-backdrop hidden";
  wrapper.id = MODAL_ID;
  wrapper.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="namePromptTitle" aria-describedby="namePromptText">
      <div class="modal-head">
        <h2 id="namePromptTitle">What should we call you?</h2>
        <button class="icon-btn small" type="button" data-close-modal="${MODAL_ID}" aria-label="Close"><span data-icon="close"></span></button>
      </div>
      <p id="namePromptText" class="muted">${USUAL_TEXT}</p>
      <form class="name-form" autocomplete="off">
        <label for="namePromptInput" class="visually-hidden">Leaderboard name</label>
        <input id="namePromptInput" class="field" type="text" placeholder="Your name" maxlength="20" autocomplete="nickname" spellcheck="false" enterkeyhint="go">
        <button class="btn btn-primary" type="submit">Save and play</button>
      </form>
      <p class="mode-note" role="status" aria-live="polite" data-message></p>
      <button class="btn btn-quiet pill" type="button" data-skip>Skip for now</button>
    </div>`;
  document.body.append(wrapper);
  hydrateIcons(wrapper);
}

// Shows the dialog, with `suggestion` filled in and `text` under its title.
// Resolves to "saved", "skipped" or "closed".
function ask(suggestion, text) {
  ensureModal();
  const backdrop = document.getElementById(MODAL_ID);
  const form = backdrop.querySelector("form");
  const input = backdrop.querySelector("input");
  const saveButton = backdrop.querySelector("[type=submit]");
  const skipButton = backdrop.querySelector("[data-skip]");
  const message = backdrop.querySelector("[data-message]");
  input.value = suggestion;
  backdrop.querySelector("#namePromptText").textContent = text;
  message.textContent = "";
  saveButton.disabled = false;
  return new Promise(function waitForAnswer(resolve) {
    let answer = "closed";
    let isOver = false;
    const askedAt = window.location.pathname;

    async function onSubmit(event) {
      event.preventDefault();
      if (saveButton.disabled) {
        return;
      }
      saveButton.disabled = true;
      message.textContent = "";
      const problem = await checkAndSaveName(input.value);
      if (isOver) {
        // Closed while the name was being checked.
        return;
      }
      saveButton.disabled = false;
      if (problem !== null) {
        message.textContent = problem;
        input.focus();
        return;
      }
      answer = "saved";
      closeModal(MODAL_ID);
    }
    function onSkip() {
      answer = "skipped";
      closeModal(MODAL_ID);
    }
    // The player went to another page, with the Back button for one.
    function onPath() {
      if (window.location.pathname !== askedAt) {
        closeModal(MODAL_ID);
      }
    }
    // However it closes: a button, Escape or a click beside it.
    function onClosed() {
      isOver = true;
      window.removeEventListener(PATH_EVENT, onPath);
      form.removeEventListener("submit", onSubmit);
      skipButton.removeEventListener("click", onSkip);
      backdrop.removeEventListener("modalclosed", onClosed);
      resolve(answer);
    }
    form.addEventListener("submit", onSubmit);
    skipButton.addEventListener("click", onSkip);
    backdrop.addEventListener("modalclosed", onClosed);
    window.addEventListener(PATH_EVENT, onPath);
    openModal(MODAL_ID);
    input.focus();
  });
}

// Asks for a name if there is none yet and the player hasn't skipped it.
// Resolves to true when the game can go on, or false when they closed the
// question without answering. options:
//   suggestion       a name to start from
//   isClosingFine    the game is open already, so closing it is as good as
//                    skipping it
//   text             why a name is good to have here, instead of the usual line
export async function askForNameFirst({ suggestion = "", isClosingFine = false, text = USUAL_TEXT } = {}) {
  if (getSettings().name || hasSkipped) {
    return true;
  }
  if (asking === null) {
    asking = ask(suggestion, text);
  }
  const answer = await asking;
  asking = null;
  if (answer === "skipped" || (answer === "closed" && isClosingFine)) {
    hasSkipped = true;
  }
  return answer !== "closed" || isClosingFine;
}
