// Explore: the weather outside a room, which is the snow at Restricted: a calm
// fall, steady snow, and now and then a snowstorm like those on Europa. No other
// room has changing weather.
//
// It is the weather of Fishing (js/fishing/weather.js): worked out from an id
// and the shared clock alone, so everybody at a map sees the same storm at the
// same moment and nothing is sent for it. Only the words and the pace differ,
// and what Fishing calls rain is snow here: "rain" is steady snow, "storm" the
// thick of a snowstorm.
//
// The file has no DOM and no Three.js in it:
//   hasRoomWeather(map), createRoomWeather(map, { clock, debug, onNews })
//   roomAnnouncement(sceneId, from, to), roomArrival(sceneId, phase)
//   createStormDrive(), which turns a moment's weather into the few smooth
//   numbers it is drawn with (rooms/crypt-security-storm.js)
//   hearWind(snapshot, openAir), what is heard of it (wind-sounds.js)
import { RAIN_WETNESS, WEATHER_TIMING, createWeather, smoothStep } from "../fishing/weather.js";

// Snow gathers and clears more slowly than rain clouds do.
export const ROOM_TIMING = {
  ...WEATHER_TIMING,
  clearShortestMilliseconds: 180000,
  clearLongestMilliseconds: 420000,
  rainShortestMilliseconds: 120000,
  rainLongestMilliseconds: 300000,
  stormRainShortestMilliseconds: 270000,
  stormOneIn: 2,
  stormShortestMilliseconds: 110000,
  cloudsGatherMilliseconds: 90000,
  rainArrivesMilliseconds: 40000,
  stormBuildsMilliseconds: 45000,
  rainLeavesMilliseconds: 45000,
  cloudsPartMilliseconds: 90000,
};

// The seed of each room's weather, and what screen readers are told.
const ROOMS = {
  "crypt-security": {
    seedId: "explore-restricted-snow",
    storm: "A snowstorm's picking up outside.",
    calmer: "The snowstorm's easing off. It's just steady snow now.",
    fall: "It's starting to snow harder outside.",
    over: "The snow's easing off. It's calm outside again.",
    stormNow: "There's a snowstorm outside right now.",
    fallNow: "It's snowing pretty hard outside right now.",
  },
};

// How fast the wind carries snow, metres a second at full strength.
const FASTEST_WIND = 24;
// How long the numbers take to follow: the wind, and going indoors.
const WIND_SECONDS = 1.2;
const SHELTER_SECONDS = 0.8;
// The moving patterns start again after this many metres. It is a whole number
// of repeats of every pattern that is moved by it, so that never shows.
export const DRIFT_REPEAT = 2400;

// Whether a map (places.js) is a room with weather of its own.
export function hasRoomWeather(map) {
  return map.kind === "room" && Object.hasOwn(ROOMS, map.sceneId);
}

// What to say when the weather goes from one phase to another, or null.
export function roomAnnouncement(sceneId, fromPhase, toPhase) {
  const words = ROOMS[sceneId];
  if (toPhase === "storm") {
    return words.storm;
  }
  if (toPhase === "rain") {
    if (fromPhase === "storm") {
      return words.calmer;
    }
    return words.fall;
  }
  if ((toPhase === "clearing" || toPhase === "clear") && (fromPhase === "rain" || fromPhase === "storm")) {
    return words.over;
  }
  return null;
}

// What to say about the weather somebody walks into, or null when it's calm.
export function roomArrival(sceneId, phase) {
  if (phase === "storm") {
    return ROOMS[sceneId].stormNow;
  }
  if (phase === "rain") {
    return ROOMS[sceneId].fallNow;
  }
  return null;
}

// The live weather of a room map. `clock` is { now } with the time since 1970,
// `debug` as in js/fishing/weather.js, onNews(text) gets the words for screen
// readers. It is that file's weather, but the phase
// events carry our own words, and catchWeather is always "clear": the screen
// writes Fishing's words for it on a screenshot, and they speak of rain.
export function createRoomWeather(map, { clock, debug = null, onNews = () => {} }) {
  let timing = ROOM_TIMING;
  if (debug !== null) {
    // The debug weathers have a pace of their own.
    timing = null;
  }
  const weather = createWeather({ pondId: ROOMS[map.sceneId].seedId, clock, debug, timing });
  let isArriving = true;
  weather.on("phase", ({ from, to }) => {
    let news = roomAnnouncement(map.sceneId, from, to);
    if (isArriving) {
      news = roomArrival(map.sceneId, to);
    }
    if (news !== null) {
      onNews(news);
    }
  });
  weather.on("change", () => {
    isArriving = false;
  });
  return {
    ...weather,
    currentState() {
      return { ...weather.currentState(), catchWeather: "clear" };
    },
  };
}

