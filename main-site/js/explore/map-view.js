// The screen of a map: the stage the 3D view draws into and everything laid
// over it. It has the same frame, the same round buttons and the same places
// for them as a pond in Fishing (js/fishing/pond-view.js and css/fishing.css),
// without the rod: the map's menu, the camera, the chat, who's here, sound and
// music, help, and the way back to the start.
//
// It decides nothing about flying (controls.js), the place (world.js) or the
// others (company.js). The screen (screen.js) ties them together.

import { chatBoxMarkup, createChatBox } from "../fishing/chat-box.js";
import { canVibrate } from "../fishing/haptics.js";
import { createFullScreen } from "../full-screen.js";
import { icons } from "../icons.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundToggle } from "../sound-toggle.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { COLOURS, readColour } from "./colours.js";
import { buzz, createControls } from "./controls.js";
import { createLoading, loadingMarkup } from "./loading.js";
import { LOOK_SPEED_LEAST, LOOK_SPEED_MOST, exploreOptions } from "./options.js";
import { flyingPointsHtml, followOrbChoice, isTouchFirst, orbChoiceHtml, secretTagHtml, showOrbChoice } from "./picker.js";
import { createKeyboardGuard, createPlaceSearch, placeSearchEmptyHtml, placeSearchHtml } from "./place-search.js";
import { mapById, mapsToShow, openMaps } from "./places.js";
import { hasSecretButton } from "./secret-way.js";

// How long a message stays on the status line.
const MESSAGE_MILLISECONDS = 4000;
// How long a chat pop-up stays while the box is closed, and how many show.
const FEED_MILLISECONDS = 6000;
const FEED_LIMIT = 4;
// How long the card of an orb that was tapped stays.
const PERSON_MILLISECONDS = 6000;
// Screens this narrow only have a pin on the map's button (css/fishing.css).
const NARROW_SCREEN = "(max-width: 1000px)";
// Party chat, as in css/fishing.css.
const PARTY_COLOUR = "#7fd4ff";

// The pictures on the arrow buttons: an arrow to move, a bent one to turn, an eye
// to look, and an arrow against a line to climb. The other four are these flipped.
const ARROW_SHAPES = {
  move: `<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>`,
  turn: `<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`,
  look: `<path d="m8 7 4-4 4 4"/><path d="M4 16s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z"/><circle cx="12" cy="16" r="1.6"/>`,
  climb: `<path d="M5 4h14"/><path d="M12 20V9"/><path d="m7 13 5-5 5 5"/>`,
};
// The arrow buttons: what each does (controls.js), its name and its picture.
const ARROWS = [
  { way: "turn-left", name: "Turn left", shape: "turn", flip: "" },
  { way: "ahead", name: "Forward", shape: "move", flip: "" },
  { way: "turn-right", name: "Turn right", shape: "turn", flip: "scaleX(-1)" },
  { way: "up", name: "Go up", shape: "climb", flip: "" },
  { way: "look-up", name: "Look up", shape: "look", flip: "" },
  { way: "back", name: "Backward", shape: "move", flip: "scaleY(-1)" },
  { way: "look-down", name: "Look down", shape: "look", flip: "scaleY(-1)" },
  { way: "down", name: "Go down", shape: "climb", flip: "scaleY(-1)" },
];

// The switches in the menu: the option each one changes, and its words.
const SWITCHES = [
  { id: "company", label: "See everyone here", help: "Turn it off to only see and chat with your party." },
  { id: "names", label: "Show names", help: "" },
  { id: "flip", label: "Flip up and down", help: "" },
  { id: "arrows", label: "Arrow buttons", help: "Shows buttons for moving and turning." },
  { id: "vibration", label: "Vibration", help: "" },
];

// How many map screens were made, for their ids: the party's and the player's
// own can both be in the page.
let viewCounter = 0;

// What to call somebody, who may have no name.
export function nameOrGuardian(name) {
  if (typeof name === "string" && name !== "") {
    return name;
  }
  return "Another Guardian";
}

// One switch of the menu.
function switchHtml({ id, label, help }, menuId) {
  let describedBy = "";
  let helpMarkup = "";
  if (help !== "") {
    describedBy = ` aria-describedby="${menuId}${id}"`;
    helpMarkup = `<p class="fishing-menu-help" id="${menuId}${id}">${escapeHtml(help)}</p>`;
  }
  return `
    <button class="fishing-relaxed" type="button" role="switch" aria-checked="false"${describedBy} data-switch="${id}">
      <span class="fishing-switch-track" aria-hidden="true"><span class="fishing-switch-thumb"></span></span>
      <span>${escapeHtml(label)}</span>
    </button>${helpMarkup}`;
}

// Whether the player may pick the place: in a party only the host does.
function mayPickPlace(party) {
  return party === null || party.isHost;
}

