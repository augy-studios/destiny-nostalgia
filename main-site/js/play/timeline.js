// Timeline's play screen, for all five Timeline games. The board itself is
// drawn by boardHtml in js/games/timeline.js (replays draw the same); this
// adds the speed meter, the marker (tap, drag, nudge or arrow keys), the
// Lock in and Next buttons and the clicks. See js/play/host.js.
//
// The line is a slider (role="slider") that can be tapped or dragged with a
// pointer, and moved from the keyboard when it has the focus: the arrow keys
// nudge the marker (a week on the dated line, a slot on the lore line), Shift
// with an arrow moves a month (or five slots), Home and End go to the ends.
// Enter locks the placement in, as in Flavour Text. The marker is drawn into
// the board's own elements without redrawing the board, so a drag is smooth.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getSettings } from "../settings.js";
import { turnSpeed } from "../engine/rules.js";
import {
  BIG_NUDGE_SLOTS,
  FULL_POINTS,
  FULL_POINTS_DAYS,
  ZERO_POINTS_DAYS,
  ZERO_POINTS_SLOTS,
  boardHtml,
  describeValue,
  finalTimelineHtml,
  judgement,
  middleValue,
  nudgedValue,
  percentAlong,
  pickBounds,
  placedValue,
  revealSentences,
  shownIndex,
  sliderNumbers,
  valueFromFraction,
} from "../games/timeline.js";

// The "How to play" text for the game's start page. It covers every choice,
// since the start page is the base game's.
export function rulesHtml(gameDefinition) {
  const target = Math.round(gameDefinition.turnTargetMilliseconds / 1000);
  return `
    <p>Each question is about a moment in Destiny's history. Put a marker where you think it goes on the line and lock it in. You'll see the real answer straight away, and it stays on the line as a landmark for the rest of the game.</p>
    <ul class="play-list">
      <li><strong>Releases</strong> (Both, Destiny 1 or Destiny 2): when did a game, expansion, season or episode come out? Every so often it asks when one ended instead. Land within ${FULL_POINTS_DAYS} days of the real date for the full ${FULL_POINTS} points. The further off you are, the fewer you get, down to nothing at ${ZERO_POINTS_DAYS} days.</li>
      <li><strong>Lore</strong>: where does an event sit in the story? This line has no dates, just one slot for each event in story order, with the eras marked. The right slot gets ${FULL_POINTS}, dropping to nothing at ${ZERO_POINTS_SLOTS} slots away.</li>
      <li><strong>Mixed</strong>: five of each, shuffled together.</li>
    </ul>
    <p>Tap or drag on the line to place your marker, then fine-tune it with the buttons or the arrow keys. Each nudge moves it a week, or one slot on the lore line. Hold Shift to move a month (${BIG_NUDGE_SLOTS} slots) at a time. When you're happy, press <strong>Lock in</strong> or Enter.</p>
    <p>There's no time limit, but being quick pays off. Your speed bonus starts at ×1.5 and drops to ×1.0 by ${target} seconds, then slowly sinks to ×0.5. The clock pauses while you're reading each answer. Each question is worth a bit more than the one before. There are ten in a game, or fewer if there aren't ten different ones to ask.</p>`;
}

