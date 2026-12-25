// Everything a player hears while exploring, except their own music choices: the
// place's own music (the uploaded soundtrack, by the same rules as Fishing),
// and at a pond the water, the rain and the thunder. The rooms have music only.
//
// A pond's weather is the one everybody there has (weather.js on the shared
// clock), so it is made here too and handed to the 3D view.

import { createFishingMusic } from "../fishing/fishing-music.js";
import { createFishingSounds, soundFiles } from "../fishing/fishing-sounds.js";
import { sharedClock } from "../fishing/shared-clock.js";
import { connectWeather, createWeather, readWeatherDebug } from "../fishing/weather.js";
import { placeSlug } from "../games/soundtrack-places.js";
import { warmDestinillionAssets } from "../offline-warm.js";

// The orb's own little splash, at most this often.
const SPLASH_MILLISECONDS = 2000;
// A small splash close by, on the scale of fishing-sounds.js (metres).
const SPLASH_DISTANCE = 4;
// The splashes of the scene that belong to a fishing rod: nobody has one here.
const SCENE_EVENTS = ["wave-breaks"];

// Makes the sounds. settings is the site's settings (js/settings.js). parts:
//   root               the page's element; a press in it lets sound start
//   getWorld()         the world in use now, or null
//   onWeatherNews(text)   the weather changed, for screen readers
// Returns { enter(map), stepIn(), leave(), splash(), setHidden(isHidden),
// getWeather(), update(settings), dispose() }.
export function createExploreSounds(settings, { root, getWorld, onWeatherNews }) {
  const sounds = createFishingSounds({ enabled: settings.game_sound === true, volume: settings.game_volume });
  const music = createFishingMusic(settings);
  let map = null;
  let hasSteppedIn = false;
  let isHidden = document.hidden;
  let weather = null;
  let disconnectWeather = null;
  let stopHearingWater = null;
  let lastSplashAt = -Infinity;
  let isDisposed = false;
  // Nothing in here makes a splash by itself: the scene and the orb do.
  sounds.setWaterEventsFromScene(true);
  // Browsers only let sound start inside a press.
  const unlockEvents = ["pointerup", "keydown"];
  for (const eventName of unlockEvents) {
    root.addEventListener(eventName, unlock);
  }

  function unlock() {
    music.unlock();
    if (isAtPond()) {
      sounds.unlock();
    }
  }

  // Whether the player is out at a pond, in a tab they look at.
  function isAtPond() {
    return map !== null && map.kind === "pond" && hasSteppedIn && !isHidden;
  }

  function startWeather() {
    weather = createWeather({ pondId: map.sceneId, clock: { now: sharedClock.now }, debug: readWeatherDebug() });
    disconnectWeather = connectWeather(weather, {
      sounds,
      pondView: { announceWeather: onWeatherNews },
      getScene: getWorld,
    });
    weather.start();
    if (isHidden) {
      weather.pause();
    }
  }

  function stopWeather() {
    if (weather === null) {
      return;
    }
    disconnectWeather();
    weather.stop();
    weather = null;
    disconnectWeather = null;
  }

  // The waves on the shore are heard where they are, from where the orb looks.
  function playSceneEvent(event) {
    const world = getWorld();
    if (!isAtPond() || world === null || !SCENE_EVENTS.includes(event.name)) {
      return;
    }
    const eye = world.flight.eye;
    const across = event.x - eye.x;
    const along = event.z - eye.z;
    const distance = Math.hypot(across, event.y - eye.y, along);
    let pan = 0;
    if (distance > 0.1) {
      pan = (across * Math.cos(eye.yaw) - along * Math.sin(eye.yaw)) / distance;
    }
    sounds.handleWaterEvent(event.name, { pan, distance, strength: event.strength, wallPower: event.wallPower, reducedMotion: event.isReduced });
  }

  // The 3D view has loaded this file by now, so it costs nothing.
  async function hearWater() {
    try {
      const waterModule = await import("../fishing/scene-water.js");
      if (!isDisposed && stopHearingWater === null) {
        stopHearingWater = waterModule.onWaterEvent(playSceneEvent);
      }
    } catch (error) {
      console.warn("[explore] the water can't be heard", error);
    }
  }

  // The scene's quality decides how many drops are heard.
  function matchQuality() {
    const world = getWorld();
    let quality = "high";
    if (world !== null && ["medium", "low"].includes(world.getStats().quality)) {
      quality = "low";
    }
    sounds.setQuality(quality);
  }

  return {
    // The player is on the way to a map: its music starts while it loads.
    enter(newMap) {
      map = newMap;
      hasSteppedIn = false;
      music.playPlace(placeSlug(map.musicPlace));
      if (map.kind === "pond") {
        sharedClock.check();
        startWeather();
      }
    },
    // They are there.
    stepIn() {
      hasSteppedIn = true;
      if (map.kind !== "pond") {
        return;
      }
      matchQuality();
      warmDestinillionAssets(soundFiles());
      const world = getWorld();
      if (world !== null && world.isWebGl()) {
        hearWater();
      }
      if (!isHidden) {
        sounds.preload();
        sounds.startAmbience(map.sceneId);
      }
    },
    leave() {
      stopWeather();
      sounds.stopAmbience();
      music.rest();
      map = null;
      hasSteppedIn = false;
    },
    // The orb goes into the water, or comes out of it.
    splash() {
      const now = performance.now();
      if (!isAtPond() || now - lastSplashAt < SPLASH_MILLISECONDS) {
        return;
      }
      lastSplashAt = now;
      sounds.handleWaterEvent("lure-lands", { pan: 0, distance: SPLASH_DISTANCE });
    },
    // The tab was hidden or shown. The music plays on, the water rests.
    setHidden(newIsHidden) {
      isHidden = newIsHidden;
      if (weather !== null) {
        if (isHidden) {
          weather.pause();
        } else {
          sharedClock.check();
          weather.resume();
        }
      }
      if (isHidden) {
        sounds.stopAmbience();
      } else if (isAtPond()) {
        sounds.startAmbience(map.sceneId);
      }
    },
    getWeather() {
      return weather;
    },
    update(newSettings) {
      sounds.setEnabled(newSettings.game_sound === true);
      sounds.setVolume(newSettings.game_volume);
      music.update(newSettings);
      if (map !== null && map.kind === "pond") {
        matchQuality();
      }
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      stopWeather();
      if (stopHearingWater !== null) {
        stopHearingWater();
      }
      for (const eventName of unlockEvents) {
        root.removeEventListener(eventName, unlock);
      }
      sounds.dispose();
      music.dispose();
    },
  };
}
