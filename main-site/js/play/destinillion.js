// Destinillion's play screen, for both the Daily and the Unlimited game (see
// js/play/host.js for the play-module contract). The rules and the name lists
// come from js/games/destinillion.js and js/games/destinillion-names.js; this
// draws the prompt, the timer, the name box (js/play/name-combo.js), the
// reveal and the score page's extras.
//
// Daily, and Unlimited online with no pasted seed: the run's context has no
// prompts (see the client context in js/games/destinillion.js). Each prompt
// comes from POST /api/destinillion/turn with the packed log so far, once on
// opening (the first prompt, and after each { next }) and once after each
// { lock }, whose reply is the reveal. Such an Unlimited run counts toward
// the answer percentages when every answer is in within 20 seconds (the
// server decides, at the finish). Party games, offline games and pasted
// Unlimited seeds hold the whole context, so promptView and revealView are
// worked out here in the browser, and they never count. Which way a run goes
// is decided by the context itself: a context with prompts (q) is played
// here, one without asks the server.
//
// What the run keeps for the score page, on run.destinillion:
//   { reveals: [RevealView], prompts: [PromptView], seconds, isServerTurns }
//
// Browser storage (localStorage), both written and read only here:
//   destinycorridors.destinillion.daily    { day, score, tiers }: the last
//       Daily run this browser finished; day is "YYYY-MM-DD", tiers is one
//       entry per prompt: a tier id ("exotic" ... "common"), "bonus" for a
//       right bonus, or "" for a miss.
//   destinycorridors.destinillion.seconds  "20", "60" or "0" (no limit): the
//       time per prompt chosen for Unlimited (WCAG 2.2.1, Timing Adjustable).
// A Daily run in progress is also kept, through js/engine/client.js
// (destinycorridors.dailyRun, described there), with this module's own
// record of what was shown: { prompts: [PromptView], reveals: [RevealView] }.
// A reload, a crash or a closed tab then carries the run on from where the
// server has it ("Continue today's run" on the start page).

import { call, clientKey, errorText } from "../api.js";
import { getSettings, openSettings } from "../settings.js";
import { copyText, escapeHtml, formatDay, hydrateIcons } from "../ui.js";
import { forgetUnfinishedRun, readUnfinishedRun, rewindSession, saveUnfinishedRun } from "../engine/client.js";
import { packLog } from "../engine/record.js";
import { BONUS_BASE, MAX_SENDS, PROMPT_COUNT, PROMPT_SECONDS, RARITY_TIERS, dayOf, dayWindow, loadKindEntries, promptView, revealView } from "../games/destinillion.js";
import { idIndex, resolve, suggest } from "../games/destinillion-names.js";
import { mountNameCombo } from "./name-combo.js";

// Where the last finished Daily run is remembered (see the top of the file).
const DAILY_STORAGE_KEY = "destinycorridors.destinillion.daily";
// Where Unlimited's time per prompt is remembered (see the top of the file).
const SECONDS_STORAGE_KEY = "destinycorridors.destinillion.seconds";
// The time choices Unlimited offers, in seconds; 0 means no limit.
const TIME_CHOICES = [
  { seconds: PROMPT_SECONDS, label: `${PROMPT_SECONDS} seconds` },
  { seconds: 60, label: "60 seconds" },
  { seconds: 0, label: "No limit" },
];
// Lock in stays off this long into a prompt, so a quick lock can never make
// a turn shorter than the rules allow (minTurnMilliseconds), which would
// make the server refuse the whole run.
const LOCK_DELAY_MILLISECONDS = 1200;
// At the time-out, a typed answer is still sent when the page notices the
// time-out at most this late (a busy or sleeping tab notices it late; the
// server allows 2.5 seconds).
const LATE_SEND_MILLISECONDS = 1500;
// How often the timer's logic runs (the bar itself moves every frame).
const TICK_MILLISECONDS = 200;
// The spoken warnings: milliseconds left, and what is said.
const TIME_WARNINGS = [
  { milliseconds: 10000, text: "10 seconds left" },
  { milliseconds: 5000, text: "5 seconds left" },
];
// What each kind of prompt is called on the screen.
const KIND_LABELS = {
  weapon: "Weapon",
  armour: "Armour",
  character: "Character",
  "character-or-boss": "Character or boss",
  boss: "Boss",
  activity: "Activity",
  destination: "Destination",
  release: "Release",
  subclass: "Subclass",
  super: "Super",
  faction: "Faction",
  species: "Species",
  "enemy-race": "Enemy race",
  curated: "Name",
  any: "Name",
};
// The letter each tier gets in the copied result.
const TIER_LETTERS = { exotic: "E", legendary: "L", rare: "R", uncommon: "U", common: "C" };
// A ticket can be played for this long after it was given (as in
// api/game/finish.js), so a kept run is not offered after it.
const TICKET_MILLISECONDS = 6 * 60 * 60 * 1000;
// The turn endpoint's answers that end a run for good: the kept run is
// forgotten, and the play screen offers a way on.
const FINAL_TURN_ERRORS = ["not_found", "not_yours", "already_finished", "expired", "rules_changed", "bad_turn", "too_slow", "day_over", "played_today", "unknown_game"];

// The game id the start page should start as soon as it is drawn, or null.
// The play screen sets it just before it goes back to the start page, for
// "Play today's new set" and "Play Unlimited" (see mountIntro).
let pendingStartId = null;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Reads a JSON value from localStorage, or null when there is none or the
// browser will not let the page read its storage.
function readStored(key) {
  try {
    const text = localStorage.getItem(key);
    if (text === null) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Saves a JSON value in localStorage. A browser that refuses storage just
// forgets, which is fine: these are conveniences.
function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do.
  }
}

// Unlimited's chosen time per prompt in seconds (0 for no limit), from the
// browser's storage, or the Daily set's 20 seconds when nothing is saved.
function chosenSeconds() {
  const saved = Number(readStored(SECONDS_STORAGE_KEY));
  const isOffered = TIME_CHOICES.some((choice) => {
    return choice.seconds === saved;
  });
  if (readStored(SECONDS_STORAGE_KEY) !== null && isOffered) {
    return saved;
  }
  return PROMPT_SECONDS;
}

// How long a run gives each prompt, in seconds (0 for no limit). A game with
// a server-checked limit (the Daily set, and practice runs of a pasted DN
// seed) always uses it. A party game gives everyone the same
// PROMPT_SECONDS, whatever each player picked for Unlimited on their own
// device: one player with no limit would have an edge over the others.
// Unlimited played alone uses the player's choice.
function runSeconds(run) {
  const definition = run.definition;
  if (definition.maxTurnMilliseconds) {
    return Math.round(definition.maxTurnMilliseconds / 1000);
  }
  if (run.party) {
    return PROMPT_SECONDS;
  }
  return chosenSeconds();
}

// What the play screen needs from a run's context, read from its short keys
// (see the top of js/games/destinillion.js): { hasPrompts, promptTotal, day }.
// hasPrompts is false for the Daily client context ({ v, m, d, n }), whose
// prompts come from the server; promptTotal is its n (0 otherwise); day is
// the context's d, or null.
function contextParts(context) {
  const parts = { hasPrompts: false, promptTotal: 0, day: null };
  if (context === null || context === undefined || typeof context !== "object") {
    return parts;
  }
  const storedPrompts = context.q;
  const storedPromptTotal = context.n;
  const storedDay = context.d;
  parts.hasPrompts = Array.isArray(storedPrompts);
  if (Number.isInteger(storedPromptTotal)) {
    parts.promptTotal = storedPromptTotal;
  }
  if (typeof storedDay === "string" && storedDay !== "") {
    parts.day = storedDay;
  }
  return parts;
}

// The day of a run: start.js names it for a Daily run, and a daily context
// holds it too. null for any other run.
function runDayOf(run) {
  if (typeof run.day === "string") {
    return run.day;
  }
  return contextParts(run.context).day;
}

// "3 h 12 min", "12 min" or "less than a minute", for a span of milliseconds.
function formatSpan(milliseconds) {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes - hours * 60;
  if (hours > 0) {
    return `${hours} h ${minutes} min`;
  }
  if (minutes > 0) {
    return `${minutes} min`;
  }
  return "less than a minute";
}

// How long until the next Daily set, as text ("3 h 12 min").
function timeToNextSet() {
  const now = Date.now();
  const todayWindow = dayWindow(dayOf(now));
  return formatSpan(todayWindow.end - now);
}

// The other mode of a game with modes (Unlimited for the Daily game's
// definition), from its variants, or null.
function otherModeId(gameDefinition) {
  if (!gameDefinition || !Array.isArray(gameDefinition.variants)) {
    return null;
  }
  const otherIds = gameDefinition.variants.filter((variantId) => {
    return variantId !== gameDefinition.id;
  });
  if (otherIds.length === 0) {
    return null;
  }
  return otherIds[0];
}

// What a prompt's kind is called on the screen.
function kindLabel(kind) {
  if (Object.hasOwn(KIND_LABELS, kind)) {
    return KIND_LABELS[kind];
  }
  return "Name";
}

// "About 1 in 27 players", from a share in basis points (hundredths of a percent).
function oneInText(shareBasisPoints) {
  const share = Number(shareBasisPoints);
  if (!(share > 0)) {
    return "Hardly anyone";
  }
  const oneIn = Math.max(1, Math.round(10000 / share));
  if (oneIn === 1) {
    return "Almost every player";
  }
  return `About 1 in ${oneIn.toLocaleString()} players`;
}

// The names for a list of answer ids, skipping ids the name list does not
// know. names is a Map from id to name, or null.
function namesOf(ids, names) {
  if (!Array.isArray(ids) || names === null || names === undefined) {
    return [];
  }
  const found = [];
  for (const id of ids) {
    const name = names.get(id);
    if (name !== undefined && name !== null && !found.includes(name)) {
      found.push(name);
    }
  }
  return found;
}

