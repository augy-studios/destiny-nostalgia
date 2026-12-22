// Destinillion's layered sound: two music loops from Destiny's orbit, played
// together quietly under the whole run, and the hum of a jumpship that fades
// in for each flight and out as the ship arrives. The short effects (tick,
// correct, arrive and so on) are js/sound.js's.
//
// The loops are decoded whole with Web Audio, so they have no gap at the
// join and fade smoothly on iPhone too (where an <audio> element's volume
// does nothing). Each file has a little of its own end before the loop and of
// its own start after it, so the join holds even if a browser's MP3 decoder
// adds a few milliseconds of silence. Without Web Audio they stay quiet.
//
// Nothing is fetched until the player turns sound on. Music has its own
// switch and volume (game_music and music_volume in js/settings.js), and
// plays only while game sounds are on.

// The folder the loops live in.
const FOLDER = "/sounds/destinillion/";

// Each loop: its file, the group whose volume it follows, how loud it is (0
// to 1) before that volume, and the part that repeats, in seconds.
export const LAYERS = {
  pad: { file: "music-pad.mp3", group: "music", level: 0.6, loop: [0.25, 86.234] },
  orbit: { file: "music-view-from-orbit.mp3", group: "music", level: 0.7, loop: [0.25, 49] },
  hum: { file: "flight-hum.mp3", group: "hum", level: 0.9, loop: [0.25, 30.25] },
};

// How long each fade takes, in seconds.
const MUSIC_FADE_IN_SECONDS = 2.5;
const MUSIC_CHANGE_SECONDS = 0.4;
const HUM_FADE_IN_SECONDS = 0.35;
const HUM_FADE_OUT_SECONDS = 0.6;
const HIDE_FADE_SECONDS = 0.15;
// When the run is over (or left) everything fades over this long.
const GOODBYE_SECONDS = 1.6;

// Every loop's site path, for the service worker to keep for offline play. A
// changed loop needs a new file name (see JOURNEY_FILES in sw.js).
export function layerFiles() {
  return Object.keys(LAYERS).map((name) => {
    return FOLDER + LAYERS[name].file;
  });
}

// Makes a new audio context, or returns null when the browser has none.
function createBrowserContext() {
  try {
    if (typeof AudioContext !== "undefined") {
      return new AudioContext();
    }
  } catch (error) {
    // No sound then.
  }
  return null;
}

// Fetches a file as bytes. Throws when it is not there.
async function fetchBytes(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`${path}: ${response.status}`);
  }
  return response.arrayBuffer();
}

// Moves a gain to a level over some seconds, from wherever it is now.
function fadeTo(context, gain, level, seconds) {
  const now = context.currentTime;
  const from = gain.gain.value;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(from, now);
  gain.gain.linearRampToValueAtTime(level, now + seconds);
}

