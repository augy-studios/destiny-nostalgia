// Everything a player hears while exploring, except their own music choices: the
// place's own music (the uploaded soundtrack, by the same rules as Fishing),
// and at a pond the water, the rain and the thunder. The rooms have music only,
// but where it snows outside (room-weather.js) the wind is heard too, and a ride
// from one hall to another (ride.js), and the doors in Restricted (door-sounds.js).
// A map with a jukebox plays its song near it (jukebox.js).
//
// The water and the rain get softer and duller the further the orb is from them,
// and every waterfall is heard where it lands: hearing.js works that out, and
// fall-sounds.js makes the falls.
//
// A pond's weather is the one everybody there has (weather.js on the shared
// clock), so it is made here too and handed to the 3D view. So is the snow outside
// Restricted.

import { createFishingMusic } from "../fishing/fishing-music.js";
import { createFishingSounds, soundFiles } from "../fishing/fishing-sounds.js";
import { sharedClock } from "../fishing/shared-clock.js";
import { connectWeather, createWeather, readWeatherDebug } from "../fishing/weather.js";
import { placeSlug } from "../games/soundtrack-places.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { createDoorSounds, hasDoorSounds } from "./door-sounds.js";
import { createFallSounds } from "./fall-sounds.js";
import { createWaterMap, hearFalls, hearPond } from "./hearing.js";
import { createJukebox } from "./jukebox.js";
import { createRoomWeather, hasRoomWeather, hearWind } from "./room-weather.js";
import { createRideSounds } from "./ride-sounds.js";
import { fallsOf } from "./water-places.js";
import { createWindSounds } from "./wind-sounds.js";

// The orb's own little splash, at most this often.
const SPLASH_MILLISECONDS = 2000;
// A small splash close by, on the scale of fishing-sounds.js (metres).
const SPLASH_DISTANCE = 4;
// The splashes of the scene that belong to a fishing rod: nobody has one here.
const SCENE_EVENTS = ["wave-breaks"];
// Looking for the water of a map: this long before the first step (milliseconds),
// and then this long every time.
const FIRST_LOOK_MILLISECONDS = 12;
const LOOK_MILLISECONDS = 1.5;