// A tier's chip: the tier's word inside its engram colour, never colour alone.
function tierChipHtml(tierId, labelText) {
  return `<span class="dn-tier" data-tier="${escapeHtml(tierId)}"><span class="dn-engram" aria-hidden="true"></span>${escapeHtml(labelText)}</span>`;
}

// What a reveal counts as in the copied result and the stored record: a tier
// id, "bonus" for a right bonus, or "" for a miss.
function revealMark(reveal) {
  if (!reveal || !reveal.isRight) {
    return "";
  }
  if (reveal.isBonus) {
    return "bonus";
  }
  if (reveal.tier) {
    return reveal.tier;
  }
  return "";
}

// The marks as letters: "E L R · C U L +B".
function marksText(marks) {
  const letters = [];
  let hasBonus = false;
  for (const mark of marks) {
    if (mark === "bonus") {
      hasBonus = true;
    } else if (Object.hasOwn(TIER_LETTERS, mark)) {
      letters.push(TIER_LETTERS[mark]);
    } else {
      letters.push("·");
    }
  }
  let text = letters.join(" ");
  if (hasBonus) {
    text = `${text} +B`;
  }
  return text;
}

// The marks in words, for screen readers: "1 Exotic, 2 Rare, 4 misses, right
// bonus". The tiers go rarest first; a count of 0 is left out.
function marksWords(marks) {
  const tierCounts = new Map();
  let missCount = 0;
  let hasBonus = false;
  for (const mark of marks) {
    if (mark === "bonus") {
      hasBonus = true;
    } else if (Object.hasOwn(TIER_LETTERS, mark)) {
      let count = tierCounts.get(mark);
      if (count === undefined) {
        count = 0;
      }
      tierCounts.set(mark, count + 1);
    } else {
      missCount += 1;
    }
  }
  const parts = [];
  for (const tier of RARITY_TIERS.slice().reverse()) {
    if (tierCounts.has(tier.id)) {
      parts.push(`${tierCounts.get(tier.id)} ${tier.label}`);
    }
  }
  if (missCount === 1) {
    parts.push("1 miss");
  } else if (missCount > 1) {
    parts.push(`${missCount} misses`);
  }
  if (hasBonus) {
    parts.push("right bonus");
  }
  return parts.join(", ");
}

// A share's band as words: "under 1%", "1% to 3%" or "15% and more".
function bandText(tier) {
  const fromPercent = tier.fromBasisPoints / 100;
  const toPercent = tier.toBasisPoints / 100;
  if (tier.fromBasisPoints === 0) {
    return `under ${toPercent}% of players`;
  }
  if (tier.id === "common") {
    return `${fromPercent}% of players or more`;
  }
  return `${fromPercent}% to ${toPercent}% of players`;
}

// ---------------------------------------------------------------------------
// How to play, and the start page's extras
// ---------------------------------------------------------------------------

// "How to play": 7 prompts (sometimes a bonus 8th), 20 seconds each in the
// Daily set, name anything that fits, rarer answers score more, the tier
// table with points, typos and old names are fine, the answer can be changed
// until time runs out, Unlimited's "more time" choice.
export function rulesHtml(gameDefinition) {
  const tiersRarestFirst = RARITY_TIERS.slice().reverse();
  const tierItems = tiersRarestFirst
    .map((tier) => {
      return `<li>${tierChipHtml(tier.id, tier.label)} <span>${bandText(tier)}: ${tier.lowBase} to ${tier.highBase} points.</span></li>`;
    })
    .join("");
  let seconds = PROMPT_SECONDS;
  if (gameDefinition && gameDefinition.maxTurnMilliseconds) {
    seconds = Math.round(gameDefinition.maxTurnMilliseconds / 1000);
  }
  return `
    <p>Each set has ${PROMPT_COUNT} prompts, such as "Name an Exotic hand cannon". Name anything that fits. The fewer Guardians who give your answer, the more it scores.</p>
    <ul class="play-list dn-rules-tiers">${tierItems}<li>A wrong answer, or none: 0 points.</li></ul>
    <p>Type a name and press Enter or <strong>Send</strong>. The suggestions help with spelling, and typos, old names and nicknames are fine. You can send again to change your answer until time runs out, or press <strong>Lock in</strong> when you're sure. When the time is up, a clear match still in the box is sent for you.</p>
    <p><strong>Daily</strong>: one set for everyone, new every day at 17:00 UTC. One ranked run a day, and to keep the ranking fair every player gets the same ${seconds} seconds a prompt. If you leave the page or lose the connection, the clock keeps running: come back to carry on, and a prompt whose time ran out meanwhile scores 0. <strong>Unlimited</strong>: random practice sets, never ranked, with ${PROMPT_SECONDS} seconds, 60 seconds or no time limit. Online Unlimited runs help the answer percentages (how many players gave each answer) when every answer is locked in within ${PROMPT_SECONDS} seconds; party, offline and pasted-seed runs don't count.</p>
    <p>Some sets end with a bonus prompt from the community's questions: a right answer is worth ${BONUS_BASE} points before the bonus for later prompts.</p>`;
}

// The prompts locked in a kept run's log: its { lock } moves.
function lockedCountOf(log) {
  let lockedCount = 0;
  for (const entry of log) {
    const action = entry[2];
    if (action !== null && typeof action === "object" && action.lock === true) {
      lockedCount += 1;
    }
  }
  return lockedCount;
}

// The kept Daily run of today (engine/client.js), or null.
function todaysKeptRun(gameDefinition) {
  const kept = readUnfinishedRun(gameDefinition.id);
  if (kept === null || kept.day !== dayOf(Date.now())) {
    return null;
  }
  return kept;
}