// What is heard of the wind outside where this much of it comes in (`openAir`, 1
// out in the snow, 0 for nothing). `weather` is what currentState() gives.
// Returns for each loop of wind-sounds.js { level (0 to 1), cutoff (Hz: walls
// make it dull), pan }.
export function hearWind(weather, openAir) {
  const { storminess, wetness, wind } = weather;
  const steady = smoothStep(wetness, 0, RAIN_WETNESS);
  const gust = Math.min(1, Math.max(0, wind.gust));
  const blow = 0.1 + 0.2 * steady + 0.4 * storminess + 0.25 * gust * (0.4 + 0.6 * storminess) + 0.05 * wind.strength;
  // A little of the wind out there, or the walls would leave nothing but rumble.
  const clear = Math.pow(openAir, 1.4);
  return {
    rumble: { level: Math.min(1, blow * blow * 1.3) * Math.sqrt(openAir), cutoff: 220 + 700 * openAir, pan: 0 },
    rush: { level: blow * openAir, cutoff: 260 + (500 + 2600 * blow + 1400 * gust * storminess) * clear, pan: 0 },
    howl: { level: Math.min(1, 0.75 * storminess + 0.25 * steady) * (0.35 + 0.65 * gust) * Math.pow(openAir, 0.8), cutoff: 420 + 2200 * clear, pan: 0 },
  };
}

// Keeps the numbers the storms are drawn with, from one picture to the next.
// update(snapshot, delta, { isStill, isSheltered, isElsewhere }) moves them on and returns
// the same object every time:
//   thick       0 to 1, how thick the air is with snow
//   blow        0 to 1, how much of it streams along; 0 when isStill
//   gust        0 to 1
//   windX, windZ  metres a second, smoothed
//   side        1 or -1: the way it blows along x, without the swing
//   driftX, driftZ  how far the wind has carried things, 0 to DRIFT_REPEAT
//   shelter     1 out in the open, 0 indoors
// `isStill` is reduced motion: only light and haze change then. With `isElsewhere`
// the eye has just jumped to another spot, so indoors or out counts at once.
export function createStormDrive() {
  const drive = { thick: 0, blow: 0, gust: 0, windX: 0, windZ: 0, side: 1, driftX: 0, driftZ: 0, shelter: 1 };
  let isFirst = true;

  // Moves one number towards another within about `seconds`.
  function follow(name, wanted, delta, seconds) {
    if (isFirst) {
      drive[name] = wanted;
    } else {
      drive[name] += (wanted - drive[name]) * (1 - Math.exp(-delta / seconds));
    }
  }

  function wrap(distance) {
    return ((distance % DRIFT_REPEAT) + DRIFT_REPEAT) % DRIFT_REPEAT;
  }

  return {
    drive,
    update(snapshot, delta, { isStill = false, isSheltered = false, isElsewhere = false } = {}) {
      let cloudiness = 0;
      let wetness = 0;
      let storminess = 0;
      let gust = 0;
      let strength = 0;
      let angle = 0;
      if (snapshot !== null) {
        ({ cloudiness, wetness, storminess } = snapshot);
        ({ gust, strength, angle } = snapshot.wind);
        drive.side = 1;
        if (Math.cos(angle) < 0) {
          drive.side = -1;
        }
      }
      drive.thick = 0.16 * cloudiness + 0.34 * smoothStep(wetness, 0, RAIN_WETNESS) + 0.5 * storminess;
      drive.gust = gust;
      const speed = FASTEST_WIND * strength;
      follow("windX", Math.cos(angle) * speed, delta, WIND_SECONDS);
      follow("windZ", Math.sin(angle) * speed, delta, WIND_SECONDS);
      let shelter = 1;
      if (isSheltered) {
        shelter = 0;
      }
      if (isElsewhere) {
        drive.shelter = shelter;
      }
      follow("shelter", shelter, delta, SHELTER_SECONDS);
      if (isStill) {
        drive.blow = 0;
      } else {
        drive.blow = Math.min(1, drive.thick * (0.85 + 0.3 * gust));
        drive.driftX = wrap(drive.driftX + drive.windX * delta);
        drive.driftZ = wrap(drive.driftZ + drive.windZ * delta);
      }
      isFirst = false;
      return drive;
    },
  };
}
