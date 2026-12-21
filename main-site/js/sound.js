// Sound effects player for the site's games. It plays the recorded files
// delivered in a game's sounds folder (sounds/destinillion/ by default, or
// the folder and names a game passes in) with HTMLAudioElement: nothing is
// synthesised. Where the browser has WebAudio, each element is routed through
// a gain node (the level control), because iPhone and iPad ignore the
// element's own volume property; the gain node only scales the recording. Sound is off until the game turns it on, a missing file or
// missing audio support is silent, and nothing plays while the tab is hidden.

// Every sound name and the level (0 to 1) it plays at, before the master volume.
export const SOUND_LEVELS = {
  "flight-short": 0.7,
  "flight-medium": 0.7,
  "flight-long": 0.7,
  arrive: 0.6,
  correct: 0.8,
  wrong: 0.8,
  tick: 0.5,
  timeout: 0.7,
  finish: 0.8,
  tap: 0.6
};

// Keeps a number between 0 and 1; anything that is not a number becomes 0.
function clampUnit(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 0;
  }
  if (number < 0) {
    return 0;
  }
  if (number > 1) {
    return 1;
  }
  return number;
}

// Creates the player. options: baseUrl (folder of the mp3 files, with or
// without a trailing slash), levels (optional: a map of sound name to level,
// 0 to 1, naming the sounds this player knows; without it the player keeps
// SOUND_LEVELS above), enabled (default false), volume (0 to 1, default
// 1), createAudio (test hook: a function from url to an audio-like object)
// and createAudioContext (test hook: a function returning an AudioContext-like
// object; by default the browser's own, when it has one).
export function createSoundPlayer(options) {
  let settings = options;
  if (!settings) {
    settings = {};
  }
  let baseUrl = String(settings.baseUrl);
  if (settings.baseUrl === undefined || settings.baseUrl === null) {
    baseUrl = "";
  }
  if (baseUrl !== "" && !baseUrl.endsWith("/")) {
    baseUrl = baseUrl + "/";
  }
  let soundLevels = SOUND_LEVELS;
  if (settings.levels !== undefined && settings.levels !== null && typeof settings.levels === "object") {
    soundLevels = settings.levels;
  }
  let isEnabled = settings.enabled === true;
  let volume = 1;
  if (settings.volume !== undefined) {
    volume = clampUnit(settings.volume);
  }
  let createAudio = settings.createAudio;
  if (typeof createAudio !== "function") {
    createAudio = function createDefaultAudio(url) {
      if (typeof Audio === "undefined") {
        return null;
      }
      return new Audio(url);
    };
  }
  let createAudioContext = settings.createAudioContext;
  if (typeof createAudioContext !== "function") {
    createAudioContext = function createDefaultAudioContext() {
      if (typeof AudioContext === "undefined") {
        return null;
      }
      return new AudioContext();
    };
  }
  const elements = new Map();
  const gains = new Map();
  let audioContext = null;
  let hasTriedContext = false;
  let isDisposed = false;

  // Returns the shared audio context, made on first need; null when the
  // browser has none (the element's own volume is then used).
  function getContext() {
    if (hasTriedContext) {
      return audioContext;
    }
    hasTriedContext = true;
    try {
      audioContext = createAudioContext();
    } catch (error) {
      audioContext = null;
    }
    return audioContext;
  }

  // Routes an element through a gain node. Returns the node, or null when
  // that is not possible (the element's own volume is then used).
  function routeThroughGain(element) {
    const context = getContext();
    if (context === null || typeof context.createMediaElementSource !== "function") {
      return null;
    }
    try {
      const source = context.createMediaElementSource(element);
      const gain = context.createGain();
      source.connect(gain);
      gain.connect(context.destination);
      return gain;
    } catch (error) {
      return null;
    }
  }

  // Returns the audio element for a sound name, creating it on first use.
  // Returns null for an unknown name or when audio is unavailable.
  function getElement(name) {
    if (!Object.prototype.hasOwnProperty.call(soundLevels, name)) {
      return null;
    }
    if (elements.has(name)) {
      return elements.get(name);
    }
    let element = null;
    try {
      element = createAudio(baseUrl + name + ".mp3");
    } catch (error) {
      element = null;
    }
    if (element !== null) {
      element.preload = "auto";
    }
    elements.set(name, element);
    if (element !== null) {
      const gain = routeThroughGain(element);
      if (gain !== null) {
        gains.set(name, gain);
      }
    }
    return element;
  }

  // Plays a sound from its start. Silent when sound is off, the tab is
  // hidden, the name is unknown or the browser refuses to play.
  function play(name) {
    if (isDisposed || !isEnabled) {
      return;
    }
    if (typeof document !== "undefined" && document.hidden === true) {
      return;
    }
    const element = getElement(name);
    if (element === null) {
      return;
    }
    try {
      const level = clampUnit(soundLevels[name]) * volume;
      if (gains.has(name)) {
        element.volume = 1;
        gains.get(name).gain.value = level;
        if (audioContext !== null && audioContext.state === "suspended" && typeof audioContext.resume === "function") {
          audioContext.resume();
        }
      } else {
        element.volume = level;
      }
      element.currentTime = 0;
      const result = element.play();
      if (result !== undefined && result !== null && typeof result.catch === "function") {
        result.catch(function ignorePlayError() {});
      }
    } catch (error) {
      // A browser that refuses to play stays silent.
    }
  }

  // Turns sound on or off. Turning it off stops anything still playing.
  function setEnabled(flag) {
    isEnabled = flag === true;
    if (!isEnabled) {
      for (const element of elements.values()) {
        if (element !== null) {
          element.pause();
        }
      }
    }
  }

  // Sets the master volume, 0 to 1.
  function setVolume(zeroToOne) {
    volume = clampUnit(zeroToOne);
  }

  // Starts loading every file so the first play has no delay. Only does
  // anything while sound is on, so players who never turn it on download nothing.
  function preload() {
    if (isDisposed || !isEnabled) {
      return;
    }
    for (const name of Object.keys(soundLevels)) {
      const element = getElement(name);
      if (element !== null && typeof element.load === "function") {
        element.load();
      }
    }
  }

  // Stops everything and releases the audio elements.
  function dispose() {
    for (const element of elements.values()) {
      if (element !== null) {
        element.pause();
      }
    }
    elements.clear();
    gains.clear();
    if (audioContext !== null && typeof audioContext.close === "function") {
      audioContext.close();
    }
    audioContext = null;
    isDisposed = true;
  }

  return { play: play, setEnabled: setEnabled, setVolume: setVolume, preload: preload, dispose: dispose };
}