// The look back on the score page: the final timeline with every answer and
// placement on it, then the table of questions: what was asked, what the
// player placed, how far off that was and the base points it earned. On a
// page behind a shared score link (options.isShared) the column says "Placed"
// instead of "You placed".
export function summaryHtml(run, { isShared = false } = {}) {
  const state = run.session.state;
  let placedHeading = "You placed";
  if (isShared) {
    placedHeading = "Placed";
  }
  const rows = state.questions
    .map((question, questionIndex) => {
      const result = state.results[questionIndex];
      if (!result) {
        return "";
      }
      const placed = placedValue(question, result);
      const verdict = judgement(question, placed);
      let askedText = `${question.name} (launch)`;
      if (question.isEnd) {
        askedText = `${question.name} (end)`;
      }
      if (question.line === "lore") {
        askedText = question.name;
      }
      const answerText = describeValue(state, question, question.answer);
      return `<tr><td>${questionIndex + 1}</td><td><span class="tl-sum-name">${escapeHtml(askedText)}</span><span class="tl-sum-answer">${escapeHtml(answerText)}</span></td><td>${escapeHtml(describeValue(state, question, placed))}</td><td>${escapeHtml(verdict.text)}</td><td class="num">${verdict.points}</td></tr>`;
    })
    .join("");
  return `${finalTimelineHtml(state)}
    <section class="panel">
      <h2 class="panel-head">The questions</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table tl-summary">
          <thead><tr><th>#</th><th>Question</th><th>${placedHeading}</th><th>Off by</th><th class="num">Base</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

// A short sentence for screen readers once a placement is locked in.
function revealSpeech(state) {
  const question = state.questions[shownIndex(state)];
  const result = state.results[shownIndex(state)];
  const placed = placedValue(question, result);
  const verdict = judgement(question, placed);
  return `${revealSentences(state, question, placed)} That's ${verdict.points} out of ${FULL_POINTS.toLocaleString("en-GB")}.`;
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Draws Timeline into an element and runs it: the board, the speed meter, the
// nudge and Lock in buttons. over() is called the moment the game is over;
// done() when the player asks for the score. Returns { destroy }, which takes
// the screen down and stops its timers and listeners.
export function play(element, run, { over, done }) {
  const session = run.session;
  const gameDefinition = run.definition;
  const showMeter = getSettings().show_timer !== false;
  let meterHiddenAttribute = " hidden";
  if (showMeter) {
    meterHiddenAttribute = "";
  }
  element.innerHTML = `
    <div class="tl">
      <div class="tl-bar panel">
        <div class="tl-meter"${meterHiddenAttribute}>
          <span class="tl-meter-label"><span data-icon="timer"></span><span class="tl-meter-text">Speed ×1.50</span></span>
          <span class="tl-meter-track" aria-hidden="true"><span class="tl-meter-fill"></span><span class="tl-meter-mark"></span></span>
        </div>
        <button class="btn btn-primary tl-go" type="button" hidden></button>
      </div>
      <div class="tl-stage"></div>
      <div class="tl-controls panel">
        <button class="btn btn-outline tl-nudge" type="button" data-nudge="-1" aria-label="Move the marker back"><span data-icon="chevronLeft"></span><span class="tl-nudge-text"></span></button>
        <button class="btn btn-outline tl-nudge" type="button" data-nudge="1" aria-label="Move the marker forward"><span class="tl-nudge-text"></span><span data-icon="chevronRight"></span></button>
        <button class="btn btn-primary tl-lock" type="button" disabled><span data-icon="check"></span>Lock in</button>
        <p class="tl-hint muted">Tap or drag on the line to place the marker.</p>
      </div>
      <p class="tl-live visually-hidden" role="status" aria-live="polite"></p>
    </div>`;
  hydrateIcons(element);
  const stage = element.querySelector(".tl-stage");
  const goButton = element.querySelector(".tl-go");
  const controls = element.querySelector(".tl-controls");
  const lockButton = element.querySelector(".tl-lock");
  const nudgeButtons = element.querySelectorAll(".tl-nudge");
  const hintElement = element.querySelector(".tl-hint");
  const topBar = element.querySelector(".tl-bar");
  const meter = element.querySelector(".tl-meter");
  const meterText = element.querySelector(".tl-meter-text");
  const meterFill = element.querySelector(".tl-meter-fill");
  const liveRegion = element.querySelector(".tl-live");

  // The value the marker is on (a day, or a slot on the lore line), or null
  // until the player has placed it.
  let pick = null;
  // Whether a pointer is down on the line right now.
  let isDragging = false;
  let isAlive = true;

  // The question on show, and whether it can be answered now.
  function currentQuestion() {
    return session.state.questions[shownIndex(session.state)];
  }
  function isOpenNow() {
    return session.state.open && !session.over;
  }

  // Sets the words on the nudge buttons for the question's line.
  function paintNudgeText() {
    const question = currentQuestion();
    let nudgeWords = "A week";
    if (question.line === "lore") {
      nudgeWords = "One event";
    }
    for (const textElement of element.querySelectorAll(".tl-nudge-text")) {
      textElement.textContent = nudgeWords;
    }
    let backLabel = "A week earlier";
    let forwardLabel = "A week later";
    if (question.line === "lore") {
      backLabel = "One event earlier";
      forwardLabel = "One event later";
    }
    nudgeButtons[0].setAttribute("aria-label", backLabel);
    nudgeButtons[1].setAttribute("aria-label", forwardLabel);
  }

  // Shows the marker on the line for the current pick, without redrawing the
  // board: moves it, writes its date in its bubble, tells the slider and
  // enables the buttons that need a placement.
  function paintPick() {
    const track = stage.querySelector(".tl-track");
    const question = currentQuestion();
    if (!track || !isOpenNow()) {
      return;
    }
    const marker = track.querySelector(".tl-pick");
    const bubble = track.querySelector(".tl-bubble-pick");
    if (pick === null) {
      marker.hidden = true;
      lockButton.disabled = true;
      hintElement.hidden = false;
      return;
    }
    const percent = percentAlong(session.state, question, pick);
    marker.hidden = false;
    marker.style.left = `${percent}%`;
    bubble.textContent = describeValue(session.state, question, pick);
    bubble.classList.toggle("is-left", Number(percent) < 18);
    bubble.classList.toggle("is-right", Number(percent) > 82);
    const numbers = sliderNumbers(session.state, question, pick);
    track.setAttribute("aria-valuemin", String(numbers.min));
    track.setAttribute("aria-valuemax", String(numbers.max));
    track.setAttribute("aria-valuenow", String(numbers.now));
    track.setAttribute("aria-valuetext", describeValue(session.state, question, pick));
    lockButton.disabled = false;
    hintElement.hidden = true;
  }

  // Puts the marker on a value (kept inside the line) and shows it.
  function setPick(value) {
    const bounds = pickBounds(session.state, currentQuestion());
    pick = Math.max(bounds.min, Math.min(bounds.max, value));
    paintPick();
  }

  // Moves the marker by nudges, from where it is (or from the middle of the
  // line when it has not been placed yet).
  function nudge(nudgeCount, isBig) {
    if (!isOpenNow()) {
      return;
    }
    if (pick === null) {
      setPick(middleValue(session.state, currentQuestion()));
      return;
    }
    setPick(nudgedValue(session.state, currentQuestion(), pick, nudgeCount, isBig));
  }

  // The fraction (0 to 1) along the line that a pointer event is at.
  function fractionOf(track, event) {
    const box = track.getBoundingClientRect();
    return (event.clientX - box.left) / box.width;
  }

  // Locks the placement in: hands it to the game as a { day } or { slot }.
  function lockIn() {
    if (!isOpenNow() || pick === null) {
      return;
    }
    if (currentQuestion().line === "lore") {
      session.act({ slot: pick });
    } else {
      session.act({ day: pick });
    }
  }

  // Shows the controls for an open question, or the Next question / See your
  // score button once it is closed.
  function paintGo() {
    const state = session.state;
    const isClosed = !state.open || session.over;
    goButton.hidden = !isClosed;
    controls.hidden = isClosed;
    topBar.hidden = !showMeter && goButton.hidden;
    if (!isClosed) {
      return;
    }
    if (session.over) {
      goButton.innerHTML = `<span data-icon="trophy"></span>See your score`;
    } else {
      goButton.innerHTML = `Next question<span data-icon="chevronRight"></span>`;
    }
    hydrateIcons(goButton);
  }

  // Redraws the board for the current state, then the buttons.
  function paint() {
    stage.innerHTML = boardHtml(session.state, { interactive: true, pick });
    hydrateIcons(stage);
    paintNudgeText();
    paintGo();
    paintPick();
  }

  // The speed factor this question would get if locked in now.
  function tick() {
    if (!showMeter) {
      return;
    }
    const isOpen = isOpenNow();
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

  // The Next question / See your score button.
  function press() {
    if (session.over) {
      done();
    } else {
      session.act({ next: true });
    }
  }

  // Pointer events on the line: pressing places the marker, dragging moves it.
  // The pointer is captured, so the drag carries on outside the line.
  stage.addEventListener("pointerdown", (event) => {
    const track = event.target.closest(".tl-track");
    if (!track || !isOpenNow() || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    isDragging = true;
    track.setPointerCapture(event.pointerId);
    track.focus({ preventScroll: true });
    event.preventDefault();
    setPick(valueFromFraction(session.state, currentQuestion(), fractionOf(track, event)));
  });
  stage.addEventListener("pointermove", (event) => {
    const track = event.target.closest(".tl-track");
    if (!isDragging || !track || !isOpenNow()) {
      return;
    }
    setPick(valueFromFraction(session.state, currentQuestion(), fractionOf(track, event)));
  });
  function stopDragging() {
    isDragging = false;
  }
  stage.addEventListener("pointerup", stopDragging);
  stage.addEventListener("pointercancel", stopDragging);

  // Keys on the line (when it has the focus): arrows nudge, Shift is a bigger
  // nudge, Home and End go to the ends. Enter is handled for the whole page.
  stage.addEventListener("keydown", (event) => {
    const track = event.target.closest(".tl-track");
    if (!track || !isOpenNow() || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      nudge(-1, event.shiftKey);
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      nudge(1, event.shiftKey);
    } else if (event.key === "Home") {
      event.preventDefault();
      setPick(pickBounds(session.state, currentQuestion()).min);
    } else if (event.key === "End") {
      event.preventDefault();
      setPick(pickBounds(session.state, currentQuestion()).max);
    }
  });

  nudgeButtons[0].addEventListener("click", () => {
    nudge(-1, false);
  });
  nudgeButtons[1].addEventListener("click", () => {
    nudge(1, false);
  });
  lockButton.addEventListener("click", lockIn);
  goButton.addEventListener("click", press);

  // Enter anywhere on the page locks the placement in, or presses the Next
  // button, unless the player is on a button or link, a replay or a dialog is
  // open.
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
    if (!goButton.hidden) {
      event.preventDefault();
      press();
    } else if (pick !== null) {
      event.preventDefault();
      lockIn();
    }
  }
  document.addEventListener("keydown", onKey);

  // Redraws after every change to the game: a locked placement shows its
  // answer, and the next question starts with no marker.
  const stopListening = [
    session.on("change", (details) => {
      pick = null;
      isDragging = false;
      paint();
      if (details.kind === "act") {
        liveRegion.textContent = "";
        if (!session.state.open) {
          liveRegion.textContent = revealSpeech(session.state);
          const revealPanel = stage.querySelector(".tl-reveal");
          if (revealPanel) {
            revealPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
          goButton.focus({ preventScroll: true });
        } else {
          const track = stage.querySelector(".tl-track");
          if (track) {
            track.focus({ preventScroll: true });
          }
          element.scrollIntoView({ block: "start", behavior: "smooth" });
        }
      }
      tick();
    }),
    session.on("over", () => {
      over();
    }),
  ];

  paint();
  tick();

  return {
    destroy() {
      isAlive = false;
      clearInterval(meterTimer);
      document.removeEventListener("keydown", onKey);
      for (const stopListeningToChange of stopListening) {
        stopListeningToChange();
      }
    },
  };
}