// The maps the menu offers. The secret place is only for whoever found it, so a party
// can't be taken there.
function mapsToOffer(party) {
  if (party === null) {
    return mapsToShow(exploreOptions.get().hasFoundSecret);
  }
  return openMaps();
}

// The list of maps in the menu, or the line a party's guest sees instead.
function mapListHtml(party) {
  if (!mayPickPlace(party)) {
    return `<p class="fishing-menu-title">Your host picks the place</p>`;
  }
  let title = "Change place";
  if (party !== null) {
    title = "Take the party to";
  }
  let links = "";
  for (const map of mapsToOffer(party)) {
    links = links + `<li data-place="${escapeHtml(map.id)}"><a class="fishing-menu-pond" href="/games/explore/${escapeHtml(map.id)}" data-map="${escapeHtml(map.id)}"><span class="fishing-menu-pond-name">${escapeHtml(map.name)}${secretTagHtml(map)}</span><span class="fishing-menu-pond-place">${escapeHtml(map.place)}</span></a></li>`;
  }
  return `<p class="fishing-menu-title">${title}</p><ul class="fishing-menu-list">${links}</ul>`;
}

// The arrow buttons.
function arrowsHtml() {
  return ARROWS.map((arrow) => {
    return `<button class="btn explore-arrow" type="button" data-way="${arrow.way}" aria-label="${arrow.name}" title="${arrow.name}"><svg style="transform: ${arrow.flip}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ARROW_SHAPES[arrow.shape]}</svg></button>`;
  }).join("");
}

// The markup of the whole screen.
function buildMarkup(menuId, party) {
  let linksMarkup = `<a href="/games/explore">All places</a><a href="/games">Back to games</a>`;
  if (party !== null) {
    linksMarkup = `<button class="fishing-menu-button" type="button" data-lobby>Back to the lobby</button>`;
  }
  const switches = SWITCHES.map((item) => {
    return switchHtml(item, menuId);
  }).join("");
  return `
    <div class="fishing-stage explore-stage" tabindex="0" role="application">
      <div class="fishing-backdrop" aria-hidden="true"></div>
      <div class="fishing-scene-host"></div>
      <div class="explore-stick" aria-hidden="true" hidden><span></span></div>
      <div class="fishing-hud" hidden>
        <div class="fishing-hud-top">
          <div class="fishing-pond-menu">
            <button class="btn fishing-round fishing-pond-button" type="button" aria-expanded="false" aria-controls="${menuId}">
              <span class="fishing-narrow" data-icon="pin"></span>
              <span class="fishing-pond-label">
                <span class="fishing-pond-name"></span>
                <span class="explore-crowd" hidden></span>
              </span>
              <span class="fishing-menu-caret" data-icon="chevronDown"></span>
            </button>
            <div class="fishing-menu explore-menu glass" id="${menuId}" hidden>
              ${placeSearchHtml(menuId + "Maps")}
              <div class="fishing-menu-here fishing-narrow">
                <p class="fishing-menu-title" data-here-name></p>
                <p class="fishing-menu-help" data-here-place></p>
                <p class="explore-crowd" hidden></p>
              </div>
              <div class="explore-menu-part">
                <p class="fishing-menu-title" id="${menuId}Spots">Take me to</p>
                <ul class="fishing-menu-list explore-spots" aria-labelledby="${menuId}Spots"></ul>
              </div>
              <div class="explore-menu-part" id="${menuId}Maps" data-maps>${mapListHtml(party)}</div>
              ${placeSearchEmptyHtml()}
              <div class="fishing-menu-options">
                ${switches}
                <label class="explore-look"><span>Look speed</span><input class="explore-look-speed" type="range" min="${LOOK_SPEED_LEAST}" max="${LOOK_SPEED_MOST}" step="0.1"></label>
              </div>
              <fieldset class="explore-colours explore-menu-part">${orbChoiceHtml(menuId + "Colour")}</fieldset>
              <div class="fishing-menu-links">${linksMarkup}</div>
            </div>
          </div>
          <div class="fishing-hud-right">
            <button class="btn fishing-round fishing-camera" type="button" aria-label="Save a screenshot" title="Save a screenshot (P)" aria-keyshortcuts="P" hidden><span data-icon="camera"></span></button>
            <button class="btn fishing-round fishing-chat-button" type="button" aria-label="Chat" title="Chat (T)" aria-keyshortcuts="T" aria-expanded="false" aria-controls="${menuId}Chat" hidden><span data-icon="chat"></span><span class="fishing-chat-dot" hidden></span></button>
            <div class="fishing-fold explore-fold" data-fold>
              <button class="btn fishing-round explore-fold-button explore-people-button" type="button" aria-label="Who's here" title="Who's here" aria-expanded="false" aria-controls="${menuId}People"><span data-icon="users"></span></button>
              <section class="explore-panel" id="${menuId}People" aria-label="Who's here">
                <p class="fishing-menu-title">Who's here</p>
                <p class="explore-nobody">Just you for now. Enjoy the quiet.</p>
                <ul class="explore-people"></ul>
              </section>
            </div>
            <div class="fishing-fold" data-fold>
              <button class="btn fishing-round fishing-fold-button" type="button" aria-label="Sound and music" title="Sound and music" aria-expanded="false" aria-controls="${menuId}Sound"><span class="fishing-sound-icon"></span></button>
              <div class="fishing-sound-holder fishing-fold-body" id="${menuId}Sound"></div>
            </div>
            <button class="btn fishing-round explore-help-button" type="button" aria-label="How to fly" title="How to fly (H)" aria-keyshortcuts="H" aria-expanded="false" aria-controls="${menuId}Help"><span data-icon="info"></span></button>
            <button class="btn fishing-round fishing-full-screen" type="button"></button>
          </div>
        </div>
        <div class="fishing-feed" aria-hidden="true"></div>
        ${chatBoxMarkup(menuId + "Chat")}
        <p class="fishing-status" aria-hidden="true"></p>
        <div class="explore-arrows" role="group" aria-label="Move and turn" hidden>${arrowsHtml()}</div>
        <div class="explore-corner">
          <button class="btn explore-hold explore-speed" type="button" title="Speed"></button>
          <button class="btn explore-hold" type="button" aria-label="Up" title="Up" data-up><span data-icon="chevronUp"></span></button>
          <button class="btn explore-hold" type="button" aria-label="Down" title="Down" data-down><span data-icon="chevronDown"></span></button>
          <div class="explore-ways"><button class="btn fishing-round explore-skip" type="button" aria-label="Skip the ride" title="Skip the ride" hidden><span data-icon="stepForward"></span><span class="explore-skip-word" aria-hidden="true">Skip</span></button><button class="btn fishing-round explore-home" type="button" aria-label="Back to the start" title="Back to the start (R)" aria-keyshortcuts="R"><span data-icon="home"></span></button></div>
        </div>
        <button class="btn explore-way-back" type="button" hidden><span class="explore-way-arrow" data-icon="chevronUp"></span><span>Back to the start</span></button>
        <div class="explore-person" role="group" hidden><span class="explore-dot"></span><span class="explore-person-name"></span><button class="explore-mute" type="button"></button></div>
        <section class="explore-help" id="${menuId}Help" role="dialog" aria-labelledby="${menuId}HelpTitle" hidden>
          <h2 class="fishing-menu-title" id="${menuId}HelpTitle">How to fly</h2>
          <ul class="explore-help-list">${flyingPointsHtml()}</ul>
          <button class="btn explore-got-it" type="button">Got it</button>
        </section>
      </div>
      ${loadingMarkup(menuId + "Loading")}
      <div class="explore-light" aria-hidden="true" hidden></div>
      <p class="visually-hidden" role="status" data-news></p>
    </div>`;
}

