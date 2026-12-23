// Player settings, kept in this browser. Storage key destinycorridors.settings
// holds { name, auto_submit, auto_replay, show_timer, moving_background,
// game_sound, game_volume, game_music, music_volume, graphics_quality } where moving_background
// is "moving", "still" or "off", graphics_quality is "ultra", "high", "medium" or "low"
// (js/graphics-quality.js), game_sound is false until a player turns game sounds on, and
// game_volume is a number from 0 to 1. game_music and music_volume are the
// same for Destinillion's music, which plays only while game_sound is on. There is no difficulty
// setting anywhere on this site. This file also wires up the settings modal
// (the name form and the on/off switches) when its markup is on the page.

import { call, errorText } from "./api.js";
import { openModal, findElementById } from "./ui.js";

// The localStorage key the settings are saved under.
const SETTINGS_STORAGE_KEY = "destinycorridors.settings";

// What a player gets before they change anything.
const DEFAULT_SETTINGS = { name: null, auto_submit: false, auto_replay: false, show_timer: true, moving_background: "moving", game_sound: false, game_volume: 0.7, game_music: true, music_volume: 0.6, graphics_quality: "ultra" };

// The choices for the moving background setting.
const MOVING_BACKGROUND_CHOICES = ["moving", "still", "off"];

// The choices for the graphics quality setting, best first.
const GRAPHICS_QUALITY_CHOICES = ["ultra", "high", "medium", "low"];

// The settings held in memory after the first read; null until then.
let currentSettings = null;
// Functions to call after every save (see onSettingsChange).
const settingsListeners = new Set();

// Turns a saved volume into a number from 0 to 1. Anything that is not a
// number gives that setting's default volume.
function cleanVolume(value, settingName) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_SETTINGS[settingName];
  }
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

// Reads the saved settings from localStorage and checks each one, falling
// back to the default for anything missing or the wrong type.
function loadSettings() {
  let savedSettings = {};
  try {
    const savedText = localStorage.getItem(SETTINGS_STORAGE_KEY);
    let textToParse = savedText;
    if (savedText === null || savedText === undefined) {
      textToParse = "{}";
    }
    const parsedSettings = JSON.parse(textToParse);
    if (parsedSettings === null || parsedSettings === undefined) {
      savedSettings = {};
    } else {
      savedSettings = parsedSettings;
    }
  } catch {
    // Unreadable or blocked storage: the defaults.
  }
  const loadedSettings = { ...DEFAULT_SETTINGS };
  if (typeof savedSettings.name === "string" && savedSettings.name.trim()) {
    loadedSettings.name = savedSettings.name.trim();
  }
  loadedSettings.auto_submit = savedSettings.auto_submit === true;
  loadedSettings.auto_replay = savedSettings.auto_replay === true;
  if (savedSettings.show_timer === false) {
    loadedSettings.show_timer = false;
  }
  if (MOVING_BACKGROUND_CHOICES.includes(savedSettings.moving_background)) {
    loadedSettings.moving_background = savedSettings.moving_background;
  }
  if (GRAPHICS_QUALITY_CHOICES.includes(savedSettings.graphics_quality)) {
    loadedSettings.graphics_quality = savedSettings.graphics_quality;
  }
  // Sound is off unless it was switched on, and the volume is kept in range.
  loadedSettings.game_sound = savedSettings.game_sound === true;
  loadedSettings.game_volume = cleanVolume(savedSettings.game_volume, "game_volume");
  loadedSettings.game_music = savedSettings.game_music !== false;
  loadedSettings.music_volume = cleanVolume(savedSettings.music_volume, "music_volume");
  // Adding scores automatically needs a name to add them under.
  if (!loadedSettings.name) {
    loadedSettings.auto_submit = false;
  }
  return loadedSettings;
}

// Returns a copy of the current settings, loading them on first use.
export function getSettings() {
  if (currentSettings === null || currentSettings === undefined) {
    currentSettings = loadSettings();
  }
  return { ...currentSettings };
}

