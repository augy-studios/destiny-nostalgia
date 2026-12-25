// The music at a pond: what Destiny plays in that place, whole tracks one at a
// time (js/play/orbit-music.js), under the sounds of the water. It is the site
// owner's uploaded soundtrack, so a place whose tracks aren't uploaded yet is
// simply without music. A pond in a raid or a social space plays that
// place's own music, or while none of that is uploaded, its destination's
// (api/_lib/orbit-music.js).
//
// It follows the same switches as Destinillion's music (game_music and
// music_volume in js/settings.js), and plays only while game sounds are on.
// Looking at another browser tab doesn't stop it, leaving the pond does; coming
// back to the same place carries on where it stopped. Should the browser or the
// device stop it by itself (a call, another app), it starts again when it can.

import { placeSlug } from "../games/soundtrack-places.js";
import { createOrbitMusic } from "../play/orbit-music.js";
import { createPlainContext, mixesPageAudio } from "../play/plain-audio.js";
import { pondById } from "./fish-data.js";

// How long each fade takes, in seconds.
const FADE_IN_SECONDS = 2.5;
const FADE_OUT_SECONDS = 1.2;
const CHANGE_SECONDS = 0.4;

// The quiet between two tracks: somewhere between these, a new one each time.
export const GAP_MILLISECONDS = [5000, 7000];

// The slug of the place whose music plays at a pond.
function musicPlaceOf(pond) {
  if (pond.musicPlace !== undefined) {
    return placeSlug(pond.musicPlace);
  }
  return placeSlug(pond.shortName);
}

// Makes a new audio context for music, or returns null when the browser has none.
// In Firefox music keeps out of Web Audio, where a pond's sounds could silence it.
export function createMusicContext() {
  if (mixesPageAudio()) {
    return createPlainContext();
  }
  try {
    if (typeof AudioContext !== "undefined") {
      return new AudioContext();
    }
  } catch (error) {
    // No music then.
  }
  return null;
}

// Moves a gain to a level over some seconds, from wherever it is now.
function fadeTo(context, gain, level, seconds) {
  const now = context.currentTime;
  const from = gain.gain.value;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(from, now);
  gain.gain.linearRampToValueAtTime(level, now + seconds);
}

