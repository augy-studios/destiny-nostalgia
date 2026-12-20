// Destinillion's play screen, for both the Daily and the Unlimited game (see
// js/play/host.js for the play-module contract). The rules and the name lists
// come from js/games/destinillion.js and js/games/destinillion-names.js; this
// draws the prompt, the timer, the name box (js/play/name-combo.js), the
// reveal and the score page's extras.
//
// Daily: the run's context has no prompts (see the client context in
// js/games/destinillion.js). Each prompt comes from POST
// /api/destinillion/turn with the packed log so far, once on opening (the
// first prompt, and after each { next }) and once after each { lock }, whose
// reply is the reveal. Unlimited (and party games, and practice sets from a
// pasted seed) hold the whole context, so promptView and revealView are
// worked out here in the browser. Which way a run goes is decided by the
// context itself: a context with prompts (q) is played here, one without
// asks the server.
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

import { call, clientKey, errorText } from "../api.js";
import { getSettings } from "../settings.js";
import { copyText, escapeHtml, formatDay, hydrateIcons } from "../ui.js";
import { packLog } from "../engine/record.js";
import { BONUS_BASE, MAX_SENDS, PROMPT_COUNT, PROMPT_SECONDS, RARITY_TIERS, dayOf, dayWindow, loadKindEntries, promptView, revealView } from "../games/destinillion.js";
import { answerId, idIndex, resolve, suggest } from "../games/destinillion-names.js";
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
    <p><strong>Daily</strong>: one set for everyone, ${seconds} seconds a prompt, new every day at 17:00 UTC. One ranked run a day. <strong>Unlimited</strong>: random practice sets, never ranked, with ${PROMPT_SECONDS} seconds, 60 seconds or no time limit.</p>
    <p>Some sets end with a bonus prompt from the community's questions: a right answer is worth ${BONUS_BASE} points before the bonus for later prompts.</p>`;
}