// Optional host.js hook: extras on the start page under the start panel.
// Daily: "Today's set · new set in 3 h 12 min", "You played today: 6,412"
// from localStorage, "Continue today's run" for a run a reload interrupted,
// and a Play Unlimited button when the Daily set cannot be started.
// Unlimited: "Practice sets. Not ranked.", which runs help the answer
// percentages, and the time per prompt.
// It follows the start panel's Mode radio buttons. When the play screen
// asked for a game to start straight away (pendingStartId: "Play today's new
// set", "Play Unlimited"), it starts it. Returns { destroy }.
export function mountIntro(element, gameDefinition) {
  const unlimitedId = otherModeId(gameDefinition);
  const timeNoteId = `dn-time-note-${Math.random().toString(36).slice(2, 8)}`;
  const timeChoicesHtml = TIME_CHOICES.map((choice) => {
    return `<label class="mode-btn dn-time-choice"><input class="visually-hidden" type="radio" name="dn-time" value="${choice.seconds}"><span>${escapeHtml(choice.label)}</span></label>`;
  }).join("");
  element.innerHTML = `
    <section class="panel dn-intro">
      <div class="panel-body stack">
        <div class="dn-intro-daily stack">
          <p class="dn-intro-line"><span data-icon="clock" aria-hidden="true"></span><span>Today's set. A new one comes in <span class="dn-intro-reset"></span>.</span></p>
          <p class="dn-intro-played" hidden></p>
          <div class="dn-intro-continue stack" hidden>
            <p><strong>Your run is still going.</strong> <span class="dn-intro-continue-text"></span></p>
            <button class="btn btn-primary" type="button" data-dn-continue><span data-icon="play" aria-hidden="true"></span>Continue today's run</button>
          </div>
          <div class="dn-intro-offer stack" hidden>
            <p class="muted">Unlimited plays random practice sets, with more time if you want it.</p>
            <button class="btn btn-outline" type="button" data-dn-unlimited><span data-icon="play" aria-hidden="true"></span>Play Unlimited</button>
          </div>
          <p class="muted dn-intro-more">The Daily set is ranked, so everyone gets ${PROMPT_SECONDS} seconds a prompt. Need more time? Unlimited lets you take 60 seconds a prompt, or as long as you like.</p>
        </div>
        <div class="dn-intro-unlimited stack" hidden>
          <p class="dn-intro-line"><span data-icon="refresh" aria-hidden="true"></span><span>Practice sets. Not ranked.</span></p>
          <p class="muted dn-intro-counts">Online practice runs help the answer percentages when every answer is locked in within ${PROMPT_SECONDS} seconds. Party, offline and pasted-seed runs don't count.</p>
          <fieldset class="dn-time" aria-describedby="${timeNoteId}">
            <legend class="field-label">Time per prompt</legend>
            <div class="segmented">${timeChoicesHtml}</div>
          </fieldset>
          <p class="muted dn-time-note" id="${timeNoteId}">Take as long as you need: Unlimited isn't ranked. To hide the countdown, turn off Show timers in <button class="dn-text-button" type="button" data-dn-settings>Settings</button>; spoken warnings stay on.</p>
        </div>
      </div>
    </section>`;
  hydrateIcons(element);

  const page = element.closest(".play-intro");
  let startArea = element.parentElement;
  if (page) {
    startArea = page;
  }
  const dailyPart = element.querySelector(".dn-intro-daily");
  const unlimitedPart = element.querySelector(".dn-intro-unlimited");
  const resetElement = element.querySelector(".dn-intro-reset");
  const playedElement = element.querySelector(".dn-intro-played");
  const offerElement = element.querySelector(".dn-intro-offer");
  const offerButton = element.querySelector("[data-dn-unlimited]");
  const moreTimeElement = element.querySelector(".dn-intro-more");
  const continueElement = element.querySelector(".dn-intro-continue");
  const continueText = element.querySelector(".dn-intro-continue-text");
  const continueButton = element.querySelector("[data-dn-continue]");
  const settingsButton = element.querySelector("[data-dn-settings]");

  // The mode the start panel has selected: its checked radio's game id.
  function selectedMode() {
    const checkedRadio = startArea.querySelector(".start-variant input:checked");
    if (checkedRadio) {
      return checkedRadio.value;
    }
    return gameDefinition.id;
  }

  // Ticks the saved time choice.
  function paintTimeChoice() {
    const seconds = chosenSeconds();
    for (const choiceLabel of element.querySelectorAll(".dn-time-choice")) {
      const radioInput = choiceLabel.querySelector("input");
      const isChosen = Number(radioInput.value) === seconds;
      radioInput.checked = isChosen;
      choiceLabel.classList.toggle("active", isChosen);
    }
  }

  // Whether the start panel's error line is showing.
  function isStartErrorShowing() {
    const errorLine = startArea.querySelector(".start-error");
    return Boolean(errorLine) && !errorLine.hidden && errorLine.textContent.trim() !== "";
  }

  // Shows the part for the selected mode, the time to the next set, and the
  // run already played today.
  function paint() {
    const isDaily = selectedMode() === gameDefinition.id;
    dailyPart.hidden = !isDaily;
    unlimitedPart.hidden = isDaily;
    resetElement.textContent = timeToNextSet();
    const record = readStored(DAILY_STORAGE_KEY);
    const kept = todaysKeptRun(gameDefinition);
    const isPlayedToday = kept === null && record !== null && typeof record === "object" && record.day === dayOf(Date.now());
    continueElement.hidden = !(isDaily && kept !== null);
    if (kept !== null) {
      const lockedCount = lockedCountOf(kept.log);
      let promptTotal = contextParts(kept.context).promptTotal;
      if (!(promptTotal > 0)) {
        promptTotal = PROMPT_COUNT;
      }
      continueText.textContent = `You've locked in ${lockedCount} of ${promptTotal} prompts. The clock kept running while you were away, so a prompt whose time ran out scores 0.`;
    }
    playedElement.hidden = !isPlayedToday;
    if (isPlayedToday) {
      let marks = [];
      if (Array.isArray(record.tiers)) {
        marks = record.tiers;
      }
      // The marks are letters and dots: a screen reader gets them in words.
      playedElement.innerHTML = `<strong>You played today: ${escapeHtml(Number(record.score).toLocaleString())}</strong> <span class="dn-marks" role="img" aria-label="${escapeHtml(marksWords(marks))}">${escapeHtml(marksText(marks))}</span>`;
    }
    offerElement.hidden = !(isDaily && kept === null && unlimitedId !== null && (isPlayedToday || isStartErrorShowing()));
    // The offer already says Unlimited has more time: one pitch is enough.
    moreTimeElement.hidden = !offerElement.hidden;
    paintTimeChoice();
  }

  // Switches the start panel to a mode (a game id) and starts it, as if the
  // player had picked it and pressed Play. Returns whether it could.
  function startMode(modeId) {
    const modeRadio = startArea.querySelector(`.start-variant input[value="${modeId}"]`);
    if (modeRadio) {
      modeRadio.checked = true;
      modeRadio.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (modeId !== gameDefinition.id) {
      return false;
    }
    const playButton = startArea.querySelector("[data-play]");
    if (!playButton) {
      return false;
    }
    playButton.click();
    return true;
  }

  // Switches the start panel to Unlimited and starts it.
  function playUnlimited() {
    if (unlimitedId !== null) {
      startMode(unlimitedId);
    }
  }

  // Carries on today's kept run: the Daily mode's Play picks it up
  // (engine/client.js startGame).
  function continueRun() {
    startMode(gameDefinition.id);
  }

  // A Mode change on the start panel, or a time choice here.
  function onChange(event) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === "dn-time") {
      writeStored(SECONDS_STORAGE_KEY, Number(target.value));
    }
    paint();
  }

  startArea.addEventListener("change", onChange);
  offerButton.addEventListener("click", playUnlimited);
  continueButton.addEventListener("click", continueRun);
  settingsButton.addEventListener("click", () => {
    openSettings();
  });
  // The start panel's error line (played today, offline) brings up the offer.
  const errorWatcher = new MutationObserver(() => {
    paint();
  });
  const errorLine = startArea.querySelector(".start-error");
  if (errorLine) {
    errorWatcher.observe(errorLine, { attributes: true, childList: true, characterData: true, subtree: true });
  }
  const resetTimer = setInterval(paint, 30000);
  paint();

  // The play screen asked for a game to start as soon as the start page is back.
  if (pendingStartId !== null) {
    const modeId = pendingStartId;
    pendingStartId = null;
    startMode(modeId);
  }

  return {
    destroy() {
      clearInterval(resetTimer);
      errorWatcher.disconnect();
      startArea.removeEventListener("change", onChange);
      element.innerHTML = "";
    },
  };
}

// ---------------------------------------------------------------------------
// The reveal
// ---------------------------------------------------------------------------

