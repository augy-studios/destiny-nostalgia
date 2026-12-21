// Flavour Text's play screen, for both Flavour Text games. The board itself
// is drawn by boardHtml in js/games/flavour-core.js (replays draw the same);
// this adds the speed meter, the Lock in and Next buttons and the clicks.
// See js/play/host.js.
//
// makeSummaryHtml and makePlayScreen build the screen for a game's config;
// this file then exports the weapons game's own (rulesHtml, summaryHtml and
// play), and js/play/flavour-text-armour.js builds the armour game's.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import { boardHtml, marking, partsOf, showBoardPictures } from "../games/flavour-core.js";
import { preloadPicture } from "../image-blob.js";
import { PART_LABELS, PARTS, WEIGHTS, weaponsConfig } from "../games/flavour-text.js";

// The "How to play" text for the weapons game.
export function rulesHtml(definition) {
  const targetSeconds = Math.round(definition.turnTargetMilliseconds / 1000);
  return `
    <p>You'll get one line of flavour text, the bit of lore printed under a weapon's name. Your job is to work out which weapon it came from.</p>
    <ul class="play-list">
      <li><strong>${PART_LABELS.name}</strong>: which of four names is it? (${WEIGHTS.name} points)</li>
      <li><strong>${PART_LABELS.look}</strong>: which of four pictures is it? (${WEIGHTS.look})</li>
      <li><strong>${PART_LABELS.element}</strong>: is it Kinetic, Arc, Solar, Void, Stasis or Strand? (${WEIGHTS.element})</li>
      <li><strong>${PART_LABELS.foundry}</strong>: which armoury made it? This only comes up when Bungie lists one. (${WEIGHTS.foundry})</li>
      <li><strong>${PART_LABELS.rarity}</strong>: is it Legendary or Exotic? (${WEIGHTS.rarity})</li>
    </ul>
    <p>Answer at least one of these to lock in a line. After that, have a go at as many as you like, because <strong>a wrong pick never loses you points</strong>. You just don't get anything for it. If a weapon has no question for one part, those points are shared out among the rest, so a perfect line is always worth 1,000.</p>
    <p>Be careful with the names. The wrong ones are picked to look alike, weapons whose names or lore sound like the line.</p>
    <p>There's no time limit, but being quick pays off. Your speed bonus starts at ×1.5 and drops to ×1.0 by ${targetSeconds} seconds, then slowly sinks to ×0.5. The clock pauses while you're reading each answer. Each line is worth a bit more than the one before, and there are ten in a game.</p>`;
}

// The cell of the summary table for one part of one line: not asked,
// skipped, right or wrong.
function summaryCellHtml(partResult) {
  if (!partResult) {
    return `<td class="ft-cell is-none" title="Not asked">·</td>`;
  }
  if (partResult.right === null) {
    return `<td class="ft-cell is-skip" title="Skipped">–</td>`;
  }
  if (partResult.right) {
    return `<td class="ft-cell is-right" title="Right"><span data-icon="check"></span></td>`;
  }
  return `<td class="ft-cell is-wrong" title="Wrong"><span data-icon="x"></span></td>`;
}

