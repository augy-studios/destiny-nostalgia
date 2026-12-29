// The pond screen of the fishing game: the stage the 3D scene draws into and
// everything laid over it. That is the main action button with its hold ring,
// the status line, the screen-reader announcements, the Focused Fishing
// meter, the pond menu, the catch card, the Pick up button and the stack of
// pop-ups for other players' catches. It also reads the player's presses
// (pointer, Space and Enter) and passes them to the FishingSession. It never
// decides anything about the fishing itself: the session owns every rule.

import { fishById, hasVexWeather, openPonds, pondById, rarityById } from "./fish-data.js";
import { chatBoxMarkup, createChatBox } from "./chat-box.js";
import { canVibrate, vibrate } from "./haptics.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundToggle } from "../sound-toggle.js";
import { createFullScreen } from "../full-screen.js";
import { icons } from "../icons.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";

// How long a message about a miss stays on screen, in milliseconds.
const MESSAGE_MILLISECONDS = 3500;
// How long "PERFECT CATCH" stays on screen.
const PERFECT_MILLISECONDS = 1000;
// Screens this narrow have small round buttons over the pond (css/fishing.css).
const NARROW_SCREEN = "(max-width: 1000px)";
// How long a party pop-up stays, and how many show at once.
const FEED_MILLISECONDS = 6000;
const FEED_LIMIT = 4;
// The length of the hold ring's circle (2 * pi * radius 26).
const RING_LENGTH = 163.4;
// How many sections the Focused Fishing meter has.
const METER_SECTIONS = 5;
// Party chat, as in css/fishing.css.
const PARTY_COLOUR = "#7fd4ff";
// The size of one meter section, as a share of the full meter (100).
const SECTION_SIZE = 20;

// The words on the main button for each session state.
const BUTTON_LABELS = {
  idle: "Hold to cast",
  charging: "Keep holding...",
  casting: "Waiting for a bite",
  waiting: "Waiting for a bite",
  bite: "Hook it!",
  hooked: "Reeling in...",
  landing: "Reeling in...",
  landed: "Pick up"
};

// The status line for each session state, when nothing else is being said.
const STATUS_TEXTS = {
  idle: "Hold to cast your line.",
  charging: "Keep holding...",
  casting: "Line's out. Keep an eye on the bobber.",
  waiting: "Line's out. Keep an eye on the bobber.",
  bite: "BITE!",
  hooked: "Got one! Reeling it in...",
  landing: "Got one! Reeling it in...",
  landed: "Nice one! Tap to pick it up."
};

// A small fish picture drawn in one colour. Used wherever a 3D picture of
// the fish is not (yet) available. The colour comes from our own data.
export function fishGlyphMarkup(colour) {
  return `<svg class="fishing-glyph" viewBox="0 0 64 40" aria-hidden="true" focusable="false"><path d="M4 20 C14 6 36 4 46 18 L60 6 L58 20 L60 34 L46 22 C36 36 14 34 4 20 Z" fill="${colour}"></path><circle cx="16" cy="17" r="2.2" fill="#ffffff" opacity="0.85"></circle></svg>`;
}

// A fish name with "a" or "an" in front, so sentences read naturally:
// "a Cuboid Cod" but "an Aachen Cichlid". Every fish name starting with a
// vowel letter also starts with a vowel sound.
export function withArticle(name) {
  if (/^[aeiou]/i.test(name)) {
    return "an " + name;
  }
  return "a " + name;
}

// What the pond button says when others fish here too. More people bring rarer fish.
function crowdText(count) {
  return `${count} Guardians here, so rarer fish`;
}

// What a catch card says about them.
function companionsText(count) {
  if (count === 2) {
    return "Fishing with 1 other Guardian";
  }
  return `Fishing with ${count - 1} other Guardians`;
}

// The words a catch card shows for the weather a fish was caught in:
// "Caught in the rain", "Caught in a thunderstorm", or "" for clear skies.
// At the Vex ponds (the Cistern, the Well of Infinitude and the Sanctified Mind) the rain is dripping Vex milk and a storm is electric.
export function catchWeatherText(weather, pondId) {
  if (hasVexWeather(pondId)) {
    if (weather === "storm") {
      return "Caught in an electric storm";
    }
    if (weather === "rain") {
      return "Caught in dripping Vex milk";
    }
  }
  if (weather === "storm") {
    return "Caught in a thunderstorm";
  }
  if (weather === "rain") {
    return "Caught in the rain";
  }
  return "";
}

// A weight as text, one decimal: 12.4 gives "12.4 kg".
export function formatWeight(weightKilograms) {
  return weightKilograms.toFixed(1) + " kg";
}