// Makes the pond music. settings is the site's settings (js/settings.js).
// testParts (tests only) can give createContext and createMusic. Returns:
//   playAt(pondId)     the player is at this pond now
//   playPlace(slug)    the same for any place, by its slug (Explore's maps)
//   rest()             the player left the pond: fades out and waits
//   unlock()           call inside a press, so the browser lets it play
//   makeRoom(share)    something else plays, this loud (0 to 1): the louder it
//                      is, the softer the music
//   update(settings)   the settings changed
//   dispose()          fades out and lets go of everything
export function createFishingMusic(settings, testParts) {
  let createContext = createMusicContext;
  let createMusic = createOrbitMusic;
  if (testParts !== undefined && testParts !== null) {
    createContext = testParts.createContext;
    createMusic = testParts.createMusic;
  }
  let current = settings;
  let context = null;
  // The place the player is at (its slug), or null away from the ponds.
  let place = null;
  // The music of one place: { place, music, level }. It stays while the player
  // is away from the ponds, so it can carry on.
  let playing = null;
  let isDisposed = false;
  // How loud whatever the music makes room for is, 0 to 1.
  let otherLoudness = 0;

  // Whether there should be music now.
  function isWanted() {
    return !isDisposed && place !== null && current.game_sound === true && current.game_music === true;
  }

  // How loud the music should be now.
  function wantedLevel() {
    return current.music_volume * (1 - otherLoudness);
  }

  // Fades one place's music out, then lets go of it.
  function letGo(old) {
    old.music.finish();
    fadeTo(context, old.level, 0, FADE_OUT_SECONDS);
    setTimeout(() => {
      old.music.dispose();
      old.level.disconnect();
    }, FADE_OUT_SECONDS * 1000 + 100);
  }

  // Makes the music of the place the player is at.
  function startPlace() {
    const level = context.createGain();
    level.gain.value = 0;
    level.connect(context.destination);
    const made = { place, music: null, level };
    made.music = createMusic(context, level, () => {
      if (playing === made && isWanted()) {
        fadeTo(context, level, wantedLevel(), FADE_IN_SECONDS);
      }
    }, undefined, { place, gapMilliseconds: GAP_MILLISECONDS });
    playing = made;
  }

  // Asks the audio to run, when it doesn't.
  function resumeContext() {
    if (context.state !== "running" && context.state !== "closed") {
      context.resume().catch(() => {});
    }
  }

  // The player looks at the page again, or the audio changed its state by itself:
  // what should be playing plays again.
  function wake() {
    if (context === null || !isWanted() || document.hidden) {
      return;
    }
    resumeContext();
    if (playing !== null && playing.place === place) {
      playing.music.setPlaying(true);
    }
  }

  // Listens for everything that may have stopped the music, or lets it go on.
  function followPage() {
    if (typeof context.addEventListener === "function") {
      context.addEventListener("statechange", wake);
    }
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
  }

  function stopFollowingPage() {
    if (typeof context.removeEventListener === "function") {
      context.removeEventListener("statechange", wake);
    }
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("focus", wake);
    window.removeEventListener("pageshow", wake);
  }

  // Brings the music in line with where the player is and what they want.
  function settle(seconds) {
    if (context === null || isDisposed) {
      return;
    }
    if (isWanted()) {
      resumeContext();
      if (playing !== null && playing.place !== place) {
        letGo(playing);
        playing = null;
      }
      if (playing === null) {
        startPlace();
      }
      playing.music.setPlaying(true);
      fadeTo(context, playing.level, wantedLevel(), seconds);
      return;
    }
    if (playing === null) {
      return;
    }
    const resting = playing;
    fadeTo(context, resting.level, 0, seconds);
    setTimeout(() => {
      if (isDisposed || playing !== resting || isWanted()) {
        return;
      }
      resting.music.setPlaying(false);
      context.suspend().catch(() => {});
    }, seconds * 1000 + 50);
  }

  // Called inside a press: makes the audio on first need, and asks again for
  // what the browser didn't allow before.
  function unlock() {
    if (!isWanted()) {
      return;
    }
    if (context === null) {
      context = createContext();
      if (context === null) {
        return;
      }
      followPage();
      settle(CHANGE_SECONDS);
      return;
    }
    resumeContext();
    if (playing !== null && playing.place === place) {
      playing.music.setPlaying(true);
    }
  }

  // A browser that was already pressed on this page lets sound start at once.
  function unlockIfPressed() {
    if (typeof navigator !== "undefined" && navigator.userActivation !== undefined && navigator.userActivation.hasBeenActive) {
      unlock();
    }
  }

  return {
    playAt(pondId) {
      const pond = pondById(pondId);
      if (pond === null || isDisposed) {
        return;
      }
      place = musicPlaceOf(pond);
      settle(FADE_IN_SECONDS);
      unlockIfPressed();
    },
    playPlace(slug) {
      if (isDisposed) {
        return;
      }
      place = slug;
      settle(FADE_IN_SECONDS);
      unlockIfPressed();
    },
    rest() {
      place = null;
      settle(FADE_OUT_SECONDS);
    },
    unlock,
    makeRoom(share) {
      const wasLoudness = otherLoudness;
      otherLoudness = Math.min(1, Math.max(0, share));
      if (otherLoudness === wasLoudness || context === null || playing === null || !isWanted()) {
        return;
      }
      let seconds = CHANGE_SECONDS;
      if (otherLoudness === 0) {
        seconds = FADE_IN_SECONDS;
      }
      fadeTo(context, playing.level, wantedLevel(), seconds);
    },
    update(newSettings) {
      current = newSettings;
      settle(CHANGE_SECONDS);
      unlockIfPressed();
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      if (context === null) {
        return;
      }
      stopFollowingPage();
      if (playing !== null) {
        letGo(playing);
        playing = null;
      }
      const leaving = context;
      setTimeout(() => {
        leaving.close().catch(() => {});
      }, FADE_OUT_SECONDS * 1000 + 200);
    },
  };
}