// Applies the given changes, saves everything, redraws the modal and tells
// every listener. Returns the settings as they are afterwards.
export function saveSettings(changes) {
  const settingsBefore = getSettings();
  currentSettings = { ...settingsBefore, ...changes };
  if (typeof currentSettings.name === "string") {
    const trimmedName = currentSettings.name.trim();
    if (trimmedName) {
      currentSettings.name = trimmedName;
    } else {
      currentSettings.name = null;
    }
  }
  if (!currentSettings.name) {
    currentSettings.auto_submit = false;
  }
  currentSettings.game_volume = cleanVolume(currentSettings.game_volume, "game_volume");
  currentSettings.music_volume = cleanVolume(currentSettings.music_volume, "music_volume");
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(currentSettings));
  } catch {
    // Kept for this page view only.
  }
  applyMovingBackground();
  renderSettingsModal();
  const settingsAfter = getSettings();
  for (const listener of settingsListeners) {
    try {
      listener(settingsAfter, settingsBefore);
    } catch (error) {
      console.warn("settings listener failed:", error);
    }
  }
  return settingsAfter;
}

// listener(settings, previous) runs after every save. Returns an unsubscribe.
export function onSettingsChange(listener) {
  settingsListeners.add(listener);
  return () => {
    return settingsListeners.delete(listener);
  };
}

// Puts the moving background choice on <html> as data-motion, so CSS can
// show, still or hide the watermark. index.html does the same before first
// paint so there is no flash.
export function applyMovingBackground() {
  document.documentElement.setAttribute("data-motion", getSettings().moving_background);
}

/* The modal. Only wired when its markup is on the page. */

// Updates the modal to show the current settings: the saved name, the state
// of each switch, and whether automatic adding is allowed.
function renderSettingsModal() {
  if (!findElementById("settingsModal")) {
    return;
  }
  const settings = getSettings();
  const clearNameButton = findElementById("clearNameBtn");
  if (clearNameButton) {
    clearNameButton.classList.toggle("hidden", !settings.name);
  }
  if (findElementById("savedName")) {
    let nameText = "Not set yet";
    if (settings.name !== null && settings.name !== undefined) {
      nameText = settings.name;
    }
    findElementById("savedName").textContent = `Your name: ${nameText}`;
  }

  document.querySelectorAll("#settingsModal [data-setting]").forEach((switchElement) => {
    const isOn = settings[switchElement.dataset.setting];
    switchElement.setAttribute("aria-checked", String(isOn));
    const stateLabel = switchElement.querySelector(".switch-state");
    if (stateLabel) {
      if (isOn) {
        stateLabel.textContent = "On";
      } else {
        stateLabel.textContent = "Off";
      }
    }
  });
  document.querySelectorAll("#settingsModal [data-motion-choice]").forEach((choiceButton) => {
    const isChosen = choiceButton.dataset.motionChoice === settings.moving_background;
    choiceButton.setAttribute("aria-pressed", String(isChosen));
    choiceButton.classList.toggle("active", isChosen);
  });
  document.querySelectorAll("#settingsModal [data-quality-choice]").forEach((choiceButton) => {
    const isChosen = choiceButton.dataset.qualityChoice === settings.graphics_quality;
    choiceButton.setAttribute("aria-pressed", String(isChosen));
    choiceButton.classList.toggle("active", isChosen);
  });
  const volumeSlider = findElementById("gameVolume");
  if (volumeSlider) {
    volumeSlider.value = String(Math.round(settings.game_volume * 100));
    volumeSlider.disabled = !settings.game_sound;
    volumeSlider.setAttribute("aria-valuetext", `${Math.round(settings.game_volume * 100)} percent`);
  }
  const musicSwitch = document.querySelector('#settingsModal [data-setting="game_music"]');
  if (musicSwitch) {
    musicSwitch.disabled = !settings.game_sound;
  }
  const musicSlider = findElementById("musicVolume");
  if (musicSlider) {
    musicSlider.value = String(Math.round(settings.music_volume * 100));
    musicSlider.disabled = !settings.game_sound || !settings.game_music;
    musicSlider.setAttribute("aria-valuetext", `${Math.round(settings.music_volume * 100)} percent`);
  }
  const autoSubmitSwitch = document.querySelector('#settingsModal [data-setting="auto_submit"]');
  if (autoSubmitSwitch) {
    autoSubmitSwitch.disabled = !settings.name;
  }
  const autoNote = findElementById("autoNote");
  if (autoNote) {
    autoNote.classList.toggle("hidden", Boolean(settings.name));
  }
}