// Keeps a number between 0 and 1.
function clampUnit(value) {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

// How many pond screens were made, for their ids.
let viewCounter = 0;

// Builds the pond screen inside `element` and returns its controller.
// Needs: session (FishingSession), journal, sounds (unused here but kept for
// the screen's wiring), getScene() (the current scene controller, never
// null), options (options.js), getThumbnails() (resolves with the thumbnail
// renderer or null), onShare() (the player wants to share this trip's catch),
// onScreenshot() (they want a picture of the pond; resolves when it is done),
// onCompanyChoice() (whose rods to see was changed in the options) and party,
// null unless a party fishes here: { isHost, onPond(pondId), onLobby() }.
// Returns { setPond, setActivePonds, setGuardianCount, show, hide, setReady, setSceneLoaded, getSceneHost, getStage,
// refreshFocus, showResult, announceCatch, showPartyCatch, showArrival, destroy }.
export function createPondView(element, { session, journal, getScene, options, getThumbnails, onShare, onScreenshot, onCompanyChoice, onChat, party }) {
  let pondId = openPonds()[0].id;
  // The ponds with increased activity now (activity.js): none until the screen says.
  let activePonds = [];
  // How many people fish at this pond, this player included.
  let guardianCount = 1;
  let isReady = false;
  // False until the screen says the scene has loaded (see setSceneLoaded).
  let hasScene = false;
  let isShown = false;
  let isDestroyed = false;
  let sessionState = "idle";
  // What is on the status line besides the default for the state.
  let messageText = null;
  let messageTimer = null;
  let perfectTimer = null;
  let isPerfectShowing = false;
  let announceTimer = null;
  let vignetteTimer = null;
  let assertiveTimer = null;
  let frameId = null;
  // Which kind of press is held right now: "pointer", "keyboard" or null.
  let heldSource = null;
  let activePointerId = null;
  let lastKeyReleaseAt = 0;
  let cardCounter = 0;
  let lastTier = 0;
  const feedTimers = [];
  const unsubscribers = [];

  // Two ponds can be in the page (the party's and the player's own).
  viewCounter = viewCounter + 1;
  const menuId = "fishingMenu" + viewCounter;
  element.innerHTML = buildMarkup();
  const stage = element.querySelector(".fishing-stage");
  const backdrop = element.querySelector(".fishing-backdrop");
  const sceneHost = element.querySelector(".fishing-scene-host");
  const vignette = element.querySelector(".fishing-vignette");
  const actionButton = element.querySelector(".fishing-action");
  const actionLabel = element.querySelector(".fishing-action-label");
  const ringProgress = element.querySelector(".fishing-ring-progress");
  const hintElement = element.querySelector(".fishing-hint");
  const statusLine = element.querySelector(".fishing-status");
  const politeRegion = element.querySelector(".fishing-live-polite");
  const assertiveRegion = element.querySelector(".fishing-live-assertive");
  const meterElement = element.querySelector(".fishing-meter");
  const meterFills = element.querySelectorAll(".fishing-meter-fill");
  const meterValueText = element.querySelector(".fishing-meter-value");
  const pondButton = element.querySelector(".fishing-pond-button");
  const pondActiveTag = element.querySelector(".fishing-pond-active");
  const crowdElement = element.querySelector(".fishing-pond-crowd");
  const pondNameElement = element.querySelector(".fishing-pond-name");
  const menuElement = element.querySelector(".fishing-menu");
  const menuLinks = element.querySelectorAll(".fishing-menu-pond");
  const relaxedSwitch = element.querySelector("[data-relaxed]");
  const companySwitch = element.querySelector("[data-company]");
  const vibrationSwitch = element.querySelector("[data-vibration]");
  // No switch for it on a device that can't.
  vibrationSwitch.hidden = !canVibrate();
  element.querySelector("[data-vibration-help]").hidden = !canVibrate();
  const toggleHolder = element.querySelector(".fishing-sound-holder");
  const feedElement = element.querySelector(".fishing-feed");
  const cardElement = element.querySelector(".fishing-card");
  const shareButton = element.querySelector(".fishing-share");
  const cameraButton = element.querySelector(".fishing-camera");
  const pickupButton = element.querySelector(".fishing-pickup");
  hydrateIcons(element);

  const soundToggle = createSoundToggle({ hasVolume: true });
  toggleHolder.append(soundToggle.element);
  const musicToggle = createSoundToggle({ hasVolume: true, isMusic: true });
  toggleHolder.append(musicToggle.element);

  // On a narrow screen the sound controls and the meter's words are folded into
  // a round button each, and only one of them is open at a time.
  const folds = [...element.querySelectorAll("[data-fold]")].map((fold) => {
    return { fold, button: fold.querySelector(".fishing-fold-button") };
  });
  const meterButton = element.querySelector(".fishing-meter-button");
  const soundIcon = element.querySelector(".fishing-sound-icon");

  // Opens the fold given and closes the rest; null closes them all.
  function openFold(wanted) {
    for (const { fold, button } of folds) {
      fold.classList.toggle("is-open", fold === wanted);
      button.setAttribute("aria-expanded", String(fold === wanted));
    }
  }
  for (const { fold, button } of folds) {
    button.addEventListener("click", function onFoldButton() {
      if (fold.classList.contains("is-open")) {
        openFold(null);
      } else {
        closeMenu(false);
        openFold(fold);
      }
    });
  }

  // The round sound button shows whether sound is on.
  function showSoundIcon() {
    let name = "volumeOff";
    if (getSettings().game_sound) {
      name = "volume";
    }
    soundIcon.innerHTML = icons[name];
  }
  showSoundIcon();
  unsubscribers.push(onSettingsChange(showSoundIcon));

  const fullScreen = createFullScreen({
    element: element,
    stage: stage,
    button: element.querySelector(".fishing-full-screen"),
    onChange: function onFullScreen() {
      // Space casts again, in place of pressing this button once more.
      if (isShown) {
        actionButton.focus({ preventScroll: true });
      }
    }
  });

  const chatBox = createChatBox({
    box: element.querySelector(".fishing-chat"),
    button: element.querySelector(".fishing-chat-button"),
    onSend: onChat,
    onNews: showChatNews,
    onLeave: function onLeave() {
      actionButton.focus();
    }
  });

  // The pond's own picture, layered behind the scene (the still view shows
  // it; the 3D view draws over it).
  function backdropMarkup(forPondId) {
    return `<img data-picture="/images/fishing/pond-${escapeHtml(forPondId)}.webp" alt="" width="960" height="540" decoding="async">`;
  }

  // Builds the markup of the whole screen.
  function buildMarkup() {
    let pondLinks = "";
    for (const pond of openPonds()) {
      pondLinks = pondLinks + `<li><a class="fishing-menu-pond" href="/games/fishing/${escapeHtml(pond.id)}" data-pond="${escapeHtml(pond.id)}"><span class="fishing-menu-pond-name">${escapeHtml(pond.name)}</span><span class="fishing-menu-pond-place">${escapeHtml(pond.place)}</span><span class="fishing-active-text" hidden>Increased activity</span></a></li>`;
    }
    let meterSections = "";
    for (let index = 0; index < METER_SECTIONS; index = index + 1) {
      meterSections = `<span class="fishing-meter-section"><span class="fishing-meter-fill"></span></span>` + meterSections;
    }
    let pondMenuMarkup = `<p class="fishing-menu-title">Change pond</p><ul class="fishing-menu-list">${pondLinks}</ul>`;
    let linksMarkup = `<a href="/games/fishing">All ponds</a><a href="/games">Back to games</a>`;
    let journalMarkup = `<a class="btn fishing-round fishing-journal-link" href="/games/fishing/journal" title="Journal"><span class="fishing-narrow" data-icon="bookOpen"></span><span class="fishing-round-text">Journal</span></a>`;
    if (party !== null) {
      linksMarkup = `<button class="fishing-menu-button" type="button" data-lobby>Back to the lobby</button>`;
      journalMarkup = "";
      if (party.isHost) {
        pondMenuMarkup = `<p class="fishing-menu-title">Take the party to</p><ul class="fishing-menu-list">${pondLinks}</ul>`;
      } else {
        pondMenuMarkup = `<p class="fishing-menu-title">Your host picks the pond</p>`;
      }
    }
    return `
      <div class="fishing-stage" data-pond="${escapeHtml(pondId)}" data-state="idle">
        <div class="fishing-backdrop" aria-hidden="true"></div>
        <div class="fishing-scene-host"></div>
        <div class="fishing-vignette" aria-hidden="true"></div>
        <div class="fishing-hud">
          <div class="fishing-hud-top">
            <div class="fishing-pond-menu">
              <button class="btn fishing-round fishing-pond-button" type="button" aria-expanded="false" aria-controls="${menuId}">
                <span class="fishing-narrow" data-icon="pin"></span>
                <span class="fishing-pond-label">
                  <span class="fishing-pond-name"></span>
                  <span class="fishing-active-text fishing-pond-active" hidden>Increased activity</span>
                  <span class="fishing-active-text fishing-pond-crowd" hidden></span>
                </span>
                <span class="fishing-menu-caret" data-icon="chevronDown"></span>
              </button>
              <div class="fishing-menu glass" id="${menuId}" hidden>
                <div class="fishing-menu-here fishing-narrow">
                  <p class="fishing-menu-title" data-here-name></p>
                  <p class="fishing-menu-help" data-here-place></p>
                  <p class="fishing-active-text" data-here-active hidden>Increased activity</p>
                  <p class="fishing-active-text" data-here-crowd hidden></p>
                </div>
                ${pondMenuMarkup}
                <div class="fishing-menu-options">
                  <button class="fishing-relaxed" type="button" role="switch" aria-checked="false" aria-describedby="${menuId}Relaxed" data-relaxed>
                    <span class="fishing-switch-track" aria-hidden="true"><span class="fishing-switch-thumb"></span></span>
                    <span>More time to hook</span>
                  </button>
                  <p class="fishing-menu-help" id="${menuId}Relaxed">Doubles how long you have to tap after a bite.</p>
                  <button class="fishing-relaxed" type="button" role="switch" aria-checked="false" aria-describedby="${menuId}Company" data-company>
                    <span class="fishing-switch-track" aria-hidden="true"><span class="fishing-switch-thumb"></span></span>
                    <span>See everyone at the pond</span>
                  </button>
                  <p class="fishing-menu-help" id="${menuId}Company">Turn it off to only see and chat with your party.</p>
                  <button class="fishing-relaxed" type="button" role="switch" aria-checked="false" aria-describedby="${menuId}Vibration" data-vibration>
                    <span class="fishing-switch-track" aria-hidden="true"><span class="fishing-switch-thumb"></span></span>
                    <span>Vibration</span>
                  </button>
                  <p class="fishing-menu-help" id="${menuId}Vibration" data-vibration-help>Your phone buzzes when a fish bites and when you catch one.</p>
                </div>
                <div class="fishing-menu-links">
                  ${linksMarkup}
                </div>
              </div>
            </div>
            <div class="fishing-hud-right">
              <button class="btn fishing-round fishing-share" type="button" title="Share your catch" hidden><span data-icon="share"></span><span class="fishing-round-text">Share</span></button>
              <button class="btn fishing-round fishing-camera" type="button" aria-label="Save a screenshot" title="Save a screenshot (P)" aria-keyshortcuts="P" hidden><span data-icon="camera"></span></button>
              ${journalMarkup}
              <button class="btn fishing-round fishing-chat-button" type="button" aria-label="Chat" title="Chat (T)" aria-keyshortcuts="T" aria-expanded="false" aria-controls="${menuId}Chat" hidden><span data-icon="chat"></span><span class="fishing-chat-dot" hidden></span></button>
              <div class="fishing-fold" data-fold>
                <button class="btn fishing-round fishing-fold-button" type="button" aria-label="Sound and music" title="Sound and music" aria-expanded="false" aria-controls="${menuId}Sound"><span class="fishing-sound-icon"></span></button>
                <div class="fishing-sound-holder fishing-fold-body" id="${menuId}Sound"></div>
              </div>
              <button class="btn fishing-round fishing-full-screen" type="button"></button>
            </div>
          </div>
          <div class="fishing-fold fishing-meter-fold" data-fold>
            <button class="fishing-meter-button fishing-fold-button" type="button" aria-expanded="false" aria-controls="${menuId}Meter"><span class="fishing-meter-button-value" aria-hidden="true">0/5</span></button>
            <p class="fishing-meter-note fishing-fold-body" id="${menuId}Meter"><strong>Focused Fishing</strong> Legendary and Exotic fish fill this up. The fuller it is, the better your odds of a rare one.</p>
          </div>
          <div class="fishing-meter" role="meter" aria-label="Focused Fishing" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0" aria-valuetext="Level 0 of 5">
            <span class="fishing-meter-label" aria-hidden="true">Focused Fishing</span>
            <span class="fishing-meter-bar" aria-hidden="true">${meterSections}</span>
            <span class="fishing-meter-value" aria-hidden="true">0 / 5</span>
          </div>
          <div class="fishing-feed" role="log" aria-label="News from other players" aria-live="polite"></div>
          ${chatBoxMarkup(menuId + "Chat")}
          <p class="fishing-status" aria-hidden="true"></p>
          <button class="fishing-pickup" type="button" tabindex="-1" aria-hidden="true" hidden>Pick up</button>
          <div class="fishing-card" hidden></div>
          <div class="fishing-action-wrap">
            <button class="fishing-action" type="button" aria-disabled="true">
              <svg class="fishing-ring" viewBox="0 0 60 60" aria-hidden="true" focusable="false">
                <circle class="fishing-ring-track" cx="30" cy="30" r="26"></circle>
                <circle class="fishing-ring-progress" cx="30" cy="30" r="26" transform="rotate(-90 30 30)"></circle>
              </svg>
              <span class="fishing-action-label">Getting the pond ready...</span>
            </button>
            <p class="fishing-hint">or hold Space</p>
          </div>
        </div>
        <p class="visually-hidden fishing-live-polite" role="status"></p>
        <p class="visually-hidden fishing-live-assertive" aria-live="assertive"></p>
      </div>`;
  }

  // Says something to screen readers, politely. The text is cleared first so
  // saying the same thing twice is still read out.
  function announce(text) {
    politeRegion.textContent = "";
    if (announceTimer !== null) {
      window.clearTimeout(announceTimer);
    }
    announceTimer = window.setTimeout(function fillPoliteRegion() {
      announceTimer = null;
      politeRegion.textContent = text;
    }, 60);
  }

  // Says something to screen readers right away (used only for a bite), and
  // clears it again shortly after.
  function announceNow(text) {
    assertiveRegion.textContent = text;
    if (assertiveTimer !== null) {
      window.clearTimeout(assertiveTimer);
    }
    assertiveTimer = window.setTimeout(function clearAssertiveRegion() {
      assertiveTimer = null;
      assertiveRegion.textContent = "";
    }, 2500);
  }

  // Shows the right text on the status line.
  function refreshStatus() {
    let text = STATUS_TEXTS[sessionState];
    if (text === undefined) {
      text = "";
    }
    if (messageText !== null && sessionState === "idle") {
      text = messageText;
    }
    if (isPerfectShowing) {
      text = "PERFECT CATCH";
    }
    statusLine.textContent = text;
    // The main button says the same, so a narrow screen leaves these out.
    statusLine.classList.toggle("is-plain", text === STATUS_TEXTS[sessionState] && sessionState !== "bite");
    statusLine.classList.toggle("is-bite", text === "BITE!");
    statusLine.classList.toggle("is-perfect", isPerfectShowing);
  }

  // Shows a message on the status line for a few seconds (and says it to
  // screen readers when announceToo is true).
  function showMessage(text, announceToo) {
    messageText = text;
    if (messageTimer !== null) {
      window.clearTimeout(messageTimer);
    }
    messageTimer = window.setTimeout(function clearMessage() {
      messageTimer = null;
      messageText = null;
      refreshStatus();
    }, MESSAGE_MILLISECONDS);
    refreshStatus();
    if (announceToo) {
      announce(text);
    }
  }

  // Shows the main button's words and the stage's state for styling.
  function refreshButton() {
    let label = BUTTON_LABELS[sessionState];
    if (label === undefined) {
      label = BUTTON_LABELS.idle;
    }
    if (!isReady) {
      label = "Getting the pond ready...";
    }
    actionLabel.textContent = label;
    // Screen reader and switch players can tap once to cast, so the idle
    // button says so (keeping the visible words at the start of its name).
    if (isReady && sessionState === "idle") {
      actionButton.setAttribute("aria-label", label + ", or tap once");
    } else {
      actionButton.removeAttribute("aria-label");
    }
    actionButton.setAttribute("aria-disabled", String(!isReady));
    stage.setAttribute("data-state", sessionState);
    hintElement.hidden = sessionState !== "idle";
  }

  // Draws the hold ring at a share (0 to 1) of the circle.
  function drawRing(progress) {
    const clamped = clampUnit(progress);
    ringProgress.style.strokeDashoffset = String(RING_LENGTH * (1 - clamped));
  }

  // The frame loop: runs while the hold ring needs drawing or the Pick up
  // button needs to follow the fish. It stops itself when neither is true.
  function tick() {
    frameId = null;
    if (isDestroyed || !isShown) {
      return;
    }
    let needsAnother = false;
    if (sessionState === "charging") {
      drawRing(session.getSnapshot().chargeProgress);
      needsAnother = true;
    }
    if (sessionState === "landing" || sessionState === "landed") {
      placePickupButton();
      needsAnother = true;
    }
    if (needsAnother) {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  // Starts the frame loop if it is not running.
  function startLoop() {
    if (frameId === null && isShown && !isDestroyed) {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  // Keeps the Pick up button just above the fish. Hidden when the scene cannot say
  // where the fish is (the main button still works).
  function placePickupButton() {
    let point = null;
    try {
      point = getScene().fishScreenPoint();
    } catch (error) {
      point = null;
    }
    if (point === null || point === undefined || point.isOnScreen !== true || sessionState !== "landed") {
      pickupButton.hidden = true;
      return;
    }
    pickupButton.hidden = false;
    pickupButton.style.left = String(Math.round(point.x)) + "px";
    pickupButton.style.top = String(Math.round(point.y)) + "px";
  }

  // Draws the Focused Fishing meter for a value (0 to 100) and tier (0 to 5).
  function drawMeter(value, tier) {
    for (let index = 0; index < METER_SECTIONS; index = index + 1) {
      const share = clampUnit((value - index * SECTION_SIZE) / SECTION_SIZE);
      meterFills[index].style.height = String(Math.round(share * 100)) + "%";
    }
    meterElement.setAttribute("aria-valuenow", String(tier));
    meterElement.setAttribute("aria-valuetext", "Level " + String(tier) + " of 5");
    meterElement.setAttribute("data-tier", String(tier));
    meterValueText.textContent = String(tier) + " / 5";
    meterButton.setAttribute("aria-label", "Focused Fishing, level " + String(tier) + " of 5");
    meterButton.setAttribute("data-tier", String(tier));
    meterButton.style.setProperty("--meter-share", String(Math.round(value)) + "%");
    meterButton.firstElementChild.textContent = String(tier) + "/5";
  }

  // Reads the meter's value from the session and draws it. Called when the
  // meter is swapped for a shared one.
  function refreshFocus() {
    const snapshot = session.getSnapshot();
    lastTier = snapshot.focusTier;
    drawMeter(snapshot.focusValue, snapshot.focusTier);
  }

  // Reacts to a change of the Focused Fishing meter.
  function handleFocus(change) {
    drawMeter(change.value, change.tier);
    if (change.tier > lastTier) {
      announce("Focused Fishing level " + String(change.tier) + ". More fish are coming.");
    }
    lastTier = change.tier;
  }

  // Reacts to every change of the session's state.
  function handleState(change) {
    sessionState = change.state;
    if (sessionState !== "idle") {
      messageText = null;
    }
    if (sessionState !== "landing" && sessionState !== "landed") {
      pickupButton.hidden = true;
    }
    if (sessionState === "idle") {
      drawRing(0);
    }
    refreshButton();
    refreshStatus();
    startLoop();
  }

  // Hides the catch card (it stays from one catch until the next cast).
  function hideCard() {
    cardCounter = cardCounter + 1;
    cardElement.hidden = true;
    cardElement.innerHTML = "";
  }

  // Shows "PERFECT CATCH" for a second.
  function showPerfect() {
    isPerfectShowing = true;
    if (perfectTimer !== null) {
      window.clearTimeout(perfectTimer);
    }
    perfectTimer = window.setTimeout(function endPerfect() {
      perfectTimer = null;
      isPerfectShowing = false;
      refreshStatus();
    }, PERFECT_MILLISECONDS);
    refreshStatus();
  }

  // The sentence a screen reader hears when the fish lands.
  function catchSentence(info) {
    const record = info.catchRecord;
    const fish = fishById(record.fishId);
    const rarity = rarityById(record.rarity);
    let fishName = record.fishId;
    if (fish !== null) {
      fishName = fish.name;
    }
    let rarityName = "";
    if (rarity !== null) {
      rarityName = " " + rarity.name + ".";
    }
    let sentence = "You caught " + withArticle(fishName) + ", " + formatWeight(record.weightKilograms) + "." + rarityName;
    if (record.isPerfect) {
      sentence = "Perfect Catch! " + fishName + ", " + formatWeight(record.weightKilograms) + "." + rarityName;
    }
    if (record.isLarge) {
      sentence = sentence + " A big one!";
    }
    if (catchWeatherText(record.weather, record.pondId) !== "") {
      sentence = sentence + " " + catchWeatherText(record.weather, record.pondId) + ".";
    }
    if (info.journalResult !== null && info.journalResult !== undefined && info.journalResult.isFirst) {
      sentence = sentence + " New in your journal!";
    }
    if (info.journalResult !== null && info.journalResult !== undefined) {
      if (info.journalResult.isNewHeaviest && !info.journalResult.isFirst) {
        sentence = sentence + " New heaviest!";
      }
      for (const badgeSentence of badgeSentences(info.journalResult)) {
        sentence = sentence + " " + badgeSentence;
      }
    }
    return sentence + " Tap to pick it up.";
  }

  // Tells screen readers about the fish that just landed.
  function announceCatch(info) {
    announce(catchSentence(info));
  }

  // The names of the badges earned by a catch, as sentences.
  function badgeSentences(journalResult) {
    const sentences = [];
    if (journalResult === null || journalResult === undefined || !Array.isArray(journalResult.newBadges)) {
      return sentences;
    }
    const badges = journal.badges();
    for (const badgeId of journalResult.newBadges) {
      for (const badge of badges) {
        if (badge.id === badgeId) {
          sentences.push("You earned " + badge.title + "!");
        }
      }
    }
    return sentences;
  }

  // Shows the catch card for a collected fish. info = { catchRecord,
  // journalResult }. The card stays until the next cast.
  function showResult(info) {
    const record = info.catchRecord;
    const fish = fishById(record.fishId);
    const rarity = rarityById(record.rarity);
    if (fish === null || rarity === null) {
      return;
    }
    cardCounter = cardCounter + 1;
    const thisCard = cardCounter;
    let tagsMarkup = "";
    if (record.isLarge) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag">Large</span>`;
    }
    if (record.isPerfect) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag fishing-tag-perfect">Perfect Catch</span>`;
    }
    let result = info.journalResult;
    if (result === null || result === undefined) {
      result = { isFirst: false, isNewHeaviest: false, newBadges: [] };
    }
    // Weather: a fish caught in the rain or a thunderstorm says so on its
    // card (clear weather says nothing). Storms bring rarer fish.
    const weatherText = catchWeatherText(record.weather, record.pondId);
    if (weatherText !== "") {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag fishing-tag-weather" data-weather="${escapeHtml(record.weather)}">${escapeHtml(weatherText)}</span>`;
    }
    if (record.guardianCount > 1) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag">${escapeHtml(companionsText(record.guardianCount))}</span>`;
    }
    if (record.isPoukaClose) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag">A Pouka was watching</span>`;
    }
    if (result.isFirst) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag fishing-tag-new">New!</span>`;
    } else if (result.isNewHeaviest) {
      tagsMarkup = tagsMarkup + `<span class="fishing-tag fishing-tag-new">New heaviest!</span>`;
    }
    let badgeMarkup = "";
    for (const sentence of badgeSentences(result)) {
      badgeMarkup = badgeMarkup + `<p class="fishing-card-badge">${escapeHtml(sentence)}</p>`;
    }
    // The journal couldn't save (storage full or blocked): say so here too,
    // not only on the journal page.
    if (!journal.canSave()) {
      badgeMarkup = badgeMarkup + `<p class="fishing-card-note">Heads up: your journal can't be saved on this device right now, so this catch only lasts while the page is open.</p>`;
    }
    cardElement.style.setProperty("--rarity-colour", rarity.colour);
    cardElement.style.setProperty("--rarity-glow", rarity.glow);
    cardElement.setAttribute("data-rarity", rarity.id);
    cardElement.innerHTML = `
      <div class="fishing-card-picture">${fishGlyphMarkup(rarity.glow)}</div>
      <div class="fishing-card-body">
        <p class="fishing-card-name">${escapeHtml(fish.name)}</p>
        <p class="fishing-card-meta">${escapeHtml(rarity.name)} &middot; ${escapeHtml(formatWeight(record.weightKilograms))}</p>
        <p class="fishing-card-tags">${tagsMarkup}</p>
        ${badgeMarkup}
      </div>`;
    cardElement.hidden = false;
    loadCardPicture(record.fishId, thisCard);
    if (rarity.id === "exotic") {
      showVignette();
    }
  }

  // Swaps the card's fish glyph for the 3D thumbnail when it is ready, as
  // long as the card on screen is still the same one.
  async function loadCardPicture(fishId, cardNumber) {
    let renderer = null;
    try {
      renderer = await getThumbnails();
    } catch (error) {
      renderer = null;
    }
    if (renderer === null || renderer === undefined) {
      return;
    }
    let url = null;
    try {
      url = await renderer.render(fishId, { isSilhouette: false });
    } catch (error) {
      url = null;
    }
    if (url === null || isDestroyed || cardNumber !== cardCounter) {
      return;
    }
    const picture = cardElement.querySelector(".fishing-card-picture");
    if (picture !== null) {
      picture.innerHTML = `<img src="${escapeHtml(url)}" alt="" width="96" height="60">`;
    }
  }

  // A soft gold glow over the stage, faded in once for an Exotic.
  function showVignette() {
    vignette.classList.remove("is-gold");
    // Reading a layout value restarts the animation if it ran just before.
    vignette.getBoundingClientRect();
    vignette.classList.add("is-gold");
    if (vignetteTimer !== null) {
      window.clearTimeout(vignetteTimer);
    }
    vignetteTimer = window.setTimeout(function removeVignette() {
      vignetteTimer = null;
      vignette.classList.remove("is-gold");
    }, 3000);
  }

  // Shows another player's catch as a pop-up in the feed and splashes the
  // pond. info = { playerName, fishId, weightKilograms, isPerfect, isInView }:
  // isInView when the scene already shows that player catching it. Never
  // touches this player's journal. Unknown fish are ignored.
  function showPartyCatch(info) {
    const fish = fishById(info.fishId);
    if (fish === null) {
      return;
    }
    const rarity = rarityById(fish.rarity);
    let rarityName = "";
    if (rarity !== null) {
      rarityName = rarity.name + ", ";
    }
    let perfectText = "";
    if (info.isPerfect) {
      perfectText = " Perfect Catch!";
    }
    const text = info.playerName + " caught " + withArticle(fish.name) + "! " + rarityName + formatWeight(info.weightKilograms) + "." + perfectText;
    let glow = null;
    if (rarity !== null) {
      glow = rarity.glow;
    }
    addToFeed(text, glow);
    if (info.isInView === true) {
      return;
    }
    try {
      getScene().showDistantSplash();
    } catch (error) {
      // A scene without the splash is fine.
    }
  }

  // Says that somebody else has come to the pond.
  // Chat while the box is closed.
  function showChatNews(name, channel, text) {
    let glow = null;
    let place = "";
    if (channel === "party") {
      glow = PARTY_COLOUR;
      place = " (party)";
    }
    addToFeed(name + place + ": " + text, glow);
  }

  function showArrival(playerName) {
    addToFeed(playerName + " is nearby.", null);
  }

  // Says that a pouka has come close (pouka-visits.js).
  function showPoukaVisit() {
    addToFeed("A Pouka's come to say hello! Rarer fish bite more often while it's close.", null);
  }

  // Adds a line to the feed for a while. glow colours its edge (null for the
  // plain one).
  function addToFeed(text, glow) {
    const item = document.createElement("p");
    item.className = "fishing-feed-item";
    if (glow !== null) {
      item.style.setProperty("--rarity-glow", glow);
    }
    item.textContent = text;
    feedElement.append(item);
    while (feedElement.children.length > FEED_LIMIT) {
      feedElement.firstElementChild.remove();
    }
    const timerId = window.setTimeout(function removeFeedItem() {
      item.remove();
      const position = feedTimers.indexOf(timerId);
      if (position >= 0) {
        feedTimers.splice(position, 1);
      }
    }, FEED_MILLISECONDS);
    feedTimers.push(timerId);
  }

  // Marks the pond view ready (the scene has loaded) or not.
  function setReady(flag) {
    const wasReady = isReady;
    isReady = flag === true;
    refreshButton();
    if (isReady && !wasReady && window.matchMedia(NARROW_SCREEN).matches) {
      // The round button for the pond only has a pin on it.
      addToFeed("You're at " + pondById(pondId).sentenceName + ".", null);
    }
  }

  // Loads the pond picture behind the scene only when it can be seen: in the
  // still view or on the plain backdrop. The 3D view covers it completely,
  // so there it is not fetched at all (45 to 72 KB saved on mobile data).
  // Called again by the screen once the scene has loaded.
  function refreshBackdrop() {
    let isWebGl = false;
    try {
      isWebGl = getScene().isWebGl() === true;
    } catch (error) {
      isWebGl = false;
    }
    if (isWebGl || !hasScene) {
      // No picture element at all until it is needed, so the page never
      // holds an image that isn't a loaded blob: picture.
      releasePictures(backdrop);
      backdrop.innerHTML = "";
      return;
    }
    if (backdrop.querySelector("img") === null) {
      backdrop.innerHTML = backdropMarkup(pondId);
    }
    showPictures(backdrop);
  }

  // The screen says the scene has finished loading (or failed to), so the
  // backdrop can now be loaded if the scene needs it.
  function setSceneLoaded() {
    hasScene = true;
    // Only the 3D view can have its picture taken.
    cameraButton.hidden = !getScene().isWebGl();
    refreshBackdrop();
  }

  // Saves a picture of the pond, one at a time. The button stays where the keyboard is, so
  // it is only marked as busy.
  async function takeScreenshot() {
    if (cameraButton.hidden || cameraButton.getAttribute("aria-disabled") === "true") {
      return;
    }
    cameraButton.setAttribute("aria-disabled", "true");
    await onScreenshot();
    cameraButton.removeAttribute("aria-disabled");
  }

  // Marks the ponds with increased activity, on the pond button (when it is
  // this pond) and in the pond menu.
  function refreshActivity() {
    const pond = pondById(pondId);
    let activeWords = "";
    if (activePonds.includes(pondId)) {
      activeWords = " Increased activity.";
    }
    if (guardianCount > 1) {
      activeWords = activeWords + " " + crowdText(guardianCount) + ".";
    }
    pondActiveTag.hidden = !activePonds.includes(pondId);
    element.querySelector("[data-here-active]").hidden = pondActiveTag.hidden;
    const hereCrowd = element.querySelector("[data-here-crowd]");
    hereCrowd.hidden = guardianCount < 2;
    hereCrowd.textContent = crowdText(guardianCount);
    // The round button has a gold edge when either is so.
    pondButton.classList.toggle("is-lucky", !pondActiveTag.hidden || guardianCount > 1);
    pondButton.setAttribute("aria-label", "Pond: " + pond.name + ", " + pond.place + "." + activeWords + " Change pond");
    for (const link of menuLinks) {
      link.querySelector(".fishing-active-text").hidden = !activePonds.includes(link.getAttribute("data-pond"));
    }
  }

  // The screen says how many people fish at this pond now, this player included.
  function setGuardianCount(count) {
    if (count === guardianCount) {
      return;
    }
    guardianCount = count;
    crowdElement.hidden = count < 2;
    crowdElement.textContent = crowdText(count);
    refreshActivity();
  }

  // The screen says which ponds have increased activity now.
  function setActivePonds(newActivePondIds) {
    activePonds = newActivePondIds;
    refreshActivity();
  }

  // Shows which pond this is: its name, its backdrop picture and the menu.
  function setPond(newPondId) {
    const pond = pondById(newPondId);
    if (pond === null) {
      return;
    }
    pondId = newPondId;
    pondNameElement.textContent = pond.name;
    element.querySelector("[data-here-name]").textContent = pond.name;
    element.querySelector("[data-here-place]").textContent = pond.place;
    refreshActivity();
    if (stage.getAttribute("data-pond") !== newPondId) {
      releasePictures(backdrop);
      backdrop.innerHTML = "";
    }
    stage.setAttribute("data-pond", newPondId);
    refreshBackdrop();
    for (const link of menuLinks) {
      if (link.getAttribute("data-pond") === newPondId) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    closeMenu(false);
    hideCard();
    refreshFocus();
  }

  // Opens or closes the pond menu.
  function closeMenu(shouldFocusButton) {
    menuElement.hidden = true;
    pondButton.setAttribute("aria-expanded", "false");
    if (shouldFocusButton) {
      pondButton.focus();
    }
  }

  // Opens the pond menu.
  function openMenu() {
    // They may have been changed in the lobby or on the pond picker.
    drawSwitches();
    menuElement.hidden = false;
    openFold(null);
    pondButton.setAttribute("aria-expanded", "true");
  }

  // Draws the menu's switches from the saved options.
  function drawSwitches() {
    const saved = options.get();
    relaxedSwitch.setAttribute("aria-checked", String(saved.relaxedHook === true));
    companySwitch.setAttribute("aria-checked", String(saved.company === "everyone"));
    vibrationSwitch.setAttribute("aria-checked", String(saved.vibration === true));
  }

  // Lets go of a held press (pointer or keyboard), telling the session.
  function releaseHeld(atTime) {
    if (heldSource === null) {
      return;
    }
    const source = heldSource;
    heldSource = null;
    if (source === "pointer" && activePointerId !== null) {
      try {
        stage.releasePointerCapture(activePointerId);
      } catch (error) {
        // The capture was already gone.
      }
    }
    activePointerId = null;
    session.release(atTime);
  }

  // True when the event's target is some other control (a link, another
  // button, a field) that should get the press instead of the fishing, or
  // anything in the top bar (the pond menu's title, help text and padding
  // included), so reading the menu never casts the line.
  function isOtherControl(target) {
    if (target === null || target === undefined || typeof target.closest !== "function") {
      return false;
    }
    if (target.closest(".fishing-hud-top, .fishing-chat, .fishing-fold") !== null) {
      return true;
    }
    const control = target.closest("button, a, input, select, textarea, label, summary, [contenteditable]");
    if (control === null) {
      return false;
    }
    return control !== actionButton && !actionButton.contains(control);
  }

  // A pointer went down on the stage: start a press.
  function handlePointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    if (isOtherControl(event.target) || !isReady || heldSource !== null) {
      return;
    }
    if (!menuElement.hidden) {
      closeMenu(false);
    }
    openFold(null);
    heldSource = "pointer";
    activePointerId = event.pointerId;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch (error) {
      // Some browsers refuse capture; the press still works.
    }
    session.press(event.timeStamp);
  }

  // The pointer came up (or was cancelled): end the press.
  function handlePointerUp(event) {
    if (heldSource === "pointer" && event.pointerId === activePointerId) {
      releaseHeld(event.timeStamp);
    }
  }

  // A click on the main button with no press before it: a screen reader or
  // a switch device. Real presses are handled by the pointer and key code.
  function handleActionClick(event) {
    if (event.detail !== 0 || !isReady) {
      return;
    }
    if (performance.now() - lastKeyReleaseAt < 400) {
      return;
    }
    // Hearing "Bite!" read out and then double-tapping takes a while, so a
    // player who plays this way gets the longer hook window from now on.
    session.setHookWindowScale(2);
    session.activate(event.timeStamp);
  }

  // True when a key press should be left alone: typing in a field, or the
  // focus is on some other button or link.
  function shouldIgnoreKey(target) {
    if (target === null || target === undefined || typeof target.closest !== "function") {
      return false;
    }
    return isOtherControl(target);
  }

  // True when a letter would be typed into something.
  function isTyping(target) {
    return target instanceof Element && target.closest("input, textarea, select, [contenteditable]") !== null;
  }

  // Space or Enter went down: start a press (not when the key repeats). P saves
  // a screenshot and T opens the chat.
  function handleKeyDown(event) {
    if (event.key !== " " && event.key !== "Enter") {
      if (event.key === "Escape") {
        const open = folds.find((candidate) => {
          return candidate.fold.classList.contains("is-open");
        });
        if (!menuElement.hidden) {
          closeMenu(true);
        } else if (open !== undefined) {
          openFold(null);
          open.button.focus();
        } else if (chatBox.isOpen()) {
          chatBox.close();
        }
      }
      // A dialog over the pond gets its own letters.
      if (document.body.classList.contains("modal-open")) {
        return;
      }
      if (event.key.toLowerCase() === "t" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && !isTyping(event.target)) {
        event.preventDefault();
        chatBox.openToType();
      }
      if (event.key.toLowerCase() === "p" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && !isTyping(event.target)) {
        takeScreenshot();
      }
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || shouldIgnoreKey(event.target)) {
      return;
    }
    event.preventDefault();
    if (event.repeat || heldSource !== null || !isReady) {
      return;
    }
    heldSource = "keyboard";
    session.press(event.timeStamp);
  }

  // Space or Enter came up: end a keyboard press.
  function handleKeyUp(event) {
    if (event.key !== " " && event.key !== "Enter") {
      return;
    }
    if (heldSource === "keyboard") {
      event.preventDefault();
      lastKeyReleaseAt = performance.now();
      releaseHeld(event.timeStamp);
    }
  }

  // The window lost focus: let go of the button so a cast cannot get stuck.
  function handleBlur() {
    releaseHeld();
  }

  // The tab was hidden or shown. The line stays out; a bite nobody sees just
  // gets away.
  function handleVisibility() {
    if (document.hidden) {
      releaseHeld();
    }
  }

  // A click outside the menu, or outside an open fold, closes it.
  function handleDocumentClick(event) {
    // The path from when the click began: a sound switch draws its icon anew.
    const isInFold = event.composedPath().some((node) => {
      return node instanceof Element && node.matches("[data-fold]");
    });
    if (!isInFold) {
      openFold(null);
    }
    if (menuElement.hidden) {
      return;
    }
    if (event.target.closest(".fishing-pond-menu") === null) {
      closeMenu(false);
    }
  }

  // Wires the session's events to the screen.
  function listenToSession() {
    unsubscribers.push(session.on("state", handleState));
    unsubscribers.push(session.on("focus", handleFocus));
    unsubscribers.push(session.on("charge-cancel", function onChargeCancel() {
      showMessage("Hold it a little longer.", true);
    }));
    unsubscribers.push(session.on("cast", function onCast() {
      hideCard();
      announce("Line's out. Keep an eye on the bobber.");
    }));
    unsubscribers.push(session.on("bite", function onBite() {
      refreshStatus();
      announceNow("Bite!");
    }));
    unsubscribers.push(session.on("hook", function onHook(details) {
      if (details.quality === "perfect") {
        showPerfect();
      }
    }));
    unsubscribers.push(session.on("empty", function onEmpty(details) {
      if (details.reason === "early") {
        showMessage("Empty Hook. Too early, give it a sec.", true);
      } else {
        showMessage("Empty Hook. That one got away.", true);
      }
    }));
    unsubscribers.push(session.on("reel-in", function onReelIn() {
      isPerfectShowing = false;
      refreshStatus();
    }));
  }

  // The "More time to hook" switch was pressed.
  function handleRelaxedClick() {
    const isOn = relaxedSwitch.getAttribute("aria-checked") !== "true";
    options.set({ relaxedHook: isOn });
    if (isOn) {
      session.setHookWindowScale(2);
    } else {
      session.setHookWindowScale(1);
    }
    drawSwitches();
  }

  // The "See everyone at the pond" switch was pressed.
  function handleCompanyClick() {
    let company = "everyone";
    if (companySwitch.getAttribute("aria-checked") === "true") {
      company = "party";
    }
    options.set({ company: company });
    drawSwitches();
    onCompanyChoice();
  }

  // The "Vibration" switch was pressed. Turning it on gives a tick to feel.
  function handleVibrationClick() {
    const isOn = vibrationSwitch.getAttribute("aria-checked") !== "true";
    options.set({ vibration: isOn });
    drawSwitches();
    vibrate("tap");
  }

  // Party: a pond in the menu takes everybody there instead of following
  // the link.
  function handlePartyPondClick(event) {
    const link = event.target.closest(".fishing-menu-pond");
    if (link === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    closeMenu(true);
    party.onPond(link.getAttribute("data-pond"));
  }

  // The pond button opens or closes the menu.
  function handlePondButtonClick() {
    if (menuElement.hidden) {
      openMenu();
    } else {
      closeMenu(false);
    }
  }

  // The Pick up button over the fish.
  function handlePickupClick() {
    session.pickUp();
  }

  // Shows the pond screen and starts listening for presses.
  function show() {
    if (isShown || isDestroyed) {
      return;
    }
    isShown = true;
    element.hidden = false;
    chatBox.startVisit();
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    refreshFocus();
    startLoop();
  }

  // Hides the pond screen and stops listening. A held press is let go.
  function hide() {
    if (!isShown) {
      element.hidden = true;
      return;
    }
    releaseHeld();
    isShown = false;
    element.hidden = true;
    fullScreen.leaveIfHidden();
    closeMenu(false);
    document.removeEventListener("keydown", handleKeyDown);
    document.removeEventListener("keyup", handleKeyUp);
    document.removeEventListener("click", handleDocumentClick);
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("blur", handleBlur);
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  // Takes everything down: listeners, timers and the sound control.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    hide();
    isDestroyed = true;
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
    unsubscribers.length = 0;
    for (const timerId of [messageTimer, perfectTimer, announceTimer, vignetteTimer, assertiveTimer]) {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    }
    for (const timerId of feedTimers) {
      window.clearTimeout(timerId);
    }
    feedTimers.length = 0;
    fullScreen.destroy();
    soundToggle.destroy();
    musicToggle.destroy();
    releasePictures(element);
    element.innerHTML = "";
  }

  stage.addEventListener("pointerdown", handlePointerDown);
  stage.addEventListener("pointerup", handlePointerUp);
  stage.addEventListener("pointercancel", handlePointerUp);
  stage.addEventListener("lostpointercapture", handlePointerUp);
  stage.addEventListener("contextmenu", function preventMenu(event) {
    // Chat can be copied and pasted.
    if (event.target.closest(".fishing-chat") === null) {
      event.preventDefault();
    }
  });
  actionButton.addEventListener("click", handleActionClick);
  pickupButton.addEventListener("click", handlePickupClick);
  pondButton.addEventListener("click", handlePondButtonClick);
  relaxedSwitch.addEventListener("click", handleRelaxedClick);
  companySwitch.addEventListener("click", handleCompanyClick);
  vibrationSwitch.addEventListener("click", handleVibrationClick);
  if (party !== null) {
    menuElement.addEventListener("click", handlePartyPondClick);
    element.querySelector("[data-lobby]").addEventListener("click", party.onLobby);
  }
  cameraButton.addEventListener("click", takeScreenshot);
  shareButton.addEventListener("click", function handleShareClick() {
    onShare();
  });
  listenToSession();
  drawRing(0);
  drawSwitches();
  setPond(pondId);
  refreshButton();
  refreshStatus();
  element.hidden = true;

  return {
    setPond: setPond,
    setActivePonds: setActivePonds,
    setGuardianCount: setGuardianCount,
    // Shows the Share button once something has been caught.
    setCanShare: function setCanShare(canShare) {
      shareButton.hidden = !canShare;
    },
    // Says, on the status line and to screen readers, that the increased
    // activity has moved on (the daily reset passed during the visit).
    announceActivity: function announceActivity(text) {
      showMessage(text, true);
    },
    show: show,
    hide: hide,
    setReady: setReady,
    setSceneLoaded: setSceneLoaded,
    // The element the screen loads the scene into.
    getSceneHost: function getSceneHost() {
      return sceneHost;
    },
    // The stage element (the play area).
    getStage: function getStage() {
      return stage;
    },
    refreshFocus: refreshFocus,
    showResult: showResult,
    announceCatch: announceCatch,
    // Weather: tells screen readers, politely, that the weather changed
    // ("It's starting to rain."). The screen calls it on a phase change.
    announceWeather: function announceWeather(text) {
      if (typeof text === "string" && text !== "") {
        announce(text);
      }
    },
    showPartyCatch: showPartyCatch,
    showArrival: showArrival,
    // The chat channels the player has now, and something somebody said.
    setChatChannels: chatBox.setChannels,
    addChat: chatBox.add,
    showPoukaVisit: showPoukaVisit,
    destroy: destroy
  };
}
