// Fishing: the weather for the still view (no WebGL), kept light.
//
// A darker tint as the clouds gather, two layers of thin slanted rain
// streaks that fade in and out with the rain, and the lightning flash, as
// bright and for as long as in the 3D view (weather.js flashOf, uwuStack's
// strike), drawn as a blue-white wash over the picture. No bolt. Like
// uwuStack, the flash shows under reduced motion too; the streaks then hold
// still (css/fishing-scene.css).
//
// Nothing here has a timer of its own: the screen's weather tells it what
// to show (setWeather), and only a strike runs requestAnimationFrame, for
// the 650 ms it lights the sky.

import { FLASH_MILLISECONDS } from "./weather.js";

// How strongly the still picture shows each part (0 to 1 on top of the weather).
const TINT_STRENGTH = 1;
const FLASH_STRENGTH = 0.35;

// Adds the weather layers to `wrapper` (the still view's element).
// Returns { setWeather, dispose }.
export function createStillWeather(wrapper) {
  const tint = document.createElement("div");
  tint.className = "fishing-still-weather-tint";
  const rain = document.createElement("div");
  rain.className = "fishing-still-rain";
  const flash = document.createElement("div");
  flash.className = "fishing-still-flash";
  for (const layer of [tint, rain, flash]) {
    layer.setAttribute("aria-hidden", "true");
    wrapper.appendChild(layer);
  }
  let source = null;
  let unsubscribers = [];
  let flashFrame = 0;
  let flashEndsAt = 0;
  let isDisposed = false;

  // Shows the clouds and the rain from one weather snapshot.
  function showSnapshot(snapshot) {
    let cloudiness = 0;
    let wetness = 0;
    let windAngle = 0;
    let windStrength = 0;
    if (snapshot) {
      cloudiness = snapshot.cloudiness;
      wetness = snapshot.wetness;
      if (snapshot.wind) {
        windAngle = snapshot.wind.angle;
        windStrength = snapshot.wind.strength;
      }
    }
    wrapper.style.setProperty("--fishing-cloudiness", (cloudiness * TINT_STRENGTH).toFixed(3));
    wrapper.style.setProperty("--fishing-wetness", wetness.toFixed(3));
    // The wind leans the streaks the way it blows (across the picture), and
    // carries the bobber that way when the line is cast.
    const across = Math.cos(windAngle) * windStrength;
    const lean = across * 26;
    wrapper.style.setProperty("--fishing-wind-across", across.toFixed(3));
    wrapper.style.setProperty("--fishing-rain-lean", lean.toFixed(1) + "deg");
    wrapper.classList.toggle("is-raining", wetness > 0.005);
  }

  // One frame of a strike's flash; stops itself when the strike is over.
  function drawFlash() {
    flashFrame = 0;
    if (isDisposed || source === null) {
      flash.style.opacity = "0";
      return;
    }
    const snapshot = source.currentState();
    let level = 0;
    if (snapshot.strike) {
      level = snapshot.flash * (0.5 + 0.5 * snapshot.strike.near) * FLASH_STRENGTH;
    }
    flash.style.opacity = Math.min(1, level).toFixed(3);
    // Keeps going to the end of the strike, however late its event came.
    if (performance.now() < flashEndsAt || snapshot.strike) {
      flashFrame = requestAnimationFrame(drawFlash);
    } else {
      flash.style.opacity = "0";
    }
  }

  // A strike started: light the picture for as long as it lasts.
  function startFlash() {
    flashEndsAt = performance.now() + FLASH_MILLISECONDS + 50;
    if (flashFrame === 0) {
      flashFrame = requestAnimationFrame(drawFlash);
    }
  }

  // Stops listening to the weather now in use.
  function detach() {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
    unsubscribers = [];
    source = null;
    if (flashFrame !== 0) {
      cancelAnimationFrame(flashFrame);
      flashFrame = 0;
    }
    flash.style.opacity = "0";
  }

  return {
    // Follows a live weather (weather.js createWeather), or none (null):
    // clear skies then.
    setWeather(weather) {
      detach();
      if (isDisposed) {
        return;
      }
      if (weather === null || weather === undefined || typeof weather.currentState !== "function") {
        showSnapshot(null);
        return;
      }
      source = weather;
      unsubscribers.push(weather.on("change", showSnapshot));
      unsubscribers.push(weather.on("strike", startFlash));
      unsubscribers.push(weather.on("stop", function clearOnStop() {
        showSnapshot(null);
        detach();
      }));
      showSnapshot(weather.currentState());
    },
    // Takes the layers out. Safe twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      detach();
      isDisposed = true;
      tint.remove();
      rain.remove();
      flash.remove();
    },
  };
}
