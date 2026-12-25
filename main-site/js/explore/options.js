// The player's own choices in Explore, saved on this device and shared by the
// screen and the party lobby.
//   company          who is seen: "everyone" on the map, or only the "party"
//   colour           the orb's colour, 0 to 6 (colours.js)
//   areNamesShown    names over the orbs
//   isLookFlipped    dragging up looks down
//   lookSpeed        how fast dragging turns the view, 0.4 to 2.5
//   hasArrowButtons  buttons for moving and turning
//   vibration        short vibrations, on phones that can
//   hasSeenHelp      the help card was closed once
//   hasFoundSecret   the way to the secret place was found (secret-way.js)
//   hasRaced         a thumb was pushed past the stick's ring once
import { COLOUR_COUNT, FIRST_COLOUR } from "./limits.js";

const STORAGE_KEY = "destinycorridors.explore.options";
export const COMPANY_CHOICES = ["everyone", "party"];
export const LOOK_SPEED_LEAST = 0.4;
export const LOOK_SPEED_MOST = 2.5;
const SWITCHES = ["areNamesShown", "isLookFlipped", "hasArrowButtons", "vibration", "hasSeenHelp", "hasRaced", "hasFoundSecret"];

// Copies the choices of `changes` that make sense into `options`.
function takeChanges(options, changes) {
  if (COMPANY_CHOICES.includes(changes.company)) {
    options.company = changes.company;
  }
  if (Number.isInteger(changes.colour) && changes.colour >= 0 && changes.colour < COLOUR_COUNT) {
    options.colour = changes.colour;
  }
  if (Number.isFinite(changes.lookSpeed)) {
    options.lookSpeed = Math.min(Math.max(changes.lookSpeed, LOOK_SPEED_LEAST), LOOK_SPEED_MOST);
  }
  for (const name of SWITCHES) {
    if (typeof changes[name] === "boolean") {
      options[name] = changes[name];
    }
  }
}

// Reads the saved options. Anything unreadable gives the defaults.
function readOptions() {
  const options = {
    company: "everyone", colour: FIRST_COLOUR, areNamesShown: true, isLookFlipped: false, lookSpeed: 1, hasArrowButtons: false, vibration: true, hasSeenHelp: false, hasFoundSecret: false, hasRaced: false,
  };
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved !== null && typeof saved === "object") {
      takeChanges(options, saved);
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

export const exploreOptions = {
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
  // Changes the options given and saves them on this device. Values that make
  // no sense are left out.
  set(changes) {
    const next = this.get();
    takeChanges(next, changes);
    current = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (error) {
      // Not saved on this device; the choice still holds for now.
    }
  },
};
