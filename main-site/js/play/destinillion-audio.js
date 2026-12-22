// Destinillion's layered sound: Destiny's orbit music, one whole track at a
// time under the run (js/play/orbit-music.js), and the hum of a jumpship that
// fades in for each flight and out as the ship arrives. The short effects
// (tick, correct, arrive and so on) are js/sound.js's.
//
// The hum is a loop, decoded whole with Web Audio, so it has no gap at the
// join and fades smoothly on iPhone too (where an <audio> element's volume
// does nothing). Its file has a little of its own end before the loop and of
// its own start after it, so the join holds even if a browser's MP3 decoder
// adds a few milliseconds of silence. Without Web Audio both stay quiet.
//
// Nothing is fetched until the player turns sound on. Music has its own
// switch and volume (game_music and music_volume in js/settings.js), and
// plays only while game sounds are on.
//
// The music doesn't stop when the player looks at another browser tab or
// another page of the site, not even when that closes the game: a run left
// halfway leaves its music playing (leave() below) until another game starts
// (js/play/game-start.js) or it is switched off. Everything else goes quiet.

import { createOrbitMusic } from "./orbit-music.js";

// The folder the loops live in.
const FOLDER = "/sounds/destinillion/";

// Each loop: its file, the group whose volume it follows, how loud it is (0
// to 1) before that volume, and the part that repeats, in seconds.
export const LAYERS = {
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

// How long the music of a run that was left takes to make way for another game.
const MAKE_WAY_SECONDS = 0.5;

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

// Tells an iPhone what kind of sound this is, where it can be told:
// "playback" is music that may go on while Safari is in the background, "auto"
// is the browser's own choice.
function setAudioSession(type) {
  if (typeof navigator !== "undefined" && navigator.audioSession !== undefined) {
    navigator.audioSession.type = type;
  }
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
// (js/settings.js). testParts (tests only) can give createContext, loadBytes
// and createMusic. Returns:
//   unlock()            call inside a press, so the browser lets sound play
//   update(settings)    the settings changed
//   startFlight(), endFlight()   the hum
//   setHidden(flag)     the game went out of sight or came back: only the
//                       music goes on meanwhile
//   makeWay()           another game starts: the music stops until the next
//                       unlock(), or for good after leave()
//   leave()             the player left a run halfway: lets go of everything
//                       but the music. update() still works after it
//   dispose()           fades everything out, then lets go
export function createJourneyAudio(settings, testParts) {
  let createContext = createBrowserContext;
  let loadBytes = fetchBytes;
  let createMusic = createOrbitMusic;
  if (testParts !== undefined && testParts !== null) {
    createContext = testParts.createContext;
    loadBytes = testParts.loadBytes;
    createMusic = testParts.createMusic;
  }
  let current = settings;
  let context = null;
  let master = null;
  let music = null;
  const groups = {};
  const started = new Set();
  let isFlying = false;
  let isHidden = false;
  // The run was left, and only its music is still here.
  let isLeft = false;
  // Another game is playing, so the music rests.
  let hasMadeWay = false;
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
    if (isFlying && !isHidden && !isLeft) {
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
      source.start(0, layer.loop[0]);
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

  // The first track fades in; the ones after it start as they were made.
  function fadeMusicIn() {
    groups.music.gain.cancelScheduledValues(context.currentTime);
    groups.music.gain.setValueAtTime(0, context.currentTime);
    fadeTo(context, groups.music, groupLevel("music"), MUSIC_FADE_IN_SECONDS);
  }

  // Lets the music play while it is wanted, on this page or not, and stops it
  // where it is otherwise. Switched off, it fades before it stops.
  function settleMusic() {
    if (music === null || isDisposed) {
      return;
    }
    if (hasMadeWay) {
      music.setPlaying(false);
    } else if (isWanted("music")) {
      music.setPlaying(true);
    } else {
      setTimeout(() => {
        if (!isDisposed && !isWanted("music")) {
          music.setPlaying(false);
        }
      }, MUSIC_CHANGE_SECONDS * 1000);
    }
  }

  // Runs the audio clock while there is something to hear, and rests it
  // otherwise, so a quiet page doesn't keep a phone's audio busy.
  function settleClock() {
    if (context === null || isDisposed) {
      return;
    }
    const isMusicOn = isWanted("music") && !hasMadeWay;
    const isGameShowing = !isHidden && !isLeft;
    if (current.game_sound !== true || (!isMusicOn && !isGameShowing)) {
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
    // A press in this game takes the music back from another one.
    if (!isLeft) {
      hasMadeWay = false;
    }
    if (isWanted("music")) {
      setAudioSession("playback");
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
      music = createMusic(context, groups.music, fadeMusicIn);
    }
    settleClock();
    settleMusic();
    if (!isLeft) {
      startWanted();
    }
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
    settleMusic();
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
      fadeTo(context, groups.hum, groupLevel("hum"), HIDE_FADE_SECONDS);
      settleClock();
      settleMusic();
    },
    makeWay() {
      if (isLeft) {
        letGo(MAKE_WAY_SECONDS);
        return;
      }
      hasMadeWay = true;
      settleClock();
      settleMusic();
    },
    leave() {
      if (isLeft || isDisposed) {
        return;
      }
      isLeft = true;
      if (context === null) {
        isDisposed = true;
        return;
      }
      fadeTo(context, groups.hum, 0, HIDE_FADE_SECONDS);
      settleClock();
    },
    dispose() {
      letGo(GOODBYE_SECONDS);
    },
  };

  // Fades everything out over some seconds, then lets go of the audio.
  function letGo(seconds) {
    if (isDisposed) {
      return;
    }
    isDisposed = true;
    if (context === null) {
      return;
    }
    setAudioSession("auto");
    music.finish();
    // A suspended clock would hold the fade until a later resume.
    fadeTo(context, master, 0, seconds);
    const leaving = context;
    setTimeout(() => {
      music.dispose();
      leaving.close().catch(() => {});
    }, seconds * 1000 + 100);
  }
}