// Builds the function that draws the end-of-game table for a game: one row
// per line with a cell for each part, and the base score of the line.
// pieceLabel is the heading of the piece's column ("Weapon", "Armour").
export function makeSummaryHtml(config, pieceLabel) {
  return function summaryHtml(run) {
    const state = run.session.state;
    const rows = state.questions
      .map((question, lineIndex) => {
        const mark = marking(question, state.answers[lineIndex], config);
        const cells = config.parts
          .map((part) => {
            const partResult = mark.parts.find((markedPart) => {
              return markedPart.part === part;
            });
            return summaryCellHtml(partResult);
          })
          .join("");
        return `<tr><td>${lineIndex + 1}</td><td><span class="ft-sum-name" data-tier="${escapeHtml(question.answer.rarity)}">${escapeHtml(question.answer.name)}</span><span class="ft-sum-line">${escapeHtml(question.line)}</span></td>${cells}<td class="num">${mark.base}</td></tr>`;
      })
      .join("");
    const headings = config.parts
      .map((part) => {
        return `<th class="ft-cell">${config.labels[part]}</th>`;
      })
      .join("");
    return `
    <section class="panel">
      <h2 class="panel-head">The lines</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table ft-summary">
          <thead><tr><th>#</th><th>${pieceLabel}</th>${headings}<th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
  };
}

// Builds the function that sets up the play screen for a game.
//
// The returned play(element, run, { over, done }) draws the board into
// `element`, wires the clicks and the Enter key, and returns { destroy() }
// which removes everything it added. `over` is called when the game ends and
// `done` when the player presses "See your score".
export function makePlayScreen(config) {
  return function play(element, run, { over, done }) {
    const { session, definition } = run;
    const shouldShowMeter = getSettings().show_timer !== false;
    let meterHiddenAttribute = " hidden";
    if (shouldShowMeter) {
      meterHiddenAttribute = "";
    }
    element.innerHTML = `
    <div class="ft">
      <div class="ft-bar panel">
        <div class="ft-meter"${meterHiddenAttribute}>
          <span class="ft-meter-label"><span data-icon="timer"></span><span class="ft-meter-text">Speed ×1.50</span></span>
          <span class="ft-meter-track" aria-hidden="true"><span class="ft-meter-fill"></span><span class="ft-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary ft-go" type="button"></button>
      </div>
      <div class="ft-stage"></div>
    </div>`;
    hydrateIcons(element);
    const stage = element.querySelector(".ft-stage");
    const goButton = element.querySelector(".ft-go");
    const meterText = element.querySelector(".ft-meter-text");
    const meterFill = element.querySelector(".ft-meter-fill");
    const meter = element.querySelector(".ft-meter");

    // Sets the big button to what pressing it would do now: lock in the
    // picks, go to the next line, or see the score.
    function paintGoButton() {
      const state = session.state;
      if (session.over) {
        goButton.innerHTML = `<span data-icon="trophy"></span>See your score`;
        goButton.disabled = false;
      } else if (!state.open) {
        goButton.innerHTML = `Next line<span data-icon="chevronRight"></span>`;
        goButton.disabled = false;
      } else {
        const pickedCount = pickedCountOf(state);
        const askedCount = askedCountOf(state);
        let lockInText = "Pick at least one";
        if (pickedCount > 0) {
          lockInText = `Lock in ${pickedCount} of ${askedCount}`;
        }
        goButton.innerHTML = `<span data-icon="check"></span>${lockInText}`;
        goButton.disabled = pickedCount === 0;
      }
      hydrateIcons(goButton);
    }

    // How many parts of the open line have a pick.
    function pickedCountOf(state) {
      return config.parts.filter((part) => {
        return state.picks[part] !== null && state.picks[part] !== undefined;
      }).length;
    }

    // How many parts the open line asks (the foundry is not always asked).
    function askedCountOf(state) {
      return partsOf(state.questions[state.answers.length], config).length;
    }

    // Draws the board for the current state, then the big button.
    function paint() {
      stage.innerHTML = boardHtml(session.state, undefined, config);
      showBoardPictures(stage);
      hydrateIcons(stage);
      paintGoButton();
    }

    // Shows the speed factor this line would get if locked in now.
    function updateMeter() {
      if (!shouldShowMeter) {
        return;
      }
      const isOpen = session.state.open && !session.over;
      const speed = turnSpeed(session.turnElapsed(), definition.turnTargetMilliseconds);
      meter.classList.toggle("is-paused", !isOpen);
      if (isOpen) {
        meterText.textContent = `Speed ×${(speed / 1000).toFixed(2)}`;
        // 0.5 to 1.5 across the track; the mark sits at 1.0.
        meterFill.style.width = `${((speed - 500) / 1000) * 100}%`;
      } else {
        meterText.textContent = "Clock paused";
        meterFill.style.width = "0%";
      }
      meterFill.classList.toggle("is-slow", speed < 1000);
    }
    const meterTimer = setInterval(updateMeter, 100);

    // Pictures for the next line are fetched while this one's answer shows
    // (they wait in the page's picture memory, so drawing them is instant).
    function preloadNextPictures() {
      const state = session.state;
      const nextQuestion = state.questions[state.answers.length];
      if (!nextQuestion || !nextQuestion.look) {
        return;
      }
      for (const reference of nextQuestion.look.o) {
        preloadPicture(reference);
      }
    }

    // What the big button does: finish, go to the next line, or lock in.
    function pressGoButton() {
      const state = session.state;
      if (session.over) {
        done();
      } else if (!state.open) {
        session.act({ next: true });
      } else {
        session.act({ lock: true });
      }
    }

    // Clicking an option picks it; clicking the picked one again clears it.
    stage.addEventListener("click", (event) => {
      const optionButton = event.target.closest("[data-part][data-i]");
      if (!optionButton || optionButton.disabled) {
        return;
      }
      const part = optionButton.dataset.part;
      const optionIndex = Number(optionButton.dataset.i);
      let pickedIndex = optionIndex;
      if (session.state.picks[part] === optionIndex) {
        pickedIndex = null;
      }
      session.act({ pick: part, i: pickedIndex });
    });
    goButton.addEventListener("click", pressGoButton);

    // Enter presses the big button, unless the player is typing somewhere,
    // a replay is on, or a dialog is open.
    function onKeyDown(event) {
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
      event.preventDefault();
      if (!goButton.disabled) {
        pressGoButton();
      }
    }
    document.addEventListener("keydown", onKeyDown);

    // Whether the line was open before the latest change, so a new line
    // (closed before, open now) can be told apart from a pick, and how many
    // parts had a pick, so the pick that completes the line can be told apart
    // from a change of mind once every part is already picked.
    let lineWasOpen = session.state.open;
    let pickedCountBefore = pickedCountOf(session.state);

    // Redraws after every change, keeps the keyboard focus on the same
    // option, and scrolls to the answer or the next line.
    function onChange(change) {
      let focusSelector = null;
      const focused = document.activeElement;
      if (focused && focused.closest) {
        const focusedOption = focused.closest("[data-part]");
        if (focusedOption) {
          focusSelector = `[data-part="${focusedOption.dataset.part}"][data-i="${focusedOption.dataset.i}"]`;
        }
      }
      paint();
      if (focusSelector) {
        const optionToFocus = stage.querySelector(focusSelector);
        if (optionToFocus) {
          optionToFocus.focus({ preventScroll: true });
        }
      }
      if (change.kind === "act" && !session.state.open) {
        preloadNextPictures();
        const revealPanel = stage.querySelector(".ft-reveal");
        if (revealPanel) {
          revealPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
        goButton.focus({ preventScroll: true });
      }
      // Back to the top only when a new line opens, or when a pick has just
      // filled in the last part the line asks. Any other pick leaves the page
      // where the player is, so they can carry on down the options.
      const pickedCountNow = pickedCountOf(session.state);
      if (change.kind === "act" && session.state.open) {
        const lineHasJustOpened = !lineWasOpen;
        const lineHasJustBeenCompleted = pickedCountNow === askedCountOf(session.state) && pickedCountBefore < pickedCountNow;
        if (lineHasJustOpened || lineHasJustBeenCompleted) {
          element.scrollIntoView({ block: "start", behavior: "smooth" });
        }
      }
      lineWasOpen = session.state.open;
      pickedCountBefore = pickedCountNow;
      updateMeter();
    }
    const unsubscribers = [
      session.on("change", onChange),
      session.on("over", () => {
        over();
      }),
    ];

    paint();
    updateMeter();

    return {
      destroy() {
        clearInterval(meterTimer);
        document.removeEventListener("keydown", onKeyDown);
        for (const unsubscribe of unsubscribers) {
          unsubscribe();
        }
      },
    };
  };
}

export const summaryHtml = makeSummaryHtml(weaponsConfig, "Weapon");
export const play = makePlayScreen(weaponsConfig);