// Makes the sounds. settings is the site's settings (js/settings.js). parts:
//   root               the page's element; a press in it lets sound start
//   getWorld()         the world in use now, or null
//   onWeatherNews(text)   the weather changed, for screen readers
// Returns { enter(map), stepIn(), leave(), splash(), setHidden(isHidden),
// listen(), getWeather(), update(settings), dispose() }.
export function createExploreSounds(settings, { root, getWorld, onWeatherNews }) {
  const sounds = createFishingSounds({ enabled: settings.game_sound === true, volume: settings.game_volume, hasListener: true });
  const falls = createFallSounds(sounds.getMixer);
  const wind = createWindSounds(sounds.getMixer);
  const ride = createRideSounds(sounds.getMixer);
  const doors = createDoorSounds(sounds.getMixer);
  const music = createFishingMusic(settings);
  const jukebox = createJukebox(settings, music.makeRoom);
  let map = null;
  let hasSteppedIn = false;
  let isHidden = document.hidden;
  let weather = null;
  let disconnectWeather = null;
  let stopHearingWater = null;
  let lastSplashAt = -Infinity;
  let isDisposed = false;
  // Where the map has water, and how far off the nearest is.
  let waterMap = null;
  let waterDistance = 0;
  // Nothing in here makes a splash by itself: the scene and the orb do.
  sounds.setWaterEventsFromScene(true);
  // Browsers only let sound start inside a press.
  const unlockEvents = ["pointerup", "keydown"];
  for (const eventName of unlockEvents) {
    root.addEventListener(eventName, unlock);
  }

  function unlock() {
    music.unlock();
    jukebox.unlock();
    if (isAtPond() || isInWind() || isWithRide() || isByDoors()) {
      sounds.unlock();
    }
  }

  // Whether the player is out at a pond, in a tab they look at.
  function isAtPond() {
    return map !== null && map.kind === "pond" && hasSteppedIn && !isHidden;
  }

  // The same for a room with weather outside.
  function isInWind() {
    return map !== null && hasRoomWeather(map) && hasSteppedIn && !isHidden;
  }

  // The same for a room with a ride.
  function isWithRide() {
    return map !== null && map.hasRide === true && hasSteppedIn && !isHidden;
  }

  // The same for a room with doors that are heard.
  function isByDoors() {
    return map !== null && hasDoorSounds(map) && hasSteppedIn && !isHidden;
  }

  // Plays the doors that open and shut for the orb. The still view has none.
  function hearDoors() {
    const world = getWorld();
    if (world !== null && world.engine !== undefined && world.isWebGl()) {
      doors.listen(map, world.flight.eye);
    }
  }

  // Plays the ride, when there is one. The still view has none.
  function hearRide() {
    const world = getWorld();
    if (world === null || world.engine === undefined || typeof world.engine.hearRide !== "function") {
      return;
    }
    ride.prepare();
    ride.listen(world.engine.hearRide());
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

  // The weather outside a room is seen and told of like a pond's. Its wind is
  // played by hearOutside(), because Fishing's sounds only know rain.
  function startRoomWeather() {
    weather = createRoomWeather(map, { clock: { now: sharedClock.now }, debug: readWeatherDebug(), onNews: onWeatherNews });
    disconnectWeather = connectWeather(weather, { getScene: getWorld });
    weather.start();
    if (isHidden) {
      weather.pause();
    }
  }

  // Plays the wind as it is heard from where the orb is: whole outside, dull and
  // low through the walls. The still view has no wind.
  function hearOutside() {
    const world = getWorld();
    if (world === null || world.engine === undefined || typeof world.engine.openAirAt !== "function") {
      return;
    }
    const heard = hearWind(weather.currentState(), world.engine.openAirAt(world.flight.eye));
    wind.prepare(heard);
    wind.play(heard);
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
    // The way to the water softens all of the pond's sounds already (listen).
    const distanceOverWater = Math.max(0, distance - waterDistance);
    let pan = 0;
    if (distance > 0.1) {
      pan = (across * Math.cos(eye.yaw) - along * Math.sin(eye.yaw)) / distance;
    }
    sounds.handleWaterEvent(event.name, { pan, distance: distanceOverWater, strength: event.strength, wallPower: event.wallPower, reducedMotion: event.isReduced });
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

  // Gets ready to follow the orb on a new map.
  function startListening() {
    const world = getWorld();
    waterMap = null;
    waterDistance = 0;
    if (world !== null && world.engine !== undefined && typeof world.engine.groundAt === "function") {
      waterMap = createWaterMap(map, world.engine.groundAt);
      waterMap.look(FIRST_LOOK_MILLISECONDS);
    }
    listen();
  }

  // Plays the jukebox as it is heard from where the orb is now.
  function hearJukebox() {
    const world = getWorld();
    if (hasSteppedIn && world !== null && world.flight !== undefined) {
      jukebox.listen(world.flight.eye);
    }
  }

  // Makes everything sound as it does from where the orb is now.
  function listen() {
    hearJukebox();
    if (isWithRide()) {
      hearRide();
    }
    if (isByDoors()) {
      hearDoors();
    }
    if (isInWind() && weather !== null) {
      hearOutside();
      return;
    }
    const world = getWorld();
    if (!isAtPond() || world === null) {
      return;
    }
    const { eye, gap } = world.flight;
    if (waterMap !== null) {
      if (!waterMap.isDone) {
        waterMap.look(LOOK_MILLISECONDS);
      }
      waterDistance = waterMap.distanceTo(eye);
    }
    sounds.setHearing(hearPond(map, eye, waterDistance, gap));
    if (fallsOf(map.id).length > 0) {
      const heard = hearFalls(map, eye);
      falls.prepare(heard);
      falls.play(heard);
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
      jukebox.enter(map);
      if (map.kind === "pond") {
        sharedClock.check();
        startWeather();
      } else if (hasRoomWeather(map)) {
        sharedClock.check();
        startRoomWeather();
      }
    },
    // They are there.
    stepIn() {
      hasSteppedIn = true;
      if (isInWind() || isWithRide() || isByDoors()) {
        // No place of Fishing has this name, so it plays no water: it only wakes
        // the sound that the wind, the ride or the doors go through.
        sounds.startAmbience(map.sceneId);
        listen();
      }
      if (map.kind !== "pond") {
        return;
      }
      matchQuality();
      warmDestinillionAssets(soundFiles());
      const world = getWorld();
      if (world !== null && world.isWebGl()) {
        hearWater();
      }
      startListening();
      if (!isHidden) {
        sounds.preload();
        sounds.startAmbience(map.sceneId);
      }
    },
    leave() {
      stopWeather();
      falls.stop();
      wind.stop();
      ride.stop();
      doors.forget();
      sounds.stopAmbience();
      jukebox.leave();
      music.rest();
      waterMap = null;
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
        falls.stop();
        wind.stop();
        ride.stop();
        doors.stop();
        sounds.stopAmbience();
      } else if (isAtPond() || isInWind() || isWithRide() || isByDoors()) {
        sounds.startAmbience(map.sceneId);
      }
    },
    // The orb may have moved: meant to be called some ten times a second.
    listen,
    getWeather() {
      return weather;
    },
    update(newSettings) {
      sounds.setEnabled(newSettings.game_sound === true);
      sounds.setVolume(newSettings.game_volume);
      music.update(newSettings);
      jukebox.update(newSettings);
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
      falls.stop();
      wind.stop();
      ride.stop();
      doors.forget();
      sounds.dispose();
      jukebox.dispose();
      music.dispose();
    },
  };
}
