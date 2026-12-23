// The player's own choices in Fishing, saved on this device and shared by the
// fishing screen and the party lobby.
//   relaxedHook   more time to hook a fish
//   company       whose rods are seen at a pond: "everyone" there, or only the
//                 player's "party"
//   vibration     short vibrations, on phones that can (haptics.js)

const STORAGE_KEY = "destinycorridors.fishing.options";
export const COMPANY_CHOICES = ["everyone", "party"];

// Reads the saved options. Anything unreadable gives the defaults.
function readOptions() {
  const options = { relaxedHook: false, company: "everyone", vibration: true };
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved !== null && typeof saved === "object") {
      if (saved.relaxedHook === true) {
        options.relaxedHook = true;
      }
      if (COMPANY_CHOICES.includes(saved.company)) {
        options.company = saved.company;
      }
      if (saved.vibration === false) {
        options.vibration = false;
      }
    }
  } catch (error) {
    // Unreadable options: the defaults are fine.
  }
  return options;
}

let current = null;
const changeHandlers = new Set();

// Another tab changed them: read them again, so this tab doesn't write its old
// ones back.
if (typeof window !== "undefined") {
  window.addEventListener("storage", function onStorage(event) {
    if (event.key === STORAGE_KEY || event.key === null) {
      current = null;
      for (const handler of [...changeHandlers]) {
        handler();
      }
    }
  });
}

export const fishingOptions = {
  // A copy of the current options.
  get() {
    if (current === null) {
      current = readOptions();
    }
    return { ...current };
  },
  // Calls handler() when they were changed in another tab. Returns a function
  // that stops that.
  onChangedElsewhere(handler) {
    changeHandlers.add(handler);
    return function stopListening() {
      changeHandlers.delete(handler);
    };
  },
  // Changes the options given and saves them on this device.
  set(changes) {
    const next = this.get();
    if (typeof changes.relaxedHook === "boolean") {
      next.relaxedHook = changes.relaxedHook;
    }
    if (COMPANY_CHOICES.includes(changes.company)) {
      next.company = changes.company;
    }
    if (typeof changes.vibration === "boolean") {
      next.vibration = changes.vibration;
    }
    current = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (error) {
      // Not saved on this device; the choice still holds for now.
    }
  },
};

// The radio buttons for whose rods to see, for the pond picker and the party
// lobby. `name` is the group's name on the page.
export function companyChoiceHtml(name) {
  return `
    <legend class="field-label">Whose rods do you want to see?</legend>
    <label class="party-style-option"><input type="radio" name="${name}" value="everyone" /><span>Everyone at the pond</span></label>
    <label class="party-style-option"><input type="radio" name="${name}" value="party" /><span>Only my party</span></label>
    <p class="muted party-small">Pick only your party and nobody outside it sees your rod or chat either.</p>`;
}

// Ticks the saved choice in `element` (which holds companyChoiceHtml) and
// saves a new one as it is made.
export function followCompanyChoice(element) {
  for (const radio of element.querySelectorAll("input[type=radio]")) {
    radio.addEventListener("change", function onChoice() {
      if (radio.checked) {
        fishingOptions.set({ company: radio.value });
      }
    });
  }
  showCompanyChoice(element);
}

// Ticks the saved choice again (it can change elsewhere).
export function showCompanyChoice(element) {
  for (const radio of element.querySelectorAll("input[type=radio]")) {
    radio.checked = radio.value === fishingOptions.get().company;
  }
}