// The reveal panel's HTML for one locked prompt. reveal is a RevealView (see
// js/games/destinillion.js), with isTimedOut set here when the prompt's time
// ran out on the server's clock (it scores 0); names maps answer ids to
// names (or is null); isLast says whether this was the last prompt.
function revealHtml(reveal, names, isLast, headingId) {
  let answerText = "";
  if (reveal.answer) {
    answerText = reveal.answer;
  }
  let headingText = "";
  let resultHtml = "";
  let calloutHtml = "";
  let shareHtml = "";
  let earlyHtml = "";
  let picksHtml = "";
  let examplesHtml = "";
  let bonusHtml = "";
  let countHtml = "";
  let tierAttribute = "none";

  if (reveal.isBonus) {
    tierAttribute = "bonus";
    let rightAnswer = "";
    if (reveal.rightAnswer) {
      rightAnswer = reveal.rightAnswer;
    }
    let points = 0;
    if (reveal.isRight) {
      headingText = `Right: ${rightAnswer}`;
      points = reveal.base;
    } else if (reveal.isTimedOut) {
      headingText = `Time ran out. It was ${rightAnswer}`;
    } else if (answerText) {
      headingText = `It was ${rightAnswer}`;
    } else {
      headingText = `No answer. It was ${rightAnswer}`;
    }
    resultHtml = `<p class="dn-reveal-result">${tierChipHtml("bonus", "Bonus")} <span class="dn-reveal-base">+${Number(points).toLocaleString()} base</span></p>`;
    if (!reveal.isRight && answerText) {
      resultHtml = `${resultHtml}<p>You said ${escapeHtml(answerText)}.</p>`;
    }
    if (reveal.explanation) {
      bonusHtml = `<div class="dn-bonus"><p>${escapeHtml(reveal.explanation)}</p></div>`;
    }
  } else if (reveal.isRight) {
    tierAttribute = reveal.tier;
    headingText = `You said ${answerText}`;
    resultHtml = `<p class="dn-reveal-result">${tierChipHtml(reveal.tier, reveal.tierLabel)} <span class="dn-reveal-base">+${Number(reveal.base).toLocaleString()} base</span></p>`;
    if (reveal.tier === "exotic") {
      let calloutText = "Exotic find.";
      if (reveal.isFirstEver) {
        calloutText = "Exotic find. No Guardian had named this before you.";
      }
      calloutHtml = `<p class="dn-callout dn-callout-exotic"><span data-icon="star" aria-hidden="true"></span>${escapeHtml(calloutText)}</p>`;
    }
    // The share line, unless the callout already says nobody gave it before.
    if (reveal.isFirstEver) {
      shareHtml = "";
    } else if (!(Number(reveal.players) > 0)) {
      // Nobody is counted yet: the share is the data guess alone.
      shareHtml = `<p class="dn-reveal-share">Our guess: ${escapeHtml(oneInText(reveal.shareBasisPoints).toLowerCase())} would give this answer.</p>`;
    } else if (reveal.count === 0) {
      shareHtml = `<p class="dn-reveal-share">No player so far had given this answer, so its rarity is our guess.</p>`;
    } else {
      shareHtml = `<p class="dn-reveal-share">${escapeHtml(oneInText(reveal.shareBasisPoints))} so far gave this answer.</p>`;
    }
  } else {
    if (reveal.isTimedOut) {
      headingText = "Time ran out";
    } else if (answerText) {
      headingText = `${answerText} isn't on the list`;
    } else {
      headingText = "No answer";
    }
    resultHtml = `<p class="dn-reveal-result">${tierChipHtml("none", "No points")} <span class="dn-reveal-base">+0 base</span></p>`;
    const exampleNames = namesOf(reveal.exampleIds, names);
    if (exampleNames.length > 0) {
      examplesHtml = `<p class="dn-examples">Other right answers include ${escapeHtml(exampleNames.join(", "))}.</p>`;
    }
  }

  if (!reveal.isBonus) {
    if (reveal.isEarly) {
      earlyHtml = `<p class="dn-early muted">Early days for this prompt: its rarity is partly our guess.</p>`;
    }
    const commonNames = namesOf(reveal.commonIds, names);
    const rarerNames = namesOf(reveal.rarerIds, names);
    let commonHtml = "";
    if (commonNames.length > 0) {
      commonHtml = `<p><strong>Most common:</strong> ${escapeHtml(commonNames.join(", "))}</p>`;
    }
    let rarerHtml = "";
    if (rarerNames.length > 0) {
      rarerHtml = `<p><strong>Rarer picks:</strong> ${escapeHtml(rarerNames.join(", "))}</p>`;
    }
    if (commonHtml || rarerHtml) {
      picksHtml = `<div class="dn-picks">${commonHtml}${rarerHtml}</div>`;
    }
    if (reveal.validCount) {
      let answerWord = "answers";
      if (reveal.validCount === 1) {
        answerWord = "answer";
      }
      countHtml = `<p class="muted dn-valid-count">${Number(reveal.validCount).toLocaleString()} right ${answerWord} in all.</p>`;
    }
  }

  let timedOutHtml = "";
  if (reveal.isTimedOut) {
    let goesOnText = "The rest of your run goes on.";
    if (isLast) {
      goesOnText = "Your other prompts still count.";
    }
    timedOutHtml = `<p class="dn-timed-out">The time for this prompt ran out while you were away or offline, so it scores 0. ${goesOnText}</p>`;
  }
  let nextHtml = `Next prompt<span data-icon="chevronRight" aria-hidden="true"></span>`;
  if (isLast) {
    nextHtml = `<span data-icon="trophy" aria-hidden="true"></span>See your score`;
  }
  return `
    <section class="dn-reveal panel" data-tier="${escapeHtml(tierAttribute)}" aria-labelledby="${headingId}">
      <div class="panel-body stack">
        <h3 class="dn-reveal-heading" id="${headingId}" tabindex="-1">${escapeHtml(headingText)}</h3>
        ${resultHtml}
        ${timedOutHtml}
        ${calloutHtml}
        ${shareHtml}
        ${earlyHtml}
        ${picksHtml}
        ${examplesHtml}
        ${bonusHtml}
        ${countHtml}
        <div class="dn-reveal-actions"><button class="btn btn-primary dn-next" type="button" data-dn-next>${nextHtml}</button></div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Draws the game into element and runs it; calls over() the moment the run
// is over (for the Daily set, once the last reveal has come back, so the
// server has checked every turn before the score is sent) and done() when
// the player asks for the score. leave(), when host.js passes it, takes the
// player back to the start page after a run that cannot go on. Returns
// { destroy }.
export function play(element, run, callbacks) {
  const session = run.session;
  const definition = run.definition;
  let context = run.context;
  if (context === null || context === undefined) {
    context = {};
  }
  const parts = contextParts(context);
  const isServerTurns = !parts.hasPrompts;
  const seconds = runSeconds(run);
  const timeLimit = seconds * 1000;
  const showTimer = getSettings().show_timer !== false;
  const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const uniqueId = `dn-${Math.random().toString(36).slice(2, 8)}`;
  const headingId = `${uniqueId}-heading`;

  // How many prompts this run has, the bonus included.
  let totalPrompts = 0;
  if (isServerTurns) {
    totalPrompts = parts.promptTotal;
  } else {
    totalPrompts = session.turnCount;
  }

  // A run carried on after a reload (engine/client.js startGame sets
  // run.resumed): the prompts and reveals it had already shown.
  let shownPrompts = [];
  let shownReveals = [];
  const resumed = run.resumed;
  if (resumed !== null && resumed !== undefined && typeof resumed === "object") {
    if (Array.isArray(resumed.prompts)) {
      shownPrompts = resumed.prompts.slice();
    }
    if (Array.isArray(resumed.reveals)) {
      shownReveals = resumed.reveals.slice();
    }
  }
  run.destinillion = { reveals: shownReveals, prompts: shownPrompts, seconds, isServerTurns };
  // Whether this run is kept in the browser so a reload can carry it on: a
  // ranked Daily run (see keepRun). An online Unlimited run is server-timed
  // too, but is never kept.
  const isKept = isServerTurns && Boolean(definition.daily) && Boolean(run.ticket) && !run.custom;

  let timerHiddenAttribute = "";
  if (timeLimit === 0 || !showTimer) {
    timerHiddenAttribute = " hidden";
  }
  let noLimitHtml = "";
  if (timeLimit === 0) {
    noLimitHtml = `<span class="dn-no-limit muted">No time limit</span>`;
  }
  // In a party everyone has the same time, whatever they chose for Unlimited.
  let partyTimeHtml = "";
  if (run.party && timeLimit > 0) {
    partyTimeHtml = `<span class="dn-party-time muted">${seconds} seconds a prompt for everyone</span>`;
  }
  element.innerHTML = `
    <div class="dn">
      <div class="dn-bar panel">
        <p class="dn-count"></p>
        <div class="dn-timer"${timerHiddenAttribute}>
          <span class="dn-clock"><span data-icon="timer" aria-hidden="true"></span><span class="dn-seconds"></span></span>
          <span class="dn-track" aria-hidden="true"><span class="dn-fill"></span></span>
        </div>
        ${noLimitHtml}
        ${partyTimeHtml}
      </div>
      <section class="dn-card panel">
        <div class="panel-body stack">
          <p class="dn-kind section-label"></p>
          <h2 class="dn-prompt" id="${headingId}" tabindex="-1"></h2>
          <figure class="dn-picture" hidden><img alt="The question's picture"><figcaption class="muted"></figcaption></figure>
          <div class="dn-answer">
            <div class="dn-combo"></div>
            <div class="dn-answer-row">
              <p class="dn-sent" aria-live="polite"></p>
              <button class="btn btn-outline dn-lock" type="button" disabled><span data-icon="check" aria-hidden="true"></span>Lock in</button>
            </div>
            <p class="dn-message" aria-live="polite"></p>
          </div>
        </div>
      </section>
      <div class="dn-stage"></div>
      <p class="visually-hidden dn-timer-status" role="status"></p>
    </div>`;
  hydrateIcons(element);

  const barElement = element.querySelector(".dn-bar");
  const countElement = element.querySelector(".dn-count");
  const timerElement = element.querySelector(".dn-timer");
  const secondsElement = element.querySelector(".dn-seconds");
  const fillElement = element.querySelector(".dn-fill");
  const cardElement = element.querySelector(".dn-card");
  const kindElement = element.querySelector(".dn-kind");
  const promptElement = element.querySelector(".dn-prompt");
  const pictureElement = element.querySelector(".dn-picture");
  const answerElement = element.querySelector(".dn-answer");
  const comboElement = element.querySelector(".dn-combo");
  const sentElement = element.querySelector(".dn-sent");
  const lockButton = element.querySelector(".dn-lock");
  const messageElement = element.querySelector(".dn-message");
  const stage = element.querySelector(".dn-stage");
  const timerStatus = element.querySelector(".dn-timer-status");

  // "loading" (waiting for a prompt), "open", "locking" (waiting for a
  // reveal), "reveal", "error" or "gone" (destroyed).
  let phase = "loading";
  // The prompt being played (0-based), and its view once it is known.
  let promptIndex = 0;
  let currentPrompt = null;
  // The name box for the open prompt, or null.
  let combo = null;
  // The entries of the open prompt's kind once loaded, for the time-out.
  let currentEntries = null;
  // Promises of the names by id for each kind, for the reveals.
  const namesByKind = new Map();
  // The name last sent for the open prompt, and how many sends it has had.
  let lastSentName = "";
  let sendCount = 0;
  // Which spoken warnings were given for the open prompt.
  let warningsGiven = new Set();
  // The timers: the logic tick and the bar's animation frame.
  let tickTimer = null;
  let frameRequest = null;
  // Daily: the open prompt's deadline on the session's clock (elapsed()
  // milliseconds), from the server's own count of the time left, or null
  // until the server has said.
  let serverDeadline = null;
  // Daily: whether the open prompt's time ran out on the server's clock, so
  // it is being locked with no answer (see lockTimedOut).
  let isTimingOut = false;
  // The server's turn requests run one at a time, in order.
  let turnQueue = Promise.resolve();
  // Whether over() has been called.
  let isOverReported = false;

  // Names by id for a kind, loaded once (a failed load gives an empty map).
  function namesFor(kind) {
    if (!namesByKind.has(kind)) {
      const loading = Promise.resolve()
        .then(() => {
          return loadKindEntries(kind);
        })
        .then((entries) => {
          return idIndex(entries);
        })
        .catch(() => {
          return new Map();
        });
      namesByKind.set(kind, loading);
    }
    return namesByKind.get(kind);
  }

  // Tells host.js the run is over, once.
  function reportOver() {
    if (isOverReported) {
      return;
    }
    isOverReported = true;
    callbacks.over();
  }

  // The point in the log where the open (or just locked) prompt began: just
  // after the last { next }, or 0 for the first prompt. The server's
  // checkpoint ends there until the prompt is locked.
  function promptStartLength() {
    for (let entryIndex = session.log.length - 1; entryIndex >= 0; entryIndex -= 1) {
      const action = session.log[entryIndex][2];
      if (action !== null && typeof action === "object" && action.next === true) {
        return entryIndex + 1;
      }
    }
    return 0;
  }

  // Keeps a ranked Daily run in the browser (engine/client.js
  // saveUnfinishedRun) with what was shown so far, so a reload can carry it
  // on: until the day's reset or the ticket's 6 hours, whichever is first.
  function keepRun() {
    if (!isKept || phase === "gone") {
      return;
    }
    let until = Date.parse(run.ticket.started_at) + TICKET_MILLISECONDS;
    const runDay = runDayOf(run);
    if (runDay !== null) {
      try {
        until = Math.min(until, dayWindow(runDay).end);
      } catch {
        // A day that is not a date: the ticket's time stands.
      }
    }
    if (!Number.isFinite(until)) {
      return;
    }
    saveUnfinishedRun(run, { until, extra: { prompts: run.destinillion.prompts, reveals: run.destinillion.reveals } });
  }

  // Takes a move and keeps the run (see keepRun). Returns whether it was taken.
  function act(action) {
    const isTaken = session.act(action);
    if (isTaken) {
      keepRun();
    }
    return isTaken;
  }

  // Asks the server for the next step of a run whose prompts it hands out
  // (Daily, online Unlimited): sends the log so far and gets back either an
  // open prompt or a reveal. Requests run in order.
  // Resolves to { reply, sentElapsed }: the server's reply and the session's
  // elapsed() when the request was sent.
  function requestTurn() {
    const request = turnQueue.then(async () => {
      if (!run.ticket) {
        let offlineText = "This set needs a connection.";
        if (definition.daily) {
          offlineText = "The daily set needs a connection. Unlimited works offline.";
        }
        const offlineError = new Error(offlineText);
        offlineError.code = "offline";
        throw offlineError;
      }
      const packed = await packLog(session.log);
      const sentElapsed = session.elapsed();
      const reply = await call("POST", "/api/destinillion/turn", { game_id: run.ticket.game_id, client_key: clientKey(), log: packed }, { timeout: 12000 });
      return { reply, sentElapsed };
    });
    turnQueue = request.catch(() => {
      return null;
    });
    return request;
  }

  // The "Prompt 3 of 7" line (or "Bonus prompt").
  function paintCount() {
    let promptCount = totalPrompts;
    if (currentPrompt !== null && currentPrompt.total) {
      promptCount = currentPrompt.total;
    }
    if (currentPrompt !== null && currentPrompt.isBonus) {
      countElement.textContent = "Bonus prompt";
    } else {
      countElement.textContent = `Prompt ${promptIndex + 1} of ${Math.min(promptCount, PROMPT_COUNT)}`;
    }
  }

  // Stops the timer's tick and animation.
  function stopTimer() {
    if (tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
  }

  // Milliseconds left on the open prompt (Infinity with no limit). Daily:
  // the sooner of the prompt's own clock in the log (the server holds the
  // log to it) and the server's count of the time left, if it gave one.
  function millisecondsLeft() {
    if (timeLimit === 0) {
      return Infinity;
    }
    let left = timeLimit - session.turnElapsed();
    if (serverDeadline !== null) {
      left = Math.min(left, serverDeadline - session.elapsed());
    }
    return left;
  }

  // Takes the server's count of the time left from an "open" reply (see
  // requestTurn): the deadline is counted from when the request was sent, so
  // the round trip never adds time.
  function takeServerTime(turnReply) {
    const milliseconds = turnReply.reply.milliseconds;
    if (typeof milliseconds === "number" && Number.isFinite(milliseconds)) {
      serverDeadline = turnReply.sentElapsed + Math.max(0, milliseconds);
    }
  }

  // Moves the bar every frame (once a second with reduced motion).
  function paintBar() {
    frameRequest = null;
    if (phase !== "open" && phase !== "loading") {
      return;
    }
    if (timeLimit > 0 && !isReducedMotion) {
      const left = Math.max(0, millisecondsLeft());
      fillElement.style.transform = `scaleX(${left / timeLimit})`;
    }
    frameRequest = requestAnimationFrame(paintBar);
  }

  // The timer's logic: the seconds shown, the spoken warnings, Lock in
  // turning on after a moment, and the time-out.
  function tick() {
    if (phase !== "open" && phase !== "loading") {
      return;
    }
    lockButton.disabled = phase !== "open" || session.turnElapsed() < LOCK_DELAY_MILLISECONDS;
    if (timeLimit === 0) {
      return;
    }
    const left = millisecondsLeft();
    const wholeSeconds = Math.max(0, Math.ceil(left / 1000));
    secondsElement.textContent = `${wholeSeconds} s`;
    timerElement.classList.toggle("is-low", left <= 5000);
    if (isReducedMotion) {
      fillElement.style.transform = `scaleX(${wholeSeconds / seconds})`;
    }
    for (const warning of TIME_WARNINGS) {
      if (left <= warning.milliseconds && left > 0 && !warningsGiven.has(warning.milliseconds) && timeLimit > warning.milliseconds) {
        warningsGiven.add(warning.milliseconds);
        timerStatus.textContent = warning.text;
      }
    }
    if (left <= 0) {
      timeUp();
    }
  }

  // Starts the timer for the prompt that is opening.
  function startTimer() {
    stopTimer();
    warningsGiven = new Set();
    // Each prompt's warnings must be new text, or a screen reader that skips
    // an unchanged live region would stay silent ("10 seconds left" again).
    timerStatus.textContent = "";
    timerElement.classList.remove("is-low", "is-stopped");
    fillElement.style.transform = "scaleX(1)";
    tick();
    tickTimer = setInterval(tick, TICK_MILLISECONDS);
    frameRequest = requestAnimationFrame(paintBar);
  }

  // Scrolls an element into view below the sticky timer bar: its
  // scroll-margin-top is the bar's height plus the bar's own offset from the
  // top, so scrollIntoView never leaves its first line under the bar.
  function scrollBelowBar(target) {
    const barTop = parseFloat(getComputedStyle(barElement).top);
    let stickyOffset = 0;
    if (Number.isFinite(barTop)) {
      stickyOffset = barTop;
    }
    target.style.scrollMarginTop = `${Math.ceil(stickyOffset + barElement.offsetHeight + 8)}px`;
    target.scrollIntoView({ block: "nearest" });
  }

  // Shows a message under the box (an empty text clears it).
  function showMessage(text) {
    messageElement.textContent = text;
  }

  // Takes a name from the box: sends it as the answer, unless nothing
  // matched (then the last answer stands and the player is told why).
  function onSend(name, typed) {
    if (phase !== "open" || isTimingOut) {
      return;
    }
    if (!name) {
      if (typed.trim()) {
        showMessage(`No name matches "${typed.trim()}". Pick one from the suggestions.`);
      } else {
        showMessage("Type a name first.");
      }
      return;
    }
    if (millisecondsLeft() <= 0) {
      timeUp();
      return;
    }
    if (name === lastSentName) {
      showMessage("");
      combo.clear();
      sentElement.textContent = `Sent: ${name}. That's already your answer.`;
      return;
    }
    if (!act({ a: name })) {
      showMessage("That answer couldn't be taken. Lock in the one you have.");
      return;
    }
    lastSentName = name;
    sendCount = sendCount + 1;
    sentElement.textContent = `Sent: ${name}`;
    showMessage("");
    combo.clear();
    if (sendCount >= MAX_SENDS) {
      combo.setDisabled(true);
      showMessage("That's the most answers one prompt takes. Lock it in.");
      lockButton.focus({ preventScroll: true });
    }
  }

  // Shows a prompt and opens the name box for it.
  function showPrompt(view) {
    if (phase === "gone") {
      return;
    }
    currentPrompt = view;
    run.destinillion.prompts[promptIndex] = view;
    keepRun();
    phase = "open";
    // A prompt carried on after a reload keeps what was already sent.
    const openState = session.state;
    lastSentName = "";
    sendCount = 0;
    if (openState.open && typeof openState.pending === "string") {
      lastSentName = openState.pending;
    }
    if (openState.open && Number.isInteger(openState.sends)) {
      sendCount = openState.sends;
    }
    currentEntries = null;
    paintCount();
    kindElement.textContent = kindLabel(view.kind);
    promptElement.textContent = view.text;
    const pictureImage = pictureElement.querySelector("img");
    if (view.imageUrl) {
      pictureImage.src = view.imageUrl;
      let creditText = "";
      if (view.imageCredit) {
        creditText = `Picture: ${view.imageCredit}`;
      }
      pictureElement.querySelector("figcaption").textContent = creditText;
      pictureElement.hidden = false;
    } else {
      pictureImage.removeAttribute("src");
      pictureElement.hidden = true;
    }
    answerElement.hidden = false;
    if (lastSentName) {
      sentElement.textContent = `Sent: ${lastSentName}`;
    } else {
      sentElement.textContent = "No answer sent yet.";
    }
    showMessage("");
    stage.innerHTML = "";
    if (combo !== null) {
      combo.destroy();
    }
    const kind = view.kind;
    namesFor(kind);
    combo = mountNameCombo(comboElement, {
      loadEntries: () => {
        return Promise.resolve(loadKindEntries(kind)).then((entries) => {
          if (currentPrompt === view) {
            currentEntries = entries;
          }
          return entries;
        });
      },
      suggest: (entries, typed) => {
        return suggest(entries, typed);
      },
      resolve: (entries, typed) => {
        return resolve(entries, typed);
      },
      onSend,
      labelledBy: headingId,
      placeholder: `Type a ${kindLabel(kind).toLowerCase()}'s name`,
      sendLabel: "Send",
      // The suggestions never cover the timer, and cover the prompt only
      // when there is no other room.
      keepClear: () => {
        return [barElement, promptElement];
      },
    });
    if (sendCount >= MAX_SENDS) {
      combo.setDisabled(true);
    }
    scrollBelowBar(cardElement);
    combo.focus();
    tick();
  }

  // Shows a prompt that is already locked (a run carried on after a reload,
  // waiting for its reveal): its words, without the name box.
  function showLockedPrompt(view) {
    currentPrompt = view;
    paintCount();
    if (view !== null) {
      kindElement.textContent = kindLabel(view.kind);
      promptElement.textContent = view.text;
    } else {
      kindElement.textContent = "";
      promptElement.textContent = "Checking your answer.";
    }
    pictureElement.hidden = true;
    answerElement.hidden = true;
    stage.innerHTML = "";
  }

  // Shows the "loading" state while a prompt is on its way.
  function showLoading() {
    phase = "loading";
    currentPrompt = null;
    paintCount();
    kindElement.textContent = "";
    promptElement.textContent = "Loading the prompt.";
    pictureElement.hidden = true;
    answerElement.hidden = true;
    stage.innerHTML = "";
  }

  // Opens prompt promptIndex: from the server for the Daily set, from the
  // context otherwise.
  async function openPrompt() {
    showLoading();
    serverDeadline = null;
    isTimingOut = false;
    startTimer();
    if (!isServerTurns) {
      showPrompt(promptView(context, promptIndex));
      return;
    }
    keepRun();
    try {
      const turnReply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      const reply = turnReply.reply;
      if (reply && reply.phase === "open" && reply.prompt) {
        if (phase === "loading") {
          takeServerTime(turnReply);
          // The time ran out while the page was closed or asleep: the
          // prompt is shown again and locked with no answer at once.
          isTimingOut = reply.isLate === true;
          showPrompt(reply.prompt);
          if (isTimingOut) {
            lockIn();
          }
        }
      } else if (reply && reply.phase === "reveal" && reply.reveal) {
        // The server already has this turn locked (a reload resumed it):
        // the prompt's words as they were shown (kept with the run), then
        // its reveal.
        stopTimer();
        let lockedView = null;
        if (shownPrompts[promptIndex]) {
          lockedView = shownPrompts[promptIndex];
        }
        showLockedPrompt(lockedView);
        showClockStopped();
        showReveal(reply.reveal, Boolean(reply.isOver), reply.isLate === true);
      } else {
        showError("The prompt didn't come through.", openPrompt);
      }
    } catch (error) {
      if (phase === "gone") {
        return;
      }
      showError(errorText(error, "The prompt needs a connection."), openPrompt, error);
    }
  }

  // Whether the open prompt may be locked now: once it is open, or while it
  // is loading when the prompt comes from the context. A prompt the server
  // hands out is never locked before it arrives: the lock would reach the
  // server ahead of the prompt's own hand-out, and the prompt's words would
  // never be shown; the server's reply says itself when the time ran out
  // meanwhile (isLate, see openPrompt).
  function canLockNow() {
    if (phase === "open") {
      return true;
    }
    if (phase === "loading" && !isServerTurns) {
      return true;
    }
    return false;
  }

  // The time is up: send a clear match still in the box (unless the tab was
  // hidden past the deadline or the page noticed too late), then lock in.
  function timeUp() {
    if (!canLockNow()) {
      return;
    }
    timerStatus.textContent = "Time's up";
    const isNoticedInTime = millisecondsLeft() > -LATE_SEND_MILLISECONDS;
    if (phase === "open" && !isTimingOut && !document.hidden && isNoticedInTime && combo !== null && currentEntries !== null && sendCount < MAX_SENDS) {
      const typed = combo.typedText();
      if (typed.trim()) {
        const result = resolve(currentEntries, typed);
        if (result && result.name && result.isStrong && result.name !== lastSentName) {
          if (act({ a: result.name })) {
            lastSentName = result.name;
            sendCount = sendCount + 1;
          }
        }
      }
    }
    lockIn();
  }

  // Shows the clock as stopped between prompts, so a frozen count is not
  // mistaken for time running.
  function showClockStopped() {
    secondsElement.textContent = "Locked";
    timerElement.classList.remove("is-low");
    timerElement.classList.add("is-stopped");
    fillElement.style.transform = "scaleX(0)";
  }

  // Daily: takes back whatever was sent for the open prompt (it never
  // reached the server in time), so the prompt is locked with no answer and
  // scores 0. The server's checkpoint ends where the prompt began, and the
  // log carries on from there.
  function dropAnswers() {
    rewindSession(session, promptStartLength());
    lastSentName = "";
    sendCount = 0;
  }

  // Closes the open prompt with the last answer sent and shows its reveal.
  // Daily, once the prompt's time ran out on the server's clock
  // (isTimingOut): with no answer, "Time ran out".
  async function lockIn() {
    if (!canLockNow()) {
      return;
    }
    stopTimer();
    showClockStopped();
    phase = "locking";
    if (combo !== null) {
      combo.setDisabled(true);
    }
    lockButton.disabled = true;
    if (isTimingOut) {
      dropAnswers();
      timerStatus.textContent = "Time ran out";
      sentElement.textContent = "Time ran out, so this prompt scores 0.";
    } else if (lastSentName) {
      sentElement.textContent = `Locked in: ${lastSentName}`;
    } else {
      sentElement.textContent = "Locked in with no answer.";
    }
    act({ lock: true });
    if (!isServerTurns) {
      const reveal = revealView(context, session.state, promptIndex);
      showReveal(reveal, session.over);
      return;
    }
    await fetchReveal();
  }

  // Asks the server for the reveal of the prompt just locked.
  // When the server says the answer came after the prompt's time ran out
  // (409 too_slow), the prompt is locked again with no answer: it scores 0
  // and the run goes on.
  async function fetchReveal() {
    phase = "locking";
    try {
      const turnReply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      const reply = turnReply.reply;
      if (reply && reply.phase === "reveal" && reply.reveal) {
        showReveal(reply.reveal, Boolean(reply.isOver), reply.isLate === true);
      } else {
        showError("The answer didn't come through.", fetchReveal);
      }
    } catch (error) {
      if (phase === "gone") {
        return;
      }
      if (error && error.code === "too_slow" && !isTimingOut) {
        relockTimedOut();
        return;
      }
      showError(errorText(error, "Your answer needs a connection to be checked."), fetchReveal, error);
    }
  }

  // The lock just sent came too late on the server's clock: takes the lock
  // and the answer back, locks again with no answer, and asks for the reveal.
  function relockTimedOut() {
    isTimingOut = true;
    dropAnswers();
    timerStatus.textContent = "Time ran out";
    sentElement.textContent = "Time ran out, so this prompt scores 0.";
    if (!act({ lock: true })) {
      showError("The prompt couldn't be closed.", null);
      return;
    }
    fetchReveal();
  }

  // Shows a reveal, moves the focus to its heading (Next is the next stop)
  // and, after the last prompt of a Daily run, tells host.js it is over.
  // isLate: the server took the lock after the prompt's time ran out (it
  // scores 0, "Time ran out").
  async function showReveal(serverReveal, isLast, isLate) {
    phase = "reveal";
    let reveal = serverReveal;
    if (isLate) {
      reveal = { ...serverReveal, isTimedOut: true };
    }
    run.destinillion.reveals[promptIndex] = reveal;
    keepRun();
    answerElement.hidden = true;
    if (combo !== null) {
      combo.destroy();
      combo = null;
    }
    let kind = "curated";
    if (currentPrompt !== null) {
      kind = currentPrompt.kind;
    }
    const names = await namesFor(kind);
    if (phase !== "reveal") {
      return;
    }
    const revealHeadingId = `${uniqueId}-reveal-${promptIndex}`;
    stage.innerHTML = revealHtml(reveal, names, isLast, revealHeadingId);
    hydrateIcons(stage);
    const nextButton = stage.querySelector("[data-dn-next]");
    nextButton.addEventListener("click", () => {
      if (isLast) {
        callbacks.done();
      } else {
        nextPrompt();
      }
    });
    const revealHeading = stage.querySelector(".dn-reveal-heading");
    revealHeading.focus({ preventScroll: true });
    scrollBelowBar(stage);
    if (isLast) {
      reportOver();
    }
  }

  // Opens the next prompt.
  function nextPrompt() {
    if (phase !== "reveal") {
      return;
    }
    if (!act({ next: true })) {
      showError("The next prompt couldn't be opened.", null);
      return;
    }
    promptIndex = promptIndex + 1;
    openPrompt();
  }

  // Goes back to the start page and has it start a game at once (see
  // pendingStartId and mountIntro), or just reloads the page when host.js
  // gave no leave().
  function leaveAndStart(modeId) {
    if (typeof callbacks.leave === "function") {
      pendingStartId = modeId;
      callbacks.leave();
    } else {
      location.reload();
    }
  }

  // Shows what went wrong, with Try again when retry is given, and a way
  // on when the run cannot go on: to the score once the run is over, "Play
  // today's new set" when the day ended under it (409 day_over), "Play
  // Unlimited" when today's ranked run was already played (409
  // played_today), otherwise back to the start. An answer that ends the run
  // for good (FINAL_TURN_ERRORS) forgets the kept run.
  function showError(text, retry, error) {
    stopTimer();
    const previousPhase = phase;
    phase = "error";
    answerElement.hidden = true;
    if (combo !== null) {
      combo.setDisabled(true);
    }
    let errorCode = "";
    if (error && typeof error.code === "string") {
      errorCode = error.code;
    }
    let isFatal = retry === null;
    if (error && error.status >= 400 && error.status < 500 && error.status !== 429 && errorCode !== "offline") {
      isFatal = true;
    }
    if (FINAL_TURN_ERRORS.includes(errorCode) && run.ticket) {
      forgetUnfinishedRun(run.ticket.game_id);
    }
    const unlimitedId = otherModeId(definition);
    let retryHtml = "";
    if (!isFatal && retry) {
      retryHtml = `<button class="btn btn-primary" type="button" data-dn-retry><span data-icon="refresh" aria-hidden="true"></span>Try again</button>`;
    }
    let leaveHtml = `<button class="btn btn-outline" type="button" data-dn-leave>Back to the start</button>`;
    if (session.over) {
      leaveHtml = `<button class="btn btn-outline" type="button" data-dn-score><span data-icon="trophy" aria-hidden="true"></span>See your score</button>`;
    } else if (errorCode === "day_over") {
      leaveHtml = `<button class="btn btn-primary" type="button" data-dn-start="${escapeHtml(definition.id)}"><span data-icon="play" aria-hidden="true"></span>Play today's new set</button>`;
    } else if (errorCode === "played_today" && unlimitedId !== null) {
      leaveHtml = `<button class="btn btn-primary" type="button" data-dn-start="${escapeHtml(unlimitedId)}"><span data-icon="play" aria-hidden="true"></span>Play Unlimited</button><button class="btn btn-outline" type="button" data-dn-leave>Back to the start</button>`;
    }
    let shownText = text;
    if (errorCode === "played_today" && unlimitedId !== null) {
      shownText = `${text} Unlimited has random practice sets, with more time if you want it.`;
    }
    // The day ending and today's run being played already are not faults,
    // just where the run stops, so they say so.
    let headingText = "Something went wrong";
    if (errorCode === "day_over") {
      headingText = "Today's set has ended";
    } else if (errorCode === "played_today") {
      headingText = "You've played today's set";
    }
    // A run that cannot go on while its next prompt was still loading: the
    // card stops saying a prompt is on its way, and the timer (frozen at
    // the full time) is hidden, so nothing looks about to start.
    if (isFatal && previousPhase === "loading" && !session.over) {
      timerElement.hidden = true;
      kindElement.textContent = "";
      promptElement.textContent = "This run has ended.";
    }
    stage.innerHTML = `
      <section class="dn-reveal dn-error panel" aria-labelledby="${uniqueId}-error">
        <div class="panel-body stack">
          <h3 class="dn-reveal-heading" id="${uniqueId}-error" tabindex="-1">${escapeHtml(headingText)}</h3>
          <p>${escapeHtml(shownText)}</p>
          <div class="row">${retryHtml}${leaveHtml}</div>
        </div>
      </section>`;
    hydrateIcons(stage);
    const retryButton = stage.querySelector("[data-dn-retry]");
    if (retryButton) {
      // Asking again is safe: the server answers the same log the same way.
      retryButton.addEventListener("click", () => {
        stage.innerHTML = "";
        retry();
      });
    }
    const leaveButton = stage.querySelector("[data-dn-leave]");
    if (leaveButton) {
      leaveButton.addEventListener("click", () => {
        if (typeof callbacks.leave === "function") {
          callbacks.leave();
        } else {
          location.reload();
        }
      });
    }
    const startButton = stage.querySelector("[data-dn-start]");
    if (startButton) {
      startButton.addEventListener("click", () => {
        leaveAndStart(startButton.getAttribute("data-dn-start"));
      });
    }
    const scoreButton = stage.querySelector("[data-dn-score]");
    if (scoreButton) {
      scoreButton.addEventListener("click", () => {
        reportOver();
        callbacks.done();
      });
    }
    stage.querySelector(".dn-reveal-heading").focus({ preventScroll: true });
  }

  // Daily: asks the server how much time the open prompt has left (a tab
  // that was hidden, or a phone that slept, may have missed its deadline).
  // Time that ran out on the server's clock locks the prompt with no answer
  // ("Time ran out", 0 points) and the run goes on; otherwise the deadline
  // follows the server's count. A failed request changes nothing: the
  // page's own clock goes on.
  async function checkWithServer() {
    const openIndex = promptIndex;
    let turnReply;
    try {
      turnReply = await requestTurn();
    } catch {
      return;
    }
    if (phase !== "open" || promptIndex !== openIndex) {
      return;
    }
    const reply = turnReply.reply;
    if (!reply || reply.phase !== "open") {
      return;
    }
    takeServerTime(turnReply);
    if (reply.isLate === true) {
      isTimingOut = true;
      lockIn();
      return;
    }
    tick();
  }

  // A tab coming back into view checks the clock at once (a hidden tab's
  // timers run late), so a prompt that ran out while hidden is locked with
  // the answer sent in time, and nothing typed is sent; the Daily set also
  // asks the server what happened meanwhile (checkWithServer).
  function onVisibilityChange() {
    if (document.hidden) {
      return;
    }
    if (phase === "open" || phase === "loading") {
      tick();
    }
    if (phase === "open" && isServerTurns) {
      checkWithServer();
    }
  }

  // Enter anywhere on the page presses Next while a reveal shows, unless the
  // player is on a control, or a replay or a dialog is open.
  function onKeyDown(event) {
    if (event.key !== "Enter" || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (phase !== "reveal") {
      return;
    }
    if (document.body.classList.contains("replaying") || document.querySelector(".modal-backdrop:not(.hidden)")) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && target.matches("input, textarea, select, button, a")) {
      return;
    }
    const nextButton = stage.querySelector("[data-dn-next]");
    if (nextButton) {
      event.preventDefault();
      nextButton.click();
    }
  }

  lockButton.addEventListener("click", () => {
    if (phase === "open" && session.turnElapsed() >= LOCK_DELAY_MILLISECONDS) {
      lockIn();
    }
  });
  document.addEventListener("visibilitychange", onVisibilityChange);
  document.addEventListener("keydown", onKeyDown);
  // Unlimited is over the moment its last prompt is locked; the Daily set
  // waits for the server's last reveal (see showReveal).
  const stopListening = session.on("over", () => {
    if (!isServerTurns) {
      reportOver();
    }
  });

  // Carries on a run after a reload (run.resumed): the server says where it
  // stands from the kept log. An open prompt is asked for again (with the
  // time the server has left on it); a prompt whose lock was the last move
  // gets its reveal (or, if the lock came too late, is locked again with no
  // answer).
  function resumeRun() {
    const state = session.state;
    let lockedCount = 0;
    if (Array.isArray(state.results)) {
      lockedCount = state.results.length;
    }
    timerStatus.textContent = "Carrying on with today's run";
    if (state.open && !session.over) {
      promptIndex = lockedCount;
      openPrompt();
      return;
    }
    promptIndex = Math.max(0, lockedCount - 1);
    let lockedView = null;
    if (shownPrompts[promptIndex]) {
      lockedView = shownPrompts[promptIndex];
    }
    showLockedPrompt(lockedView);
    showClockStopped();
    fetchReveal();
  }

  if (isServerTurns && !(totalPrompts > 0)) {
    showError("This set couldn't be read.", null);
  } else if (resumed !== null && resumed !== undefined && isServerTurns) {
    resumeRun();
  } else {
    openPrompt();
  }

  return {
    destroy() {
      phase = "gone";
      stopTimer();
      stopListening();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("keydown", onKeyDown);
      if (combo !== null) {
        combo.destroy();
        combo = null;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// The score page
// ---------------------------------------------------------------------------

// The reveals of a finished run, in order: the ones the play screen kept, or,
// for a run with the whole context and none kept, worked out from the state.
function runReveals(run) {
  if (run.destinillion && Array.isArray(run.destinillion.reveals) && run.destinillion.reveals.length > 0) {
    return run.destinillion.reveals;
  }
  const reveals = [];
  if (contextParts(run.context).hasPrompts) {
    const turnCount = run.session.turnCount;
    for (let turnIndex = 0; turnIndex < turnCount; turnIndex += 1) {
      try {
        reveals.push(revealView(run.context, run.session.state, turnIndex));
      } catch {
        break;
      }
    }
  }
  return reveals;
}

// The prompt text of a finished run's prompt, from the play screen or the context.
function runPromptText(run, turnIndex) {
  if (run.destinillion && Array.isArray(run.destinillion.prompts)) {
    const view = run.destinillion.prompts[turnIndex];
    if (view && view.text) {
      return view.text;
    }
  }
  if (contextParts(run.context).hasPrompts) {
    try {
      const view = promptView(run.context, turnIndex);
      if (view && view.text) {
        return view.text;
      }
    } catch {
      return "";
    }
  }
  return "";
}

// What a right answer was scored as, for the score page's "Scored as"
// column: the share its tier came from ("About 1 in 12 players"), or "Our
// guess: ..." when no counted player had given it yet (the share is then
// the data guess alone, as in Unlimited, whose sets never use counts).
function scoredAsText(reveal) {
  const share = oneInText(reveal.shareBasisPoints);
  if (isGuessed(reveal)) {
    return `Our guess: ${share.toLowerCase()}`;
  }
  return share;
}

// Whether a right answer's share is the data guess alone: no counted player
// had given it when the set was made (or the set has no counts at all).
function isGuessed(reveal) {
  return !(Number(reveal.players) > 0) || Number(reveal.count) === 0;
}

// Whether a run is a ranked Daily run whose live counts the score page may
// show (its prompts were counted for everyone).
function isCountedDaily(run) {
  return Boolean(run.definition && run.definition.daily && run.ticket && !run.custom);
}

// The look back on the score page: Prompt, Your answer, Tier, Base, Scored
// as, then a note on what "Scored as" means, Copy result and (Daily) the
// time to the next set. "Scored as" is the share the tier came from, frozen
// with the set (for the Daily set, when the day's set was made, the same for
// everyone). bindSummary adds, for the Daily set and clearly labelled, how
// many counted players have given the answer now. On narrow screens each row
// shows as a card, so no column hides off to the side.
export function summaryHtml(run) {
  const reveals = runReveals(run);
  const isDaily = Boolean(run.definition && run.definition.daily);
  let rarest = null;
  // Whether any right answer was scored from the data guess ("Our guess"),
  // so the note says what that means.
  let hasGuess = false;
  const rows = reveals
    .map((reveal, turnIndex) => {
      if (!reveal) {
        return "";
      }
      const promptText = runPromptText(run, turnIndex);
      let promptLabel = `${turnIndex + 1}`;
      if (reveal.isBonus) {
        promptLabel = "Bonus";
      }
      let answerHtml = `<span class="muted">No answer</span>`;
      if (reveal.isTimedOut) {
        answerHtml = `<span class="muted">Time ran out</span>`;
      } else if (reveal.answer) {
        answerHtml = escapeHtml(reveal.answer);
      }
      let tierHtml = "";
      let playersHtml = "";
      if (reveal.isBonus) {
        if (reveal.isRight) {
          tierHtml = tierChipHtml("bonus", "Right");
        } else {
          tierHtml = tierChipHtml("none", "Missed");
        }
        let rightAnswer = "";
        if (reveal.rightAnswer) {
          rightAnswer = reveal.rightAnswer;
        }
        playersHtml = `<span class="muted">It was ${escapeHtml(rightAnswer)}</span>`;
      } else if (reveal.isRight) {
        tierHtml = tierChipHtml(reveal.tier, reveal.tierLabel);
        playersHtml = `<span class="dn-scored-as">${escapeHtml(scoredAsText(reveal))}</span>`;
        if (isGuessed(reveal)) {
          hasGuess = true;
        }
        if (rarest === null || Number(reveal.shareBasisPoints) < Number(rarest.shareBasisPoints)) {
          rarest = reveal;
        }
      } else if (reveal.answer) {
        tierHtml = tierChipHtml("none", "Miss");
        playersHtml = `<span class="muted">Not on the list</span>`;
      } else {
        tierHtml = tierChipHtml("none", "Miss");
        playersHtml = `<span class="muted">Nothing to count</span>`;
      }
      // data-label names each cell's column where narrow screens show a row
      // as a card (css/play.css). The roles keep it a table for screen
      // readers when CSS draws it as blocks (some browsers drop the table
      // meaning then).
      return `<tr role="row"><td role="cell" data-label="#">${promptLabel}</td><td role="cell" class="dn-summary-prompt" data-label="Prompt">${escapeHtml(promptText)}</td><td role="cell" data-label="Your answer">${answerHtml}</td><td role="cell" data-label="Tier">${tierHtml}</td><td role="cell" class="num" data-label="Base">${Number(reveal.base).toLocaleString()}</td><td role="cell" data-label="Scored as" data-dn-players="${turnIndex}"><span class="dn-scored-cell">${playersHtml}</span></td></tr>`;
    })
    .join("");
  let rarestHtml = "";
  if (rarest !== null) {
    rarestHtml = `<p class="dn-rarest">Your rarest find: <strong>${escapeHtml(rarest.answer)}</strong> ${tierChipHtml(rarest.tier, rarest.tierLabel)}</p>`;
  }
  // What "Scored as" means, and (Daily) what "Now" means.
  let scoredNoteHtml = `<p class="muted dn-scored-note">Scored as: how rare the answer was by our own guess, made from the info base and, where we have them, how often the Destiny wikis mention each answer. Unlimited sets don't use the answer percentages.</p>`;
  if (isDaily) {
    scoredNoteHtml = `<p class="muted dn-scored-note">Scored as: the share of players who had given that answer when the set was made. It stays the same all day, so everyone who plays the set is scored the same way.`;
    if (hasGuess) {
      scoredNoteHtml = `${scoredNoteHtml} "Our guess" means no counted player had given that answer yet when the set was made, so its share came from our own guess (made from the info base and, where we have them, how often the Destiny wikis mention each answer).`;
    }
    if (isCountedDaily(run)) {
      scoredNoteHtml = `${scoredNoteHtml} Now: how many counted players have given it so far. That number keeps changing as more Guardians play, and doesn't change your score.`;
    }
    scoredNoteHtml = `${scoredNoteHtml}</p>`;
  }
  let nextSetHtml = "";
  let countNoteHtml = "";
  if (run.definition && run.definition.daily) {
    nextSetHtml = `<p class="muted dn-next-set">The next Daily set comes in <span class="dn-next-set-time">${escapeHtml(timeToNextSet())}</span>.</p>`;
  } else {
    // Whether this practice run helps the percentages (bindSummary fills it in).
    countNoteHtml = `<p class="muted dn-count-note"></p>`;
  }
  return `
    <section class="panel dn-summary">
      <h2 class="panel-head" id="dn-summary-heading">Your answers</h2>
      <div class="panel-body stack">
        ${rarestHtml}
        <div class="table-wrap dn-summary-wrap" role="region" aria-labelledby="dn-summary-heading" tabindex="0"><table class="data-table dn-summary-table" role="table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">#</th><th role="columnheader" scope="col">Prompt</th><th role="columnheader" scope="col">Your answer</th><th role="columnheader" scope="col">Tier</th><th role="columnheader" scope="col" class="num">Base</th><th role="columnheader" scope="col">Scored as</th></tr></thead>
          <tbody role="rowgroup">${rows}</tbody>
        </table></div>
        ${scoredNoteHtml}
        <div class="row">
          <button class="btn btn-outline" type="button" data-dn-copy><span data-icon="copy" aria-hidden="true"></span>Copy result</button>
        </div>
        <p class="muted dn-copy-status" role="status"></p>
        ${nextSetHtml}
        ${countNoteHtml}
      </div>
    </section>`;
}

// The text Copy result puts on the clipboard: the game and day, the score,
// one letter per prompt (E L R U C, "·" for a miss, "+B" for a right bonus)
// and the game's link. Never the answers.
function resultText(run, result, reveals) {
  const marks = reveals.map(revealMark);
  let heading = "Destinillion Unlimited";
  if (run.definition && run.definition.daily) {
    const runDay = runDayOf(run);
    heading = "Destinillion";
    if (runDay !== null) {
      heading = `Destinillion ${formatDay(runDay)}`;
    }
  }
  let score = 0;
  if (result && result.score) {
    score = Number(result.score);
  }
  let gameId = "destinillion";
  if (run.definition && run.definition.variantOf) {
    gameId = run.definition.variantOf;
  } else if (run.definition && run.definition.id) {
    gameId = run.definition.id;
  }
  return `${heading} · ${score.toLocaleString()}\n${marksText(marks)}\n${location.origin}/games/${gameId}`;
}

// The live "Now: 3 of 12 players" text for one prompt of a Daily run: how
// many counted players have given this answer so far, from POST
// /api/destinillion/stats. Kept apart from "Scored as" (and labelled), as it
// keeps changing and is not what the score used. null for a miss, or when
// nobody is counted yet.
function nowPlayersText(stat, reveal) {
  const count = Number(stat.count);
  const players = Number(stat.players);
  if (!reveal.isRight || !(players > 0) || !(count >= 0)) {
    return null;
  }
  let playerWord = "players";
  if (players === 1) {
    playerWord = "player";
  }
  return `Now: ${count.toLocaleString()} of ${players.toLocaleString()} ${playerWord} so far`;
}

// The line the score page says about whether a finished Unlimited run is in
// the answer counts: the server's verdict (result.counting) when it gave
// one, otherwise why the run never counts (party, offline, pasted seed).
// "" for a Daily run, whose page says nothing about it (a ranked Daily run
// always counts, once a day, in finish.js).
function countNoteText(run, result) {
  if (run.definition && run.definition.daily) {
    return "";
  }
  let counting = null;
  if (result && typeof result.counting === "string") {
    counting = result.counting;
  }
  if (counting === "counted") {
    return "This run counts toward the answer percentages. Thanks for helping.";
  }
  if (counting === "late") {
    return `This run doesn't count toward the answer percentages: an answer was locked in after ${PROMPT_SECONDS} seconds.`;
  }
  if (counting === "unchecked") {
    return "This run doesn't count toward the answer percentages: not every prompt was timed by the server.";
  }
  if (counting === "unavailable") {
    return "This run couldn't be counted toward the answer percentages this time.";
  }
  if (run.party) {
    return "Party runs don't count toward the answer percentages.";
  }
  if (!run.ticket) {
    return "Offline runs don't count toward the answer percentages.";
  }
  if (run.custom) {
    return "Runs from a pasted seed don't count toward the answer percentages.";
  }
  return "This run doesn't count toward the answer percentages.";
}

// Optional host.js hook: wires the score page's own parts after it is drawn:
// whether an Unlimited run counted toward the percentages (the finish's
// counting), the Daily set's live "Now: 3 of 12 players so far" under
// "Scored as", from POST /api/destinillion/stats, Copy result,
// the "Next set in ..." line for Daily, remembering today's Daily run, and
// hiding the replay and seed buttons for today's Daily set until the next
// reset (today's set must not leak). Returns { destroy }.
export function bindSummary(element, run, result) {
  const reveals = runReveals(run);
  let isAlive = true;
  const isDaily = Boolean(run.definition && run.definition.daily);
  const today = dayOf(Date.now());
  // The run's day: start.js names it for a Daily run; the context has it too.
  const runDay = runDayOf(run);
  // What the page says about whether an Unlimited run is in the answer counts.
  const countNote = element.querySelector(".dn-count-note");
  if (countNote) {
    const noteText = countNoteText(run, result);
    countNote.textContent = noteText;
    countNote.hidden = noteText === "";
  }

  // Copy result.
  const copyButton = element.querySelector("[data-dn-copy]");
  const copyStatus = element.querySelector(".dn-copy-status");
  if (copyButton) {
    copyButton.addEventListener("click", async () => {
      const didCopy = await copyText(resultText(run, result, reveals));
      if (!isAlive || !copyStatus) {
        return;
      }
      if (didCopy) {
        copyStatus.textContent = "Copied. Your answers stay secret.";
      } else {
        copyStatus.textContent = "The result couldn't be copied.";
      }
    });
  }

  // Today's Daily set stays secret until the reset: no replay, no seed.
  if (isDaily && runDay !== null && runDay >= today) {
    for (const selector of ["[data-replay]", "[data-share]", "[data-seed]"]) {
      const button = element.querySelector(selector);
      if (button) {
        button.hidden = true;
      }
    }
    const actions = element.querySelector(".play-actions");
    if (actions && !element.querySelector(".dn-locked-note")) {
      actions.insertAdjacentHTML("afterend", `<p class="muted dn-locked-note">The replay and the seed can be shared after the 17:00 UTC reset, so nobody sees today's set early.</p>`);
    }
  }

  // Remember a finished, ranked Daily run for the start page.
  if (isDaily && run.ticket && !run.custom && runDay !== null && result) {
    writeStored(DAILY_STORAGE_KEY, { day: runDay, score: Number(result.score), tiers: reveals.map(revealMark) });
  }

  // The time to the next set, kept fresh.
  let nextSetTimer = null;
  const nextSetElement = element.querySelector(".dn-next-set-time");
  if (nextSetElement) {
    nextSetTimer = setInterval(() => {
      nextSetElement.textContent = timeToNextSet();
    }, 30000);
  }

  // Live counts, for a ranked Daily run only: Unlimited sets are scored
  // from the data guess alone, so counts would only confuse there.
  // The server works the answers out from the run's stored log, so none are
  // sent.
  if (isCountedDaily(run) && reveals.length > 0) {
    call("POST", "/api/destinillion/stats", { game_id: run.ticket.game_id, client_key: clientKey() }, { timeout: 10000 })
      .then((data) => {
        if (!isAlive || !data || !Array.isArray(data.prompts)) {
          return;
        }
        let rarityIndex = 0;
        reveals.forEach((reveal, turnIndex) => {
          if (!reveal || reveal.isBonus) {
            return;
          }
          const stat = data.prompts[rarityIndex];
          rarityIndex += 1;
          if (!stat) {
            return;
          }
          const text = nowPlayersText(stat, reveal);
          const cell = element.querySelector(`[data-dn-players="${turnIndex}"] .dn-scored-cell`);
          if (text !== null && cell && !cell.querySelector(".dn-now")) {
            const nowLine = document.createElement("span");
            nowLine.className = "dn-now muted";
            nowLine.textContent = text;
            cell.append(nowLine);
          }
        });
      })
      .catch(() => {
        // "Scored as" stays; "Now" is only an extra.
      });
  }

  return {
    destroy() {
      isAlive = false;
      if (nextSetTimer !== null) {
        clearInterval(nextSetTimer);
      }
    },
  };
}
