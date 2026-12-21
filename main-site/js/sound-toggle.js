// A reusable sound control for a game's play screen: a switch button that
// turns game sounds on or off, with a volume slider that shows only while
// sound is on. It reads and writes the same settings as the settings window
// (game_sound and game_volume), so both always agree. Sound is off until a
// player turns it on here or in the settings.

import { getSettings, saveSettings, onSettingsChange } from "./settings.js";
import { icons } from "./icons.js";

// Counts the controls made so far, so each one gets its own element ids.
let controlCount = 0;

// Builds the sound control and returns { element, update, destroy }.
// options: onChange(settings) runs after the player changes sound or volume
// (a game uses it to call setEnabled and setVolume on its sound player),
// hasVolume (default true) shows the volume slider while sound is on.
// The caller puts `element` on the page; call destroy() when the screen goes
// away so the control stops listening for settings changes.
export function createSoundToggle(options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  let hasVolume = true;
  if (given.hasVolume === false) {
    hasVolume = false;
  }
  controlCount = controlCount + 1;
  const sliderId = `soundVolume${controlCount}`;

  const element = document.createElement("div");
  element.className = "sound-control";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-quiet sound-toggle";
  button.setAttribute("role", "switch");
  // The name is the visible word "Sound" (WCAG 2.5.3: a voice user says what
  // they see); the switch's aria-checked carries on or off, so the visible
  // "On" / "Off" beside it is hidden from the name.
  const iconSpan = document.createElement("span");
  iconSpan.className = "sound-toggle-icon";
  const labelSpan = document.createElement("span");
  labelSpan.className = "sound-toggle-label";
  labelSpan.textContent = "Sound";
  const stateSpan = document.createElement("span");
  stateSpan.className = "sound-toggle-state";
  stateSpan.setAttribute("aria-hidden", "true");
  button.append(iconSpan, labelSpan, stateSpan);
  element.append(button);

  let slider = null;
  let sliderLabel = null;
  if (hasVolume) {
    sliderLabel = document.createElement("label");
    sliderLabel.className = "visually-hidden";
    sliderLabel.setAttribute("for", sliderId);
    sliderLabel.textContent = "Game sound volume";
    slider = document.createElement("input");
    slider.type = "range";
    slider.id = sliderId;
    slider.className = "volume-slider sound-volume";
    slider.min = "0";
    slider.max = "100";
    slider.step = "5";
    element.append(sliderLabel, slider);
  }

  // Shows the current settings: the switch state, its icon and the slider.
  function update() {
    const settings = getSettings();
    button.setAttribute("aria-checked", String(settings.game_sound));
    if (settings.game_sound) {
      iconSpan.innerHTML = icons.volume;
      stateSpan.textContent = "On";
    } else {
      iconSpan.innerHTML = icons.volumeOff;
      stateSpan.textContent = "Off";
    }
    if (slider !== null) {
      const percent = Math.round(settings.game_volume * 100);
      slider.value = String(percent);
      slider.setAttribute("aria-valuetext", `${percent} percent`);
      slider.hidden = !settings.game_sound;
      sliderLabel.hidden = !settings.game_sound;
    }
  }

  // Runs the caller's onChange after a change made with this control.
  function tellCaller() {
    if (typeof given.onChange === "function") {
      given.onChange(getSettings());
    }
  }

  button.addEventListener("click", () => {
    saveSettings({ game_sound: !getSettings().game_sound });
    tellCaller();
  });
  if (slider !== null) {
    slider.addEventListener("input", () => {
      saveSettings({ game_volume: Number(slider.value) / 100 });
      tellCaller();
    });
  }
  // A change made in the settings window shows here too.
  const stopListening = onSettingsChange(update);
  update();

  return {
    element: element,
    update: update,
    // Stops listening for settings changes. Safe to call twice.
    destroy() {
      stopListening();
    }
  };
}