// Makes the layered sound for one run. settings is the site's settings
// (js/settings.js). testParts (tests only) can give createContext and
// loadBytes. Returns:
//   unlock()            call inside a press, so the browser lets sound play
//   update(settings)    the settings changed
//   startFlight(), endFlight()   the hum
//   setHidden(flag)     the tab was hidden or shown
//   dispose()           fades everything out, then lets go
export function createJourneyAudio(settings, testParts) {
  let createContext = createBrowserContext;
  let loadBytes = fetchBytes;
  if (testParts !== undefined && testParts !== null) {
    createContext = testParts.createContext;
    loadBytes = testParts.loadBytes;
  }
  let current = settings;
  let context = null;
  let master = null;
  const groups = {};
  const started = new Set();
  let isFlying = false;
  let isHidden = false;
  let isDisposed = false;

  // Whether the player wants to hear a group now.
  function isWanted(group) {
    if (current.game_sound !== true) {
      return false;
    }
    return group !== "music" || current.game_music === true;
  }

  // How loud a group should be at this moment (0 to 1).
  function groupLevel(group) {
    if (!isWanted(group)) {
      return 0;
    }
    if (group === "music") {
      return current.music_volume;
    }
    if (isFlying) {
      return current.game_volume;
    }
    return 0;
  }

  // Loads one loop and sets it going under its group's volume. A loop that
  // can't be loaded is left out, and tried again at the next press.
  async function startLayer(name) {
    if (started.has(name)) {
      return;
    }
    started.add(name);
    const layer = LAYERS[name];
    try {
      const bytes = await loadBytes(FOLDER + layer.file);
      if (isDisposed) {
        return;
      }
      const buffer = await context.decodeAudioData(bytes);
      if (isDisposed) {
        return;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = layer.loop[0];
      source.loopEnd = layer.loop[1];
      const level = context.createGain();
      level.gain.value = layer.level;
      source.connect(level);
      level.connect(groups[layer.group]);
      if (layer.group === "music") {
        groups.music.gain.value = 0;
      }
      source.start(0, layer.loop[0]);
      if (layer.group === "music") {
        fadeTo(context, groups.music, groupLevel("music"), MUSIC_FADE_IN_SECONDS);
      }
    } catch (error) {
      started.delete(name);
    }
  }

  // Starts every loop the player wants that isn't going yet.
  function startWanted() {
    for (const name of Object.keys(LAYERS)) {
      if (isWanted(LAYERS[name].group)) {
        startLayer(name);
      }
    }
  }

  // Runs the audio clock while the page shows and sound is on, and rests it
  // otherwise, so a quiet page doesn't keep a phone's audio busy.
  function settleClock() {
    if (context === null || isDisposed) {
      return;
    }
    if (isHidden || current.game_sound !== true) {
      if (context.state === "running") {
        context.suspend().catch(() => {});
      }
    } else if (context.state !== "running" && context.state !== "closed") {
      context.resume().catch(() => {});
    }
  }

  // Called inside a key press or tap: makes the audio on first need.
  function unlock() {
    if (isDisposed || current.game_sound !== true) {
      return;
    }
    if (context === null) {
      context = createContext();
      if (context === null) {
        return;
      }
      master = context.createGain();
      master.connect(context.destination);
      for (const group of ["music", "hum"]) {
        groups[group] = context.createGain();
        groups[group].gain.value = groupLevel(group);
        groups[group].connect(master);
      }
    }
    settleClock();
    startWanted();
  }

  // Follows the switches and sliders.
  function update(newSettings) {
    current = newSettings;
    if (isDisposed) {
      return;
    }
    if (current.game_sound === true) {
      unlock();
    }
    if (context === null) {
      return;
    }
    fadeTo(context, groups.music, groupLevel("music"), MUSIC_CHANGE_SECONDS);
    fadeTo(context, groups.hum, groupLevel("hum"), HUM_FADE_IN_SECONDS);
    settleClock();
  }

  // The ship sets off, or arrives.
  function setFlying(flag, seconds) {
    isFlying = flag;
    if (context !== null && !isDisposed) {
      fadeTo(context, groups.hum, groupLevel("hum"), seconds);
    }
  }

  return {
    unlock,
    update,
    startFlight() {
      setFlying(true, HUM_FADE_IN_SECONDS);
    },
    endFlight() {
      setFlying(false, HUM_FADE_OUT_SECONDS);
    },
    setHidden(flag) {
      isHidden = flag === true;
      if (context === null || isDisposed) {
        return;
      }
      if (!isHidden) {
        fadeTo(context, master, 1, HIDE_FADE_SECONDS);
      } else {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setValueAtTime(0, context.currentTime);
      }
      settleClock();
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      if (context === null) {
        return;
      }
      fadeTo(context, master, 0, GOODBYE_SECONDS);
      const leaving = context;
      setTimeout(() => {
        leaving.close().catch(() => {});
      }, GOODBYE_SECONDS * 1000 + 100);
    },
  };
}