// Optional host.js hook: extras on the start page under the start panel.
// Daily: "Today's set · new set in 3 h 12 min", "You played today: 6,412"
// from localStorage, and a Play Unlimited button when the Daily set cannot be
// started. Unlimited: "Practice sets. Not ranked." and the time per prompt.
// It follows the start panel's Mode radio buttons. Returns { destroy }.
export function mountIntro(element, gameDefinition) {
  let unlimitedId = null;
  if (Array.isArray(gameDefinition.variants)) {
    const otherIds = gameDefinition.variants.filter((variantId) => {
      return variantId !== gameDefinition.id;
    });
    if (otherIds.length > 0) {
      unlimitedId = otherIds[0];
    }
  }
  const timeChoicesHtml = TIME_CHOICES.map((choice) => {
    return `<label class="mode-btn dn-time-choice"><input class="visually-hidden" type="radio" name="dn-time" value="${choice.seconds}"><span>${escapeHtml(choice.label)}</span></label>`;
  }).join("");
  element.innerHTML = `
    <section class="panel dn-intro">
      <div class="panel-body stack">
        <div class="dn-intro-daily stack">
          <p class="dn-intro-line"><span data-icon="clock" aria-hidden="true"></span><span>Today's set. A new one comes in <span class="dn-intro-reset"></span>.</span></p>
          <p class="dn-intro-played" hidden></p>
          <div class="dn-intro-offer stack" hidden>
            <p class="muted">Unlimited plays random practice sets, with more time if you want it.</p>
            <button class="btn btn-outline" type="button" data-dn-unlimited><span data-icon="play" aria-hidden="true"></span>Play Unlimited</button>
          </div>
          <p class="muted dn-intro-more">Need more time? Unlimited lets you take 60 seconds a prompt, or as long as you like.</p>
        </div>
        <div class="dn-intro-unlimited stack" hidden>
          <p class="dn-intro-line"><span data-icon="refresh" aria-hidden="true"></span><span>Practice sets. Not ranked.</span></p>
          <fieldset class="dn-time">
            <legend class="field-label">Time per prompt</legend>
            <div class="segmented">${timeChoicesHtml}</div>
          </fieldset>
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
    const isPlayedToday = record !== null && typeof record === "object" && record.day === dayOf(Date.now());
    playedElement.hidden = !isPlayedToday;
    if (isPlayedToday) {
      let marks = [];
      if (Array.isArray(record.tiers)) {
        marks = record.tiers;
      }
      // The marks are letters and dots: a screen reader gets them in words.
      playedElement.innerHTML = `<strong>You played today: ${escapeHtml(Number(record.score).toLocaleString())}</strong> <span class="dn-marks" role="img" aria-label="${escapeHtml(marksWords(marks))}">${escapeHtml(marksText(marks))}</span>`;
    }
    offerElement.hidden = !(isDaily && unlimitedId !== null && (isPlayedToday || isStartErrorShowing()));
    // The offer already says Unlimited has more time: one pitch is enough.
    moreTimeElement.hidden = !offerElement.hidden;
    paintTimeChoice();
  }

  // Switches the start panel to Unlimited and starts it.
  function playUnlimited() {
    const unlimitedRadio = startArea.querySelector(`.start-variant input[value="${unlimitedId}"]`);
    if (!unlimitedRadio) {
      return;
    }
    unlimitedRadio.checked = true;
    unlimitedRadio.dispatchEvent(new Event("change", { bubbles: true }));
    const playButton = startArea.querySelector("[data-play]");
    if (playButton) {
      playButton.click();
    }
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
// js/games/destinillion.js); names maps answer ids to names (or is null);
// isLast says whether this was the last prompt.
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
    if (answerText) {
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

  let nextHtml = `Next prompt<span data-icon="chevronRight" aria-hidden="true"></span>`;
  if (isLast) {
    nextHtml = `<span data-icon="trophy" aria-hidden="true"></span>See your score`;
  }
  return `
    <section class="dn-reveal panel" data-tier="${escapeHtml(tierAttribute)}" aria-labelledby="${headingId}">
      <div class="panel-body stack">
        <h3 class="dn-reveal-heading" id="${headingId}" tabindex="-1">${escapeHtml(headingText)}</h3>
        ${resultHtml}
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

  run.destinillion = { reveals: [], prompts: [], seconds, isServerTurns };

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

  // Asks the server for the next step of a Daily run: sends the log so far
  // and gets back either an open prompt or a reveal. Requests run in order.
  function requestTurn() {
    const request = turnQueue.then(async () => {
      if (!run.ticket) {
        const offlineError = new Error("The daily set needs a connection. Unlimited works offline.");
        offlineError.code = "offline";
        throw offlineError;
      }
      const packed = await packLog(session.log);
      return call("POST", "/api/destinillion/turn", { game_id: run.ticket.game_id, client_key: clientKey(), log: packed }, { timeout: 12000 });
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

  // Milliseconds left on the open prompt (Infinity with no limit).
  function millisecondsLeft() {
    if (timeLimit === 0) {
      return Infinity;
    }
    return timeLimit - session.turnElapsed();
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
    if (phase !== "open") {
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
    if (!session.act({ a: name })) {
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
    phase = "open";
    lastSentName = "";
    sendCount = 0;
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
    sentElement.textContent = "No answer sent yet.";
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
    scrollBelowBar(cardElement);
    combo.focus();
    tick();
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
    startTimer();
    if (!isServerTurns) {
      showPrompt(promptView(context, promptIndex));
      return;
    }
    try {
      const reply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      if (reply && reply.phase === "open" && reply.prompt) {
        if (phase === "loading") {
          showPrompt(reply.prompt);
        }
      } else if (reply && reply.phase === "reveal" && reply.reveal) {
        // The server already has this turn locked (a reload resumed it).
        stopTimer();
        showReveal(reply.reveal, Boolean(reply.isOver));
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

  // The time is up: send a clear match still in the box (unless the tab was
  // hidden past the deadline or the page noticed too late), then lock in.
  function timeUp() {
    if (phase !== "open" && phase !== "loading") {
      return;
    }
    timerStatus.textContent = "Time's up";
    const isNoticedInTime = millisecondsLeft() > -LATE_SEND_MILLISECONDS;
    if (phase === "open" && !document.hidden && isNoticedInTime && combo !== null && currentEntries !== null && sendCount < MAX_SENDS) {
      const typed = combo.typedText();
      if (typed.trim()) {
        const result = resolve(currentEntries, typed);
        if (result && result.name && result.isStrong && result.name !== lastSentName) {
          if (session.act({ a: result.name })) {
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

  // Closes the open prompt with the last answer sent and shows its reveal.
  async function lockIn() {
    if (phase !== "open" && phase !== "loading") {
      return;
    }
    stopTimer();
    showClockStopped();
    phase = "locking";
    if (combo !== null) {
      combo.setDisabled(true);
    }
    lockButton.disabled = true;
    if (lastSentName) {
      sentElement.textContent = `Locked in: ${lastSentName}`;
    } else {
      sentElement.textContent = "Locked in with no answer.";
    }
    session.act({ lock: true });
    if (!isServerTurns) {
      const reveal = revealView(context, session.state, promptIndex);
      showReveal(reveal, session.over);
      return;
    }
    await fetchReveal();
  }

  // Asks the server for the reveal of the prompt just locked.
  async function fetchReveal() {
    phase = "locking";
    try {
      const reply = await requestTurn();
      if (phase === "gone") {
        return;
      }
      if (reply && reply.phase === "reveal" && reply.reveal) {
        showReveal(reply.reveal, Boolean(reply.isOver));
      } else {
        showError("The answer didn't come through.", fetchReveal);
      }
    } catch (error) {
      if (phase === "gone") {
        return;
      }
      showError(errorText(error, "Your answer needs a connection to be checked."), fetchReveal, error);
    }
  }

  // Shows a reveal, moves the focus to its heading (Next is the next stop)
  // and, after the last prompt of a Daily run, tells host.js it is over.
  async function showReveal(reveal, isLast) {
    phase = "reveal";
    run.destinillion.reveals[promptIndex] = reveal;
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
    if (!session.act({ next: true })) {
      showError("The next prompt couldn't be opened.", null);
      return;
    }
    promptIndex = promptIndex + 1;
    openPrompt();
  }

  // Shows what went wrong, with Try again when retry is given, and a way
  // back to the start (or to the score, once the run is over) when the run
  // cannot go on.
  function showError(text, retry, error) {
    stopTimer();
    phase = "error";
    answerElement.hidden = true;
    if (combo !== null) {
      combo.setDisabled(true);
    }
    let isFatal = retry === null;
    let shownText = text;
    if (error && error.code === "too_slow") {
      isFatal = true;
      shownText = `${text} This run can't be scored.`;
    } else if (error && error.status >= 400 && error.status < 500 && error.status !== 429 && error.code !== "offline") {
      isFatal = true;
    }
    let retryHtml = "";
    if (!isFatal && retry) {
      retryHtml = `<button class="btn btn-primary" type="button" data-dn-retry><span data-icon="refresh" aria-hidden="true"></span>Try again</button>`;
    }
    let leaveHtml = `<button class="btn btn-outline" type="button" data-dn-leave>Back to the start</button>`;
    if (session.over) {
      leaveHtml = `<button class="btn btn-outline" type="button" data-dn-score><span data-icon="trophy" aria-hidden="true"></span>See your score</button>`;
    }
    stage.innerHTML = `
      <section class="dn-reveal dn-error panel" aria-labelledby="${uniqueId}-error">
        <div class="panel-body stack">
          <h3 class="dn-reveal-heading" id="${uniqueId}-error" tabindex="-1">Something went wrong</h3>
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
    const scoreButton = stage.querySelector("[data-dn-score]");
    if (scoreButton) {
      scoreButton.addEventListener("click", () => {
        reportOver();
        callbacks.done();
      });
    }
    stage.querySelector(".dn-reveal-heading").focus({ preventScroll: true });
  }

  // A tab coming back into view checks the clock at once (a hidden tab's
  // timers run late), so a prompt that ran out while hidden is locked with
  // the answer sent in time, and nothing typed is sent.
  function onVisibilityChange() {
    if (phase === "open" || phase === "loading") {
      tick();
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

  if (isServerTurns && !(totalPrompts > 0)) {
    showError("This set couldn't be read.", null);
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

// The look back on the score page: Prompt, Your answer, Tier, Base, Players
// so far, then Copy result and (Daily) the time to the next set. On narrow
// screens each row shows as a card, so no column hides off to the side.
// bindSummary fills in the live "Players so far" and wires the buttons.
export function summaryHtml(run) {
  const reveals = runReveals(run);
  let rarest = null;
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
      if (reveal.answer) {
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
        playersHtml = escapeHtml(oneInText(reveal.shareBasisPoints));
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
      return `<tr role="row"><td role="cell" data-label="#">${promptLabel}</td><td role="cell" class="dn-summary-prompt" data-label="Prompt">${escapeHtml(promptText)}</td><td role="cell" data-label="Your answer">${answerHtml}</td><td role="cell" data-label="Tier">${tierHtml}</td><td role="cell" class="num" data-label="Base">${Number(reveal.base).toLocaleString()}</td><td role="cell" data-label="Players so far" data-dn-players="${turnIndex}">${playersHtml}</td></tr>`;
    })
    .join("");
  let rarestHtml = "";
  if (rarest !== null) {
    rarestHtml = `<p class="dn-rarest">Your rarest find: <strong>${escapeHtml(rarest.answer)}</strong> ${tierChipHtml(rarest.tier, rarest.tierLabel)}</p>`;
  }
  let nextSetHtml = "";
  if (run.definition && run.definition.daily) {
    nextSetHtml = `<p class="muted dn-next-set">The next Daily set comes in <span class="dn-next-set-time">${escapeHtml(timeToNextSet())}</span>.</p>`;
  }
  return `
    <section class="panel dn-summary">
      <h2 class="panel-head" id="dn-summary-heading">Your answers</h2>
      <div class="panel-body stack">
        ${rarestHtml}
        <div class="table-wrap dn-summary-wrap" role="region" aria-labelledby="dn-summary-heading" tabindex="0"><table class="data-table dn-summary-table" role="table">
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">#</th><th role="columnheader" scope="col">Prompt</th><th role="columnheader" scope="col">Your answer</th><th role="columnheader" scope="col">Tier</th><th role="columnheader" scope="col" class="num">Base</th><th role="columnheader" scope="col">Players so far</th></tr></thead>
          <tbody role="rowgroup">${rows}</tbody>
        </table></div>
        <div class="row">
          <button class="btn btn-outline" type="button" data-dn-copy><span data-icon="copy" aria-hidden="true"></span>Copy result</button>
        </div>
        <p class="muted dn-copy-status" role="status"></p>
        ${nextSetHtml}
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

// The live "Players so far" text for one prompt: how many counted players
// gave this answer, from POST /api/destinillion/stats.
function livePlayersText(stat, reveal) {
  const count = Number(stat.count);
  const players = Number(stat.players);
  if (!reveal.isRight || !(players > 0)) {
    return null;
  }
  if (count <= 0) {
    return "No counted player yet";
  }
  if (count === 1) {
    return "Only you so far";
  }
  const countText = `${count.toLocaleString()} of ${players.toLocaleString()}`;
  const oneIn = Math.max(1, Math.round(players / count));
  if (oneIn === 1) {
    return `Almost every player (${countText})`;
  }
  return `1 in ${oneIn.toLocaleString()} players (${countText})`;
}

// Optional host.js hook: wires the score page's own parts after it is drawn:
// live "1 in N players so far" from POST /api/destinillion/stats, Copy result,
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

  // Live counts, for a run the server knows.
  if (run.ticket && reveals.length > 0) {
    const answers = [];
    for (const reveal of reveals) {
      if (reveal && !reveal.isBonus) {
        if (reveal.isRight && reveal.answer) {
          answers.push(answerId(reveal.answer));
        } else {
          answers.push("");
        }
      }
    }
    call("POST", "/api/destinillion/stats", { game_id: run.ticket.game_id, client_key: clientKey(), answers }, { timeout: 10000 })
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
          const text = livePlayersText(stat, reveal);
          const cell = element.querySelector(`[data-dn-players="${turnIndex}"]`);
          if (text !== null && cell) {
            cell.textContent = text;
          }
        });
      })
      .catch(() => {
        // The numbers from the reveals stay.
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