// Checks a name with the server (the same check a score submission gets) and
// saves it. Resolves to null, or to what to tell the player when it can't be.
export async function checkAndSaveName(value) {
  const enteredName = value.trim();
  if (!enteredName) {
    return "Type a name first.";
  }
  try {
    const serverResult = await call("POST", "/api/leaderboard/name", { name: enteredName });
    let nameToSave = enteredName;
    if (serverResult !== null && serverResult !== undefined) {
      if (serverResult.name !== null && serverResult.name !== undefined) {
        nameToSave = serverResult.name;
      }
    }
    saveSettings({ name: nameToSave });
    return null;
  } catch (error) {
    return errorText(error, "You need to be online to check a name.");
  }
}

// Handles the name form. Shows a message either way.
async function onSaveName(event) {
  event.preventDefault();
  const nameInput = findElementById("settingsName");
  const messageElement = findElementById("nameMsg");
  findElementById("saveNameBtn").disabled = true;
  messageElement.textContent = "";
  const problem = await checkAndSaveName(nameInput.value);
  findElementById("saveNameBtn").disabled = false;
  if (problem !== null) {
    messageElement.textContent = problem;
    nameInput.focus();
    return;
  }
  nameInput.value = "";
  messageElement.textContent = "Saved.";
}

// Opens the settings modal with a clean name form.
export function openSettings() {
  if (findElementById("nameMsg")) {
    findElementById("nameMsg").textContent = "";
  }
  if (findElementById("settingsName")) {
    findElementById("settingsName").value = "";
  }
  renderSettingsModal();
  openModal("settingsModal");
}

// Connects the settings button, the name form, the clear-name button and the
// switches to their handlers, and draws the modal's first state.
export function initSettings() {
  const settingsButton = findElementById("settingsBtn");
  if (settingsButton) {
    settingsButton.addEventListener("click", openSettings);
  }
  const nameForm = findElementById("nameForm");
  if (nameForm) {
    nameForm.addEventListener("submit", onSaveName);
  }
  const clearNameButton = findElementById("clearNameBtn");
  if (clearNameButton) {
    clearNameButton.addEventListener("click", () => {
      saveSettings({ name: null });
      findElementById("nameMsg").textContent = "Name cleared.";
    });
  }
  document.querySelectorAll("#settingsModal [data-setting]").forEach((switchElement) => {
    switchElement.addEventListener("click", () => {
      const settingName = switchElement.dataset.setting;
      saveSettings({ [settingName]: !getSettings()[settingName] });
    });
  });
  const volumeSlider = findElementById("gameVolume");
  if (volumeSlider) {
    volumeSlider.addEventListener("input", () => {
      saveSettings({ game_volume: Number(volumeSlider.value) / 100 });
    });
  }
  const musicSlider = findElementById("musicVolume");
  if (musicSlider) {
    musicSlider.addEventListener("input", () => {
      saveSettings({ music_volume: Number(musicSlider.value) / 100 });
    });
  }
  document.querySelectorAll("#settingsModal [data-motion-choice]").forEach((choiceButton) => {
    choiceButton.addEventListener("click", () => {
      saveSettings({ moving_background: choiceButton.dataset.motionChoice });
    });
  });
  document.querySelectorAll("#settingsModal [data-quality-choice]").forEach((choiceButton) => {
    choiceButton.addEventListener("click", () => {
      saveSettings({ graphics_quality: choiceButton.dataset.qualityChoice });
    });
  });
  applyMovingBackground();
  renderSettingsModal();
}
