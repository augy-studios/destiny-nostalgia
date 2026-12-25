// The jukebox of a map (`jukebox` in places.js): it plays a short bit of one
// song when an orb comes near, louder the closer it is. It plays once for every
// visit: whoever wants it again goes away and comes back.
//
// The song counts as music, so it follows the music switch and the music volume.
// While it plays, the place's own music makes room (onLoudness).

import { createMusicContext } from "../fishing/fishing-music.js";

// The song starts within this many metres of the jukebox, and is as loud as it
// gets within this many.
export const NEAR_METRES = 9;
const LOUDEST_METRES = 2.5;
// It can't be heard any more from here on, and the next visit counts as a new one.
export const GONE_METRES = 20;

// How long its loudness takes to follow the orb, in seconds.
const FOLLOW_SECONDS = 0.25;

// How loud the jukebox is from this far off, 0 to 1.
export function loudnessAt(distance) {
  const share = (GONE_METRES - distance) / (GONE_METRES - LOUDEST_METRES);
  const kept = Math.min(1, Math.max(0, share));
  return kept * kept;
}

// How many metres the orb is from the jukebox.
export function distanceTo(jukebox, eye) {
  const [x, y, z] = jukebox.at;
  return Math.hypot(eye.x - x, eye.y - y, eye.z - z);
}

// Makes the player. settings is the site's settings (js/settings.js).
// onLoudness(share) is told how loud the song is (0 to 1), 0 when it is over.
// testParts (tests only) can give createContext and createElement. Returns:
//   enter(map)         the player is on this map now, with or without a jukebox
//   leave()            they left it
//   unlock()           call inside a press, so the browser lets it play
//   listen(eye)        the orb may have moved
//   update(settings)   the settings changed
//   dispose()          lets go of everything
export function createJukebox(settings, onLoudness, testParts) {
  let createContext = createMusicContext;
  let createElement = () => {
    return new Audio();
  };
  if (testParts !== undefined) {
    createContext = testParts.createContext;
    createElement = testParts.createElement;
  }
  let current = settings;
  let jukebox = null;
  let context = null;
  let element = null;
  let level = null;
  let toldLoudness = 0;
  // Whether the element has been asked to play inside a press.
  let hasAsked = false;
  // "waiting" for a visit, "playing", or "done" until the orb has gone away.
  let stage = "waiting";

  function isWanted() {
    return jukebox !== null && current.game_sound === true && current.game_music === true;
  }

  function tell(share) {
    if (share !== toldLoudness) {
      toldLoudness = share;
      onLoudness(share);
    }
  }

  // The song is over, or nobody wants it any more.
  function stop(nextStage) {
    stage = nextStage;
    if (element !== null) {
      element.pause();
    }
    tell(0);
  }

  // Asks the browser to play what is in the element.
  function play() {
    if (context.state !== "running" && context.state !== "closed") {
      context.resume().catch(() => {});
    }
    const promise = element.play();
    if (promise !== undefined && promise !== null) {
      promise.catch(() => {
        // Not allowed just now: the next press tries again.
      });
    }
  }

  // Makes the audio on first need. Returns false when the browser has none.
  function prepare() {
    if (context !== null) {
      return true;
    }
    context = createContext();
    if (context === null) {
      return false;
    }
    element = createElement();
    element.preload = "auto";
    element.addEventListener("ended", () => {
      stop("done");
    });
    element.addEventListener("error", () => {
      stop("done");
    });
    level = context.createGain();
    level.gain.value = 0;
    context.createMediaElementSource(element).connect(level);
    level.connect(context.destination);
    element.src = jukebox.song;
    return true;
  }

  // Moves the song to this loudness.
  function follow(share) {
    const now = context.currentTime;
    const from = level.gain.value;
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(from, now);
    level.gain.linearRampToValueAtTime(share * current.music_volume, now + FOLLOW_SECONDS);
    // The other music only makes room for something that can be heard.
    if (!element.paused) {
      tell(share);
    }
  }

  return {
    enter(map) {
      stop("waiting");
      jukebox = null;
      if (map.jukebox !== undefined) {
        jukebox = map.jukebox;
        if (element !== null) {
          element.src = jukebox.song;
        }
      }
    },
    leave() {
      stop("waiting");
      jukebox = null;
    },
    unlock() {
      if (!isWanted() || !prepare()) {
        return;
      }
      if (stage === "playing") {
        if (element.paused) {
          play();
        }
        return;
      }
      // Some browsers let an element play later on only if it has been asked to
      // inside a press. The level is 0 until the orb is near.
      if (!hasAsked && stage === "waiting") {
        hasAsked = true;
        play();
        element.pause();
      }
    },
    listen(eye) {
      if (!isWanted()) {
        return;
      }
      const distance = distanceTo(jukebox, eye);
      if (stage === "done" && distance > GONE_METRES) {
        stage = "waiting";
      }
      if (stage === "waiting" && distance < NEAR_METRES && prepare()) {
        stage = "playing";
        element.currentTime = 0;
        play();
      }
      if (stage === "playing") {
        if (distance > GONE_METRES) {
          stop("waiting");
          return;
        }
        follow(loudnessAt(distance));
      }
    },
    update(newSettings) {
      current = newSettings;
      if (!isWanted()) {
        stop("waiting");
      }
    },
    dispose() {
      stop("done");
      jukebox = null;
      if (context !== null) {
        element.removeAttribute("src");
        context.close().catch(() => {});
        context = null;
      }
    },
  };
}