// Builds the screen of a map inside `element`. parts:
//   options          exploreOptions
//   party            null, or { isHost, onMap(mapId), onLobby() }
//   getFlight()      the flight now, or null
//   onScreenshot()   resolves when the picture is saved, or failed
//   onChat(channel, text)   returns "sent", "alone" or "offline"
//   onSecret()   the button to the secret place was pressed
//   onHome(), onSpot(spotId)   the player wants to be taken somewhere
//   onSkip()     the player doesn't want to wait for the end of a ride
//   onOption(id)     a switch, the look speed or the colour was changed (and saved)
//   onMute(id, isMuted)    somebody was muted, or isn't any more
//   onTap(x, y)      gives the id of the person at a place on the stage, or null
//   onUse()          the player did something, so they aren't away
//   onStepIn(), onStill(), onBack()   the buttons of the loading screen
// Returns the functions listed at its end.
export function createMapView(element, { options, party, getFlight, onScreenshot, onChat, onHome, onSecret, onSkip, onSpot, onOption, onMute, onTap, onUse, onStepIn, onStill, onBack }) {
  viewCounter = viewCounter + 1;
  const menuId = `exploreMenu${viewCounter}`;
  element.innerHTML = buildMarkup(menuId, party);
  const stage = element.querySelector(".fishing-stage");
  const sceneHost = element.querySelector(".fishing-scene-host");
  const hud = element.querySelector(".fishing-hud");
  const menuElement = element.querySelector(".fishing-menu");
  const mapButton = element.querySelector(".fishing-pond-button");
  const spotList = element.querySelector(".explore-spots");
  const lookSlider = element.querySelector(".explore-look-speed");
  const colourChoice = element.querySelector(".explore-colours");
  const cameraButton = element.querySelector(".fishing-camera");
  const chatButton = element.querySelector(".fishing-chat-button");
  const peopleList = element.querySelector(".explore-people");
  const nobodyLine = element.querySelector(".explore-nobody");
  const soundHolder = element.querySelector(".fishing-sound-holder");
  const soundIcon = element.querySelector(".fishing-sound-icon");
  const helpButton = element.querySelector(".explore-help-button");
  const helpCard = element.querySelector(".explore-help");
  const feedElement = element.querySelector(".fishing-feed");
  const statusLine = element.querySelector(".fishing-status");
  const newsRegion = element.querySelector("[data-news]");
  const arrows = element.querySelector(".explore-arrows");
  const speedButton = element.querySelector(".explore-speed");
  const wayBack = element.querySelector(".explore-way-back");
  const wayArrow = element.querySelector(".explore-way-arrow");
  const personCard = element.querySelector(".explore-person");
  const light = element.querySelector(".explore-light");
  const skipButton = element.querySelector(".explore-skip");
  hydrateIcons(element);

  let map = null;
  let people = [];
  // Whose card is open after a tap on their orb.
  let shownPersonId = null;
  let personTimer = null;
  let messageTimer = null;
  let newsTimer = null;
  const feedTimers = new Set();
  let isShown = false;
  let isDestroyed = false;
  let isSavingPicture = false;

  const soundToggle = createSoundToggle({ hasVolume: true });
  const musicToggle = createSoundToggle({ hasVolume: true, isMusic: true });
  soundHolder.append(soundToggle.element, musicToggle.element);

  // The round sound button shows whether sound is on.
  function showSoundIcon() {
    let name = "volumeOff";
    if (getSettings().game_sound) {
      name = "volume";
    }
    soundIcon.innerHTML = icons[name];
  }
  showSoundIcon();
  const stopFollowingSettings = onSettingsChange(showSoundIcon);

  /* ---------- messages ---------- */

  // Says something to screen readers. Cleared first, so the same words twice in
  // a row are read twice.
  function announce(text) {
    newsRegion.textContent = "";
    window.clearTimeout(newsTimer);
    newsTimer = window.setTimeout(function fillNews() {
      newsRegion.textContent = text;
    }, 60);
  }

  // Shows a message on the status line for a moment, and reads it out.
  function showMessage(text) {
    statusLine.textContent = text;
    window.clearTimeout(messageTimer);
    messageTimer = window.setTimeout(function clearMessage() {
      statusLine.textContent = "";
    }, MESSAGE_MILLISECONDS);
    announce(text);
  }

  // Adds a line to the pop-ups under the buttons. glow colours its edge, null
  // for the plain one.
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
    const timer = window.setTimeout(function removeItem() {
      feedTimers.delete(timer);
      item.remove();
    }, FEED_MILLISECONDS);
    feedTimers.add(timer);
  }

  // Something was said while the chat box was closed.
  function showChatNews(name, channel, text) {
    let glow = null;
    let place = "";
    if (channel === "party") {
      glow = PARTY_COLOUR;
      place = " (party)";
    }
    addToFeed(`${name}${place}: ${text}`, glow);
    announce(`${name}${place}: ${text}`);
  }

  const chatBox = createChatBox({
    box: element.querySelector(".fishing-chat"),
    button: chatButton,
    onSend: onChat,
    onNews: showChatNews,
    onLeave: focusStage,
    onMute: function onMuteChange(id, isMuted) {
      drawPeople();
      onMute(id, isMuted);
    },
  });

  function focusStage() {
    stage.focus({ preventScroll: true });
  }

  // After a click with the mouse the keys fly again: Space would press the same
  // button once more instead of going up.
  function flyOnAfterMouse(event) {
    if (event.pointerType === "mouse") {
      focusStage();
    }
  }

  const fullScreen = createFullScreen({
    element,
    stage,
    button: element.querySelector(".fishing-full-screen"),
    onChange: function onFullScreen() {
      // The keys fly on, in place of pressing the button once more.
      if (isShown && !loading.isShown()) {
        focusStage();
      }
    },
  });

  /* ---------- the menu, the folds and the cards: one open at a time ---------- */

  const folds = [...element.querySelectorAll("[data-fold]")].map((fold) => {
    return { fold, button: fold.querySelector("button") };
  });

  // Opens the fold given and closes the rest; null closes them all.
  function openFold(wanted) {
    for (const { fold, button } of folds) {
      fold.classList.toggle("is-open", fold === wanted);
      button.setAttribute("aria-expanded", String(fold === wanted));
    }
  }

  // The search in the menu. While somebody searches, only the places that fit show
  // under it (css/explore.css).
  const keyboardGuard = createKeyboardGuard(menuElement);
  const placeSearch = createPlaceSearch(menuElement, {
    list: element.querySelector("[data-maps]"),
    getPlaces: function getPlaces() {
      return mapsToOffer(party);
    },
    hasListKeys: true,
    onChange: function onSearchChange(isSearching) {
      menuElement.classList.toggle("is-searching", isSearching);
      menuElement.scrollTop = 0;
      keyboardGuard.refit();
    },
  });

  function closeMenu() {
    placeSearch.clear();
    keyboardGuard.stop();
    menuElement.hidden = true;
    mapButton.setAttribute("aria-expanded", "false");
  }

  function closePerson() {
    window.clearTimeout(personTimer);
    shownPersonId = null;
    personCard.hidden = true;
  }

  // Closes the help. `isSeen` when the player has read it, so that it doesn't
  // open by itself again.
  function closeHelp(isSeen) {
    if (helpCard.hidden) {
      return;
    }
    helpCard.hidden = true;
    helpButton.setAttribute("aria-expanded", "false");
    if (isSeen) {
      options.set({ hasSeenHelp: true });
    }
  }

  function closeEverything() {
    closeMenu();
    openFold(null);
    closePerson();
    closeHelp(true);
  }

  function openHelp() {
    closeEverything();
    controls.releaseAll();
    helpCard.hidden = false;
    helpButton.setAttribute("aria-expanded", "true");
    helpCard.querySelector(".explore-got-it").focus({ preventScroll: true });
  }

  function toggleHelp() {
    if (helpCard.hidden) {
      openHelp();
    } else {
      closeHelp(true);
      focusStage();
    }
  }

  // Opens the menu. With `isReadyToType` the cursor goes to its search; a finger would
  // only get the keyboard in the way of the list.
  function openMenu(isReadyToType) {
    closeEverything();
    controls.releaseAll();
    drawOptions();
    element.querySelector(".place-search").hidden = !mayPickPlace(party);
    menuElement.hidden = false;
    menuElement.scrollTop = 0;
    mapButton.setAttribute("aria-expanded", "true");
    keyboardGuard.start();
    if (isReadyToType && mayPickPlace(party)) {
      placeSearch.focus();
    }
  }

  // Escape: closes whatever lies on top, one thing at a time. While the map
  // loads that is the loading screen, unless the key was for another part of the
  // page, like the search.
  function closeTopmost(event) {
    if (loading.isShown()) {
      if (party === null && (event.target === document.body || stage.contains(event.target))) {
        onBack();
      }
      return;
    }
    const open = folds.find((candidate) => {
      return candidate.fold.classList.contains("is-open");
    });
    if (!helpCard.hidden) {
      closeHelp(true);
      focusStage();
    } else if (!personCard.hidden) {
      closePerson();
      focusStage();
    } else if (!menuElement.hidden) {
      closeMenu();
      mapButton.focus();
    } else if (open !== undefined) {
      openFold(null);
      open.button.focus();
    } else if (chatBox.isOpen()) {
      chatBox.close();
      focusStage();
    }
  }

  // A press beside an open menu or fold closes it.
  function handleDocumentClick(event) {
    // The path from when the click began: a sound switch draws its icon anew.
    const path = event.composedPath();
    function isIn(selector) {
      return path.some((node) => {
        return node instanceof Element && node.matches(selector);
      });
    }
    if (!isIn("[data-fold]")) {
      openFold(null);
    }
    if (!isIn(".fishing-pond-menu")) {
      closeMenu();
    }
  }

  /* ---------- the options ---------- */

  // Whether each switch is on, from the saved options.
  function switchStates(saved) {
    return {
      company: saved.company === "everyone",
      names: saved.areNamesShown,
      flip: saved.isLookFlipped,
      arrows: saved.hasArrowButtons,
      vibration: saved.vibration,
    };
  }

  // Draws the options as they are saved now.
  function drawOptions() {
    const saved = options.get();
    const states = switchStates(saved);
    for (const button of element.querySelectorAll("[data-switch]")) {
      button.setAttribute("aria-checked", String(states[button.dataset.switch] === true));
    }
    lookSlider.value = String(saved.lookSpeed);
    showOrbChoice(colourChoice);
    arrows.hidden = !saved.hasArrowButtons;
  }

  // The option each switch stands for, with its new value.
  function changeOf(id, isOn) {
    if (id === "company") {
      if (isOn) {
        return { company: "everyone" };
      }
      return { company: "party" };
    }
    const names = { names: "areNamesShown", flip: "isLookFlipped", arrows: "hasArrowButtons", vibration: "vibration" };
    return { [names[id]]: isOn };
  }

  function handleSwitch(event) {
    const button = event.target.closest("[data-switch]");
    if (button === null) {
      return;
    }
    const id = button.dataset.switch;
    options.set(changeOf(id, button.getAttribute("aria-checked") !== "true"));
    drawOptions();
    if (id === "vibration") {
      buzz();
    }
    onOption(id);
  }

  /* ---------- who's here ---------- */

  // The words of the mute button for one person.
  function muteWords(id) {
    if (chatBox.isMuted(id)) {
      return "Unmute";
    }
    return "Mute";
  }

  // Sets up a mute button for one person.
  function dressMuteButton(button, person) {
    const words = muteWords(person.id);
    button.textContent = words;
    button.setAttribute("aria-label", `${words} ${nameOrGuardian(person.name)}`);
    button.dataset.mutePerson = person.id;
  }

  function handleMuteClick(event) {
    const button = event.target.closest("[data-mute-person]");
    if (button === null) {
      return;
    }
    const id = button.dataset.mutePerson;
    const person = people.find((candidate) => {
      return candidate.id === id;
    });
    if (person === undefined) {
      return;
    }
    if (chatBox.isMuted(id)) {
      chatBox.unmute(id);
    } else {
      chatBox.mute(id, nameOrGuardian(person.name));
    }
  }

  // Draws the list of people. Names only ever go in as text.
  function drawPeople() {
    // The list is made anew: the keyboard stays with the same person.
    let focusedId = null;
    if (peopleList.contains(document.activeElement)) {
      focusedId = document.activeElement.dataset.mutePerson;
    }
    nobodyLine.hidden = people.length > 0;
    peopleList.hidden = people.length === 0;
    peopleList.textContent = "";
    for (const person of people) {
      const row = document.createElement("li");
      row.className = "explore-person-row";
      const dot = document.createElement("span");
      const colour = COLOURS[readColour(person.colour)];
      dot.className = "explore-dot";
      dot.style.background = colour.swatch;
      const words = document.createElement("span");
      words.className = "explore-person-words";
      const name = document.createElement("strong");
      name.textContent = nameOrGuardian(person.name);
      const details = document.createElement("span");
      details.className = "fishing-menu-help";
      const facts = [colour.name];
      if (person.isParty) {
        facts.unshift("Party");
      }
      if (!person.isHere) {
        facts.push("Not on this map");
      }
      details.textContent = facts.join(", ");
      words.append(name, details);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "explore-mute";
      dressMuteButton(button, person);
      row.append(dot, words, button);
      peopleList.append(row);
      if (person.id === focusedId) {
        button.focus({ preventScroll: true });
      }
    }
    drawPersonCard();
  }

  // Draws the card of the orb that was tapped, or takes it away when they left.
  function drawPersonCard() {
    const person = people.find((candidate) => {
      return candidate.id === shownPersonId;
    });
    if (person === undefined) {
      closePerson();
      return;
    }
    personCard.querySelector(".explore-dot").style.background = COLOURS[readColour(person.colour)].swatch;
    personCard.querySelector(".explore-person-name").textContent = nameOrGuardian(person.name);
    personCard.setAttribute("aria-label", nameOrGuardian(person.name));
    dressMuteButton(personCard.querySelector(".explore-mute"), person);
  }

  // A tap on the stage: on somebody's orb it shows who they are.
  function handleTap(across, down) {
    closeEverything();
    const id = onTap(across, down);
    if (id === null) {
      return;
    }
    shownPersonId = id;
    personCard.hidden = false;
    drawPersonCard();
    if (personCard.hidden) {
      return;
    }
    // Beside the finger, but inside the stage.
    const half = personCard.offsetWidth / 2 + 8;
    const left = Math.min(stage.clientWidth - half, Math.max(half, across));
    const top = Math.max(personCard.offsetHeight + 70, down - 24);
    personCard.style.left = `${left}px`;
    personCard.style.top = `${top}px`;
    personTimer = window.setTimeout(closePerson, PERSON_MILLISECONDS);
  }

  /* ---------- the controls ---------- */

  const loading = createLoading(element.querySelector(".explore-loading"), { hasBack: party === null, onStepIn, onStill, onBack });

  // Saves a picture, one at a time. The button only gets marked as busy, so the
  // keyboard stays where it is.
  async function takeScreenshot() {
    if (cameraButton.hidden || isSavingPicture) {
      return;
    }
    isSavingPicture = true;
    cameraButton.setAttribute("aria-disabled", "true");
    await onScreenshot();
    isSavingPicture = false;
    cameraButton.removeAttribute("aria-disabled");
  }

  function openChat() {
    if (chatButton.hidden) {
      return;
    }
    controls.releaseAll();
    closeEverything();
    chatBox.openToType();
  }

  function goHome() {
    closeEverything();
    onHome();
    focusStage();
  }

  // Writes the speed on its button, like "2x".
  function drawSpeed(scale) {
    speedButton.textContent = `${scale}x`;
    speedButton.setAttribute("aria-label", `Speed ${scale}x`);
  }

  const controls = createControls(stage, {
    getFlight,
    stick: element.querySelector(".explore-stick"),
    upButton: element.querySelector("[data-up]"),
    downButton: element.querySelector("[data-down]"),
    speedButton,
    isBlocked: function isBlocked() {
      return !isShown || loading.isShown();
    },
    onScreenshot: takeScreenshot,
    onChat: openChat,
    onHelp: toggleHelp,
    onHome: goHome,
    onClose: closeTopmost,
    onSpeed: function onSpeed(scale) {
      drawSpeed(scale);
      showMessage(`Speed ${scale}x`);
    },
    onRaceHint: function onRaceHint() {
      showMessage("Push past the ring to race.");
    },
    onTap: handleTap,
    onUse,
  });

  mapButton.addEventListener("click", function onMapButton(event) {
    if (menuElement.hidden) {
      openMenu(!isTouchFirst() && event.pointerType !== "touch");
    } else {
      closeMenu();
      flyOnAfterMouse(event);
    }
  });
  for (const { fold, button } of folds) {
    button.addEventListener("click", function onFoldButton(event) {
      const shouldOpen = !fold.classList.contains("is-open");
      closeEverything();
      if (shouldOpen) {
        controls.releaseAll();
        openFold(fold);
      } else {
        flyOnAfterMouse(event);
      }
    });
  }
  menuElement.addEventListener("click", handleSwitch);
  menuElement.addEventListener("click", function onMenuClick(event) {
    const spotButton = event.target.closest("[data-spot]");
    const mapLink = event.target.closest("[data-map]");
    if (spotButton !== null) {
      closeMenu();
      focusStage();
      onSpot(spotButton.dataset.spot);
    } else if (mapLink !== null) {
      closeMenu();
      focusStage();
      if (party !== null) {
        // The host takes everybody along instead of following the link.
        event.preventDefault();
        event.stopPropagation();
        party.onMap(mapLink.dataset.map);
      }
    }
  });
  lookSlider.addEventListener("input", function onLookSpeed() {
    options.set({ lookSpeed: Number(lookSlider.value) });
    onOption("lookSpeed");
  });
  followOrbChoice(colourChoice, function onPick() {
    onOption("colour");
  });
  peopleList.addEventListener("click", handleMuteClick);
  personCard.addEventListener("click", handleMuteClick);
  cameraButton.addEventListener("click", function onCameraButton(event) {
    takeScreenshot();
    flyOnAfterMouse(event);
  });
  chatButton.addEventListener("click", function onChatButton() {
    controls.releaseAll();
    closeEverything();
  });
  helpButton.addEventListener("click", toggleHelp);
  helpCard.querySelector(".explore-got-it").addEventListener("click", toggleHelp);
  element.querySelector(".explore-home").addEventListener("click", goHome);
  skipButton.addEventListener("click", function onSkipClick() {
    onSkip();
    focusStage();
  });
  wayBack.addEventListener("click", goHome);
  arrows.addEventListener("click", function onArrow(event) {
    const button = event.target.closest("[data-way]");
    if (button !== null) {
      controls.nudge(button.dataset.way);
    }
  });
  if (party !== null) {
    element.querySelector("[data-lobby]").addEventListener("click", party.onLobby);
  }
  element.hidden = true;

  /* ---------- what the screen calls ---------- */

  // The button to the secret place, beside the one for the start. Only the map with
  // the way there has it, for somebody who has found the place.
  function drawSecretButton() {
    const old = element.querySelector(".explore-secret-button");
    if (old !== null) {
      old.remove();
    }
    if (!hasSecretButton(map.id, exploreOptions.get().hasFoundSecret)) {
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn fishing-round explore-secret-button";
    button.title = "Go to the Galaxy Pools";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = `<span data-icon="galaxy"></span>`;
    hydrateIcons(button);
    button.addEventListener("click", onSecret);
    element.querySelector(".explore-ways").prepend(button);
  }

  // Shows the way out of a ride from one hall to another, while there is one.
  function setRiding(isRiding) {
    if (skipButton.hidden !== isRiding) {
      return;
    }
    skipButton.hidden = !isRiding;
    if (isRiding) {
      announce("The door shuts, and you're on your way. Skip takes you straight there.");
    }
  }

  // Says which map this is, and puts the loading screen over it.
  function setMap(mapId) {
    map = mapById(mapId);
    closeEverything();
    chatBox.close();
    chatBox.startVisit();
    for (const nameElement of element.querySelectorAll(".fishing-pond-name, [data-here-name]")) {
      nameElement.textContent = map.name;
    }
    element.querySelector("[data-here-place]").textContent = map.place;
    drawSecretButton();
    // A place may have been found since.
    element.querySelector("[data-maps]").innerHTML = mapListHtml(party);
    if (map.kind === "pond") {
      stage.setAttribute("data-pond", map.sceneId);
    } else {
      stage.removeAttribute("data-pond");
    }
    stage.setAttribute("aria-label", `${map.name}. Arrow keys to fly, Space and C for up and down, H for help.`);
    for (const link of element.querySelectorAll("[data-map]")) {
      if (link.dataset.map === mapId) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    statusLine.textContent = "";
    feedElement.textContent = "";
    wayBack.hidden = true;
    setCrowd(1);
    setPeople([]);
    spotList.textContent = "";
    hud.hidden = true;
    stage.setAttribute("tabindex", "-1");
    loading.show(map);
  }

  // Whether there is a 3D view: without one there is nothing to photograph, and
  // nothing to steer.
  function setPicture(hasPicture) {
    cameraButton.hidden = !hasPicture;
    stage.classList.toggle("is-still", !hasPicture);
  }

  // The player steps in: the loading screen goes and the buttons come.
  // hasPicture is false without the 3D view.
  function setReady({ spots, hasPicture }) {
    setPicture(hasPicture);
    for (const spot of spots) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fishing-menu-pond explore-spot";
      button.dataset.spot = spot.id;
      button.textContent = spot.name;
      item.append(button);
      spotList.append(item);
    }
    drawOptions();
    drawSpeed(controls.getSpeed());
    loading.hide();
    hud.hidden = false;
    stage.setAttribute("tabindex", "0");
    focusStage();
    if (stage.getBoundingClientRect().top < 0) {
      // On a tiny screen the page was scrolled down to "Step in": the buttons
      // and the help are at the top.
      stage.scrollIntoView({ block: "start" });
    }
    if (window.matchMedia(NARROW_SCREEN).matches) {
      // The map's button only has a pin on it there.
      addToFeed(`You're at ${map.sentenceName}.`, null);
    }
    if (hasPicture && !options.get().hasSeenHelp) {
      openHelp();
    }
  }

  // How many people are on this map, this player included.
  function setCrowd(count) {
    for (const line of element.querySelectorAll(".explore-crowd")) {
      line.hidden = count < 2;
      line.textContent = `${count} Guardians here`;
    }
    let words = "";
    if (count > 1) {
      words = ` ${count} Guardians here.`;
    }
    if (map !== null) {
      mapButton.setAttribute("aria-label", `${map.name}, ${map.place}.${words} Places and options`);
    }
  }

  // Everybody else: [{ id, name, colour, isParty, isHere }], party first.
  function setPeople(list) {
    people = [...list].sort((first, second) => {
      return Number(second.isParty) - Number(first.isParty);
    });
    drawPeople();
  }

  // Shows where the start is, for a player far out: { x, y } on the stage and the
  // angle of the arrow in degrees (0 is up), or null.
  function setWayBack(pointer) {
    if (pointer === null) {
      wayBack.hidden = true;
      return;
    }
    wayBack.hidden = false;
    wayBack.style.transform = `translate(calc(${pointer.x}px - 50%), calc(${pointer.y}px - 50%))`;
    wayArrow.style.transform = `rotate(${pointer.angle}deg)`;
  }

  // Fills the stage with light, from 0 (none) to 1 (nothing else to be seen).
  function setLight(share) {
    light.classList.remove("is-fading");
    light.hidden = share <= 0;
    light.style.opacity = String(share * share);
  }

  // Lets that light fade off whatever is on the stage now.
  function fadeLight() {
    setLight(1);
    // The browser has to have drawn it once, or there is nothing to fade from.
    light.getBoundingClientRect();
    light.classList.add("is-fading");
    light.style.opacity = "0";
  }

  function show() {
    if (isShown || isDestroyed) {
      return;
    }
    isShown = true;
    element.hidden = false;
    document.addEventListener("click", handleDocumentClick);
    controls.show();
  }

  function hide() {
    element.hidden = true;
    if (!isShown) {
      return;
    }
    isShown = false;
    fullScreen.leaveIfHidden();
    closeEverything();
    loading.hide();
    controls.hide();
    document.removeEventListener("click", handleDocumentClick);
  }

  // Takes everything down.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    hide();
    isDestroyed = true;
    stopFollowingSettings();
    window.clearTimeout(messageTimer);
    window.clearTimeout(newsTimer);
    window.clearTimeout(personTimer);
    for (const timer of feedTimers) {
      window.clearTimeout(timer);
    }
    fullScreen.destroy();
    placeSearch.destroy();
    soundToggle.destroy();
    musicToggle.destroy();
    controls.destroy();
    loading.destroy();
    element.innerHTML = "";
  }

  return {
    setMap,
    setReady,
    setPicture,
    setCrowd,
    setPeople,
    setWayBack,
    setRiding,
    setLight,
    fadeLight,
    show,
    hide,
    destroy,
    loading,
    showMessage,
    announce,
    drawOptions,
    releaseAll: controls.releaseAll,
    setChatChannels: chatBox.setChannels,
    // Something somebody said. Returns whether it was shown: a muted person's
    // words must not float over their orb either.
    addChat: chatBox.add,
    isMuted: chatBox.isMuted,
    // The element the world draws into, and the stage's size.
    getSceneHost() {
      return sceneHost;
    },
    getSize() {
      return { width: stage.clientWidth, height: stage.clientHeight };
    },
  };
}
