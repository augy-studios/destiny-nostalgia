// The Focused Fishing meter. It fills when a Legendary or Exotic is caught and
// gives better odds as it passes each of its five sections. The session only
// uses this interface, so a later party layer can hand it a shared meter that
// has the same functions.

export const FOCUS_MAXIMUM = 100;
export const FOCUS_SECTIONS = 5;
export const FOCUS_GAIN = { legendary: 10, exotic: 25 };

// Turns a value (0 to 100) into a tier (0 to 5).
function tierForValue(value) {
  const sectionSize = FOCUS_MAXIMUM / FOCUS_SECTIONS;
  return Math.min(FOCUS_SECTIONS, Math.floor(value / sectionSize));
}

// Makes a meter that starts empty. onChange listeners hear about every change
// of the value, with the tier before and after.
export function createFocusMeter() {
  let value = 0;
  const listeners = [];

  // Sets the value and tells the listeners if it really changed.
  function changeValue(newValue) {
    const previousTier = tierForValue(value);
    if (newValue === value) {
      return { value, tier: previousTier, previousTier };
    }
    value = newValue;
    const result = { value, tier: tierForValue(value), previousTier };
    for (const listener of listeners.slice()) {
      listener({ value: result.value, tier: result.tier, previousTier: result.previousTier });
    }
    return result;
  }

  return {
    // The meter value, 0 to 100.
    getValue() {
      return value;
    },
    // The tier, 0 to 5.
    getTier() {
      return tierForValue(value);
    },
    // Adds what a catch of this rarity is worth (nothing for Uncommon or Rare).
    recordCatch(rarityId) {
      let gain = 0;
      if (rarityId === "legendary") {
        gain = FOCUS_GAIN.legendary;
      }
      if (rarityId === "exotic") {
        gain = FOCUS_GAIN.exotic;
      }
      return changeValue(Math.min(FOCUS_MAXIMUM, value + gain));
    },
    // Sets the value directly (clamped 0 to 100), for a shared party meter.
    setValue(newValue) {
      let safeValue = 0;
      if (Number.isFinite(newValue)) {
        safeValue = Math.max(0, Math.min(FOCUS_MAXIMUM, newValue));
      }
      return changeValue(safeValue);
    },
    // Empties the meter.
    reset() {
      return changeValue(0);
    },
    // Listens for changes. Returns a function that stops listening.
    onChange(listener) {
      listeners.push(listener);
      return function unsubscribe() {
        const position = listeners.indexOf(listener);
        if (position >= 0) {
          listeners.splice(position, 1);
        }
      };
    },
  };
}
