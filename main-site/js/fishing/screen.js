// The fishing screen: a standalone page inside the games view, at
// /games/fishing (pond picker), /games/fishing/<pond> and
// /games/fishing/journal, plus /games/fishing/trip/<code> for a trip somebody
// shared (trip.js). It owns one FishingSession, one journal, one set of
// sounds and (once a pond is first visited) one 3D scene, and wires them to
// the pond view and the journal view. Fishing is just for fun: nothing here
// sends a score anywhere. It also leaves a few "party" seams (see
// mountFishing) for the later fish-together layer; nothing is networked now.

import { activePondId, nextActivityChange } from "./activity.js";
import { PONDS, FISH, fishById, pondById } from "./fish-data.js";
import { FishingSession } from "./session.js";
import { createLivePond } from "./live-pond.js";
import { createJournal } from "./journal.js";
import { TIMINGS, WEIGHT } from "./rules.js";
import { createFishingSounds, soundFiles } from "./fishing-sounds.js";
import { createPondView } from "./pond-view.js";
import { createJournalView } from "./journal-view.js";
import { createTripLog, readTrip } from "./trip.js";
import { sharedTripHtml, shareTrip, tripListHtml, tripSentence } from "./trip-view.js";
import { connectWeather, createWeather, readWeatherDebug } from "./weather.js";
import { navigate } from "../router.js";
import { announceGameStart } from "../play/game-start.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { ensureStylesheet, escapeHtml, hydrateIcons } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";

// The site's build of the vendored Three.js, shared with Destinillion (lazy-loaded; see vendor/three/README.md).
const THREE_URL = "/vendor/three/three.site.r187b.min.js";
// Where the pond pictures live.
const IMAGE_BASE = "/images/fishing/";
// Where the options are saved.
const OPTIONS_STORAGE_KEY = "destinycorridors.fishing.options";
// The screen's own stylesheet.
const STYLESHEET_URL = "/css/fishing.css";
// The scene container, canvas and still view styles (builder 2).
const SCENE_STYLESHEET_URL = "/css/fishing-scene.css";
// The others see a player's rod go once their tab has been hidden this long.
const AWAY_MILLISECONDS = 5000;


// A time as the player's own clock shows it, like "17:00" or "5:00 PM".
function clockText(time) {
  return new Date(time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// A scene that does nothing, used when the real one cannot load. Every method
// is safe to call and resolves at once, so the game still plays on a plain
// picture.
function createNoopScene() {
  // Returns a function that does nothing and resolves.
  function doNothing() {
    return Promise.resolve();
  }
  return {
    setPond: doNothing,
    startCharge: doNothing,
    cancelCharge: doNothing,
    cast: doNothing,
    bite: doNothing,
    hook: doNothing,
    emptyHook: doNothing,
    reelIn: doNothing,
    landFish: doNothing,
    pickUpFish: doNothing,
    // No scene, so no fish on screen.
    fishScreenPoint: function fishScreenPoint() {
      return null;
    },
    setFocusTier: doNothing,
    showDistantSplash: doNothing,
    setPlace: doNothing,
    setOthers: doNothing,
    playOther: doNothing,
    getCastTarget: function getCastTarget() {
      return null;
    },
    setReducedMotion: doNothing,
    resize: doNothing,
    pause: doNothing,
    resume: doNothing,
    dispose: doNothing,
    // Never a 3D view.
    isWebGl: function isWebGl() {
      return false;
    },
    // Nothing to count.
    getStats: function getStats() {
      return {};
    }
  };
}

// Reads the saved options: { relaxedHook }. Anything unreadable gives the
// defaults.
function readOptions() {
  const options = { relaxedHook: false };
  try {
    const text = window.localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (text !== null) {
      const saved = JSON.parse(text);
      if (saved !== null && typeof saved === "object" && saved.relaxedHook === true) {
        options.relaxedHook = true;
      }
    }
  } catch (error) {
    // Unreadable options: the defaults are fine.
  }
  return options;
}

// The fishing trip going on now, for sharing (trip.js). It is kept here, not
// in the mounted screen, so a look at another game doesn't lose it; it is
// gone when the page is closed.
const tripLog = createTripLog(function wallClock() {
  return Date.now();
});

// Makes the small options store the pond view uses: get() and set(changes).
function createOptionsStore() {
  let current = readOptions();
  return {
    // A copy of the current options.
    get: function get() {
      return { relaxedHook: current.relaxedHook };
    },
    // Changes the options given and saves them on this device.
    set: function set(changes) {
      current = { relaxedHook: current.relaxedHook };
      if (changes.relaxedHook === true || changes.relaxedHook === false) {
        current.relaxedHook = changes.relaxedHook;
      }
      try {
        window.localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(current));
      } catch (error) {
        // Not saved on this device; the choice still holds for now.
      }
    }
  };
}

// Mounts the fishing screen into `root`. routeParts is what follows
// "/games/fishing" in the address, for example [], ["edz"] or ["journal"].
// isCurrent() (optional) is asked once the stylesheets have loaded; when it
// says false, nothing is drawn and the result is null.
// Returns { showRoute(routeParts), destroy(), party }. The party object is the
// seam for the later "fish together" layer:
//   getPondId()                  the pond being fished, or null
//   onPondChange(handler)        handler(pondId) when the player changes pond
//   onLocalCatch(handler)        handler({ catchRecord, journalResult }) at every catch
//   showPartyCatch(info)         shows another player's catch as a pop-up
//   useFocusMeter(meter)         swaps in a shared Focused Fishing meter (set meter.isShared = true so changing pond does not empty it)
export async function mountFishing(root, { routeParts, isCurrent }) {
  await ensureStylesheet(STYLESHEET_URL);
  await ensureStylesheet(SCENE_STYLESHEET_URL);
  // Superseded while the stylesheets loaded (the player went elsewhere):
  // leave `root` alone, it belongs to another page now.
  if (typeof isCurrent === "function" && isCurrent() !== true) {
    return null;
  }

  let isDestroyed = false;
  let routeToken = 0;
  let currentPondId = null;
  let session = null;
  let pondView = null;
  let scene = createNoopScene();
  let scenePromise = null;
  let scenePondId = null;
  let thumbnailPromise = null;
  let thumbnailRenderer = null;
  let pendingCatch = null;
  let pendingMeter = null;
  let hasUnlockedSound = false;
  let isFirstRoute = true;
  // The pond with increased activity (activity.js), and the timer that waits
  // for it to move on.
  let activeNow = activePondId(Date.now());
  let activityTimer = null;
  // Weather: the rain and storms of this visit to a pond (weather.js), and
  // the function that unhooks it from the scene, sounds and session.
  let weather = null;
  let disconnectWeather = null;
  // The pond whose weather is held still while the player looks at the
  // Journal (null when none is).
  let parkedWeatherPondId = null;
  // Water: the function that stops hearing the 3D view's splash moments,
  // and how heavy the fish now leaving the water is (0 to 1, for its sound).
  let stopHearingWater = null;
  let landingWeight = 0.5;
  // The others at the pond (live-pond.js), from when it is ready to play until
  // the player leaves it.
  let awayTimer = null;
  const catchNewsTimers = new Set();
  const live = createLivePond({
    onPlace: function onPlace(place) {
      callScene("setPlace", place);
    },
    onOthers: function onOthers(others) {
      callScene("setOthers", others);
    },
    onMoment: function onMoment(id, message) {
      callScene("playOther", id, message);
      if (message.kind === "land") {
        tellCatchNews(message);
      }
    }
  });
  const pondChangeHandlers = [];
  const localCatchHandlers = [];
  const sessionUnsubscribers = [];

  const journal = createJournal();
  const options = createOptionsStore();
  const startSettings = getSettings();
  const sounds = createFishingSounds({ enabled: startSettings.game_sound === true, volume: startSettings.game_volume });

  root.innerHTML = `
    <div class="fishing">
      <section class="fishing-picker" hidden></section>
      <section class="fishing-pond-screen" hidden></section>
      <section class="fishing-journal-screen" hidden></section>
      <section class="fishing-trip-screen" hidden></section>
    </div>`;
  const pickerElement = root.querySelector(".fishing-picker");
  const pondElement = root.querySelector(".fishing-pond-screen");
  const journalElement = root.querySelector(".fishing-journal-screen");
  const tripElement = root.querySelector(".fishing-trip-screen");

  // Gives the pond view and journal view the shared thumbnail renderer, made
  // on first need. Resolves null when 3D pictures are not possible.
  function getThumbnails() {
    if (thumbnailPromise === null) {
      thumbnailPromise = makeThumbnails();
    }
    return thumbnailPromise;
  }

  // Makes the shared thumbnail renderer.
  async function makeThumbnails() {
    try {
      const thumbnails = await import("./fish-thumbnails.js");
      const renderer = await thumbnails.createThumbnailRenderer({ threeUrl: THREE_URL, width: 192, height: 120 });
      if (isDestroyed) {
        renderer.dispose();
        return null;
      }
      thumbnailRenderer = renderer;
      return renderer;
    } catch (error) {
      console.warn("[fishing] fish pictures could not start; showing drawn fish", error);
      return null;
    }
  }

  const journalView = createJournalView(journalElement, { journal: journal, threeUrl: THREE_URL, getThumbnails: getThumbnails });

  // Calls a method of the current scene without ever letting it throw or
  // reject: a broken scene must not stop the game.
  function callScene(methodName, argument, secondArgument) {
    const method = scene[methodName];
    if (typeof method !== "function") {
      return;
    }
    try {
      const result = method.call(scene, argument, secondArgument);
      if (result !== undefined && result !== null && typeof result.catch === "function") {
        result.catch(function warnAboutScene(error) {
          console.warn("[fishing] scene " + methodName + " failed", error);
        });
      }
    } catch (error) {
      console.warn("[fishing] scene " + methodName + " failed", error);
    }
  }

  // Loads the 3D scene into the pond view's scene host. If anything fails the
  // no-op scene stays and the pond picture shows as a plain backdrop.
  async function loadScene(pondId) {
    const host = pondView.getSceneHost();
    try {
      const sceneModule = await import("./scene.js");
      // Three.js and the recordings, kept for offline play once Fishing has
      // been opened (they are not in the precache every visitor downloads).
      warmDestinillionAssets(sceneModule.offlineFiles().concat(soundFiles()));
      const created = await sceneModule.createPondScene(host, {
        pondId: pondId,
        reducedMotion: false,
        threeUrl: sceneModule.THREE_URL,
        imageBase: IMAGE_BASE,
        // The 3D view gave up and the still view took over: it shows the
        // pond picture, so load it now.
        onViewChange: function onViewChange() {
          if (!isDestroyed) {
            pondView.setSceneLoaded();
            matchSoundsToView();
          }
        }
      });
      if (isDestroyed) {
        created.dispose();
        return;
      }
      scene = created;
      await hearWater();
    } catch (error) {
      console.warn("[fishing] the pond scene could not start; using a plain backdrop", error);
      scene = createNoopScene();
      host.classList.add("fishing-scene-plain");
    }
    scenePondId = pondId;
  }

  // Water: the 3D view's splash moments (scene-water.js onWaterEvent) play
  // their sounds where they happen on screen, panned and further-off
  // quieter. scene.js has already loaded that file, so this costs nothing.
  async function hearWater() {
    try {
      const waterModule = await import("./scene-water.js");
      if (isDestroyed) {
        return;
      }
      if (stopHearingWater === null) {
        stopHearingWater = waterModule.onWaterEvent(playWaterEvent);
      }
    } catch (error) {
      console.warn("[fishing] the water sounds could not follow the scene", error);
    }
    matchSoundsToView();
  }

  // Water: plays the sound of one splash moment from the scene.
  function playWaterEvent(event) {
    if (isDestroyed) {
      return;
    }
    const details = { pan: event.pan, distance: event.distance, perfect: event.isPerfect, reducedMotion: event.isReduced };
    if (event.name === "fish-leaves-water") {
      details.weight = landingWeight;
    }
    if (event.name === "wave-breaks") {
      details.strength = event.strength;
    }
    sounds.handleWaterEvent(event.name, details);
  }

  // Water: the 3D view sends its own splash moments, so the session's
  // moments stop making them too; the still view sends none. Sounds follow
  // the scene's quality (fewer raindrops nearby on phones).
  function matchSoundsToView() {
    let isSceneDriving = false;
    if (stopHearingWater !== null && typeof scene.isWebGl === "function" && scene.isWebGl() === true) {
      isSceneDriving = true;
    }
    sounds.setWaterEventsFromScene(isSceneDriving);
    // The still view draws next to nothing, so its sounds are high too.
    let soundQuality = "high";
    if (typeof scene.getStats === "function") {
      const stats = scene.getStats();
      if (stats !== null && stats !== undefined && stats.quality !== "high" && stats.quality !== "still") {
        soundQuality = "low";
      }
    }
    sounds.setQuality(soundQuality);
  }

  // Makes the scene show `pondId` and the pond view ready to play. A newer
  // route cancels an older one's finishing touches.
  async function preparePond(pondId, token) {
    pondView.setReady(false);
    if (scenePromise === null) {
      scenePromise = loadScene(pondId);
    }
    await scenePromise;
    if (isDestroyed) {
      return;
    }
    pondView.setSceneLoaded();
    if (token !== routeToken) {
      return;
    }
    if (scenePondId !== pondId) {
      scenePondId = pondId;
      try {
        await scene.setPond(pondId);
      } catch (error) {
        console.warn("[fishing] scene setPond failed", error);
      }
      if (isDestroyed || token !== routeToken) {
        return;
      }
    }
    callScene("setFocusTier", session.getSnapshot().focusTier);
    // Weather: the scene may have loaded after the visit's weather started.
    callScene("setWeather", weather);
    callScene("resume");
    callScene("resize");
    matchSoundsToView();
    pondView.setReady(true);
    if (!document.hidden) {
      live.join(pondId);
    }
  }

  // Says what somebody else caught, once their fish is on the beach.
  function tellCatchNews(message) {
    const timer = window.setTimeout(function showNews() {
      catchNewsTimers.delete(timer);
      if (pondView !== null && currentPondId !== null) {
        pondView.showPartyCatch({ playerName: "Another Guardian", fishId: message.fishId, weightKilograms: message.weightKilograms, isPerfect: message.isPerfect, isInView: scene.isWebGl() });
      }
    }, TIMINGS.landingMilliseconds);
    catchNewsTimers.add(timer);
  }

  // Leaves the others at the pond.
  function leaveLive() {
    window.clearTimeout(awayTimer);
    for (const timer of catchNewsTimers) {
      window.clearTimeout(timer);
    }
    catchNewsTimers.clear();
    live.leave();
  }

  // Weather: a new visit to a pond gets new weather (always clear for the
  // first minute), tied to the scene, the sounds, the session and the
  // screen-reader news. It rests while the tab is hidden.
  function startWeather() {
    stopWeather();
    weather = createWeather({ debug: readWeatherDebug() });
    disconnectWeather = connectWeather(weather, {
      session: session,
      sounds: sounds,
      pondView: pondView,
      getScene: function getScene() {
        return scene;
      }
    });
    weather.start();
    if (document.hidden) {
      weather.pause();
    }
  }

  // Weather: ends this visit's weather. Every timer stops, the rain sound
  // fades out and the sky is clear.
  function stopWeather() {
    parkedWeatherPondId = null;
    if (weather === null) {
      return;
    }
    disconnectWeather();
    disconnectWeather = null;
    weather.stop();
    weather = null;
  }

  // Wires the session's events to the scene, the sounds, the journal and the
  // party handlers.
  function wireSession() {
    // Subscribes to one session event and keeps the way to unsubscribe.
    function listen(eventName, handler) {
      sessionUnsubscribers.push(session.on(eventName, handler));
    }
    listen("state", function onState(change) {
      if (!hasUnlockedSound && change.previousState === "idle") {
        hasUnlockedSound = true;
        sounds.preload();
        sounds.startAmbience(currentPondId);
      }
    });
    listen("charge-start", function onChargeStart() {
      callScene("startCharge");
      live.tell("charge");
    });
    listen("charge-cancel", function onChargeCancel() {
      callScene("cancelCharge");
      live.tell("uncharge");
    });
    listen("cast", function onCast() {
      tripLog.fish();
      // A cast after a long break starts a new trip, with nothing to share yet.
      pondView.setCanShare(tripLog.read() !== null);
      callScene("cast");
      let castTarget = scene.getCastTarget();
      if (castTarget === null) {
        castTarget = { x: 0, z: -10 };
      }
      live.tell("cast", castTarget);
      sounds.play("cast");
    });
    listen("line-out", function onLineOut() {
      sounds.play("plop");
    });
    listen("bite", function onBite() {
      callScene("bite");
      live.tell("bite");
      sounds.play("bite");
    });
    listen("hook", function onHook(details) {
      callScene("hook", details.quality);
      live.tell("hook", { isPerfect: details.quality === "perfect" });
      sounds.play("hook");
      if (details.quality === "perfect") {
        sounds.play("perfect");
      }
    });
    listen("empty", function onEmpty(details) {
      callScene("emptyHook", details.reason);
      live.tell("empty");
      sounds.play("miss");
    });
    listen("reel-in", function onReelIn() {
      callScene("reelIn");
      live.tell("reel");
    });
    listen("focus", function onFocus(change) {
      callScene("setFocusTier", change.tier);
    });
    listen("catch", function onCatch(details) {
      // The journal is written right away, so closing the tab during the
      // flop loses nothing; the card shows later, at pickup.
      const journalResult = journal.recordCatch(details.catchRecord);
      tripLog.recordCatch(details.catchRecord);
      pendingCatch = { catchRecord: details.catchRecord, journalResult: journalResult };
      // Water: a heavier fish makes a deeper, louder splash as it leaves.
      landingWeight = Math.max(0, Math.min(1, details.catchRecord.weightKilograms / WEIGHT.maximumKilograms));
      for (const handler of localCatchHandlers.slice()) {
        try {
          handler({ catchRecord: details.catchRecord, journalResult: journalResult });
        } catch (error) {
          console.warn("[fishing] a catch handler failed", error);
        }
      }
    });
    listen("land", function onLand(details) {
      callScene("landFish", details.catchRecord);
      live.tell("land", { fishId: details.catchRecord.fishId, weightKilograms: details.catchRecord.weightKilograms, isPerfect: details.catchRecord.isPerfect === true });
      sounds.play("land");
      sounds.playCatch(details.catchRecord.rarity);
      if (pendingCatch !== null) {
        pondView.announceCatch(pendingCatch);
      }
    });
    listen("pickup", function onPickup() {
      callScene("pickUpFish");
      live.tell("pickup");
      sounds.play("pickup");
      if (pendingCatch !== null) {
        pondView.showResult(pendingCatch);
        pendingCatch = null;
        pondView.setCanShare(true);
      }
    });
    // A new pond drops any catch still waiting for its card. The party's
    // pond handlers are told once, by showPond, not here as well.
    listen("pond", function onPond() {
      pendingCatch = null;
    });
  }

  // Makes the session and the pond view on the first visit to a pond.
  function ensurePond(pondId) {
    if (session !== null) {
      return;
    }
    let scale = 1;
    if (options.get().relaxedHook) {
      scale = 2;
    }
    session = new FishingSession({ pondId: pondId, hookWindowScale: scale });
    if (pendingMeter !== null) {
      session.setFocusMeter(pendingMeter);
      pendingMeter = null;
    }
    pondView = createPondView(pondElement, {
      session: session,
      journal: journal,
      sounds: sounds,
      // The scene in use now (the no-op one until the real one loads).
      getScene: function getScene() {
        return scene;
      },
      options: options,
      getThumbnails: getThumbnails,
      onShare: shareCurrentTrip
    });
    pondView.setCanShare(tripLog.read() !== null);
    pondView.setActivePond(activeNow);
    wireSession();
  }

  // Shares the trip going on now, if anything was caught.
  function shareCurrentTrip() {
    const trip = tripLog.read();
    if (trip !== null) {
      shareTrip(trip);
    }
  }

  // Hides every screen.
  function hideAll() {
    pickerElement.hidden = true;
    tripElement.hidden = true;
    journalView.hide();
    if (pondView !== null) {
      pondView.hide();
    }
  }

  // Stops fishing when the player leaves the pond: the line is wound in, the
  // scene rests and the ambience stops. The weather ends too, unless
  // `isQuickLook` (a look at the Journal from the pond): then it only holds
  // still, the way it does in a hidden tab, and carries on if the player
  // comes back to the same pond (resumeParkedWeather).
  function leavePond(isQuickLook) {
    tripLog.rest();
    if (session !== null && session.getSnapshot().state !== "idle") {
      session.reelIn("leave");
    }
    leaveLive();
    if (isQuickLook === true && weather !== null && currentPondId !== null) {
      weather.pause();
      parkedWeatherPondId = currentPondId;
    } else {
      stopWeather();
    }
    callScene("pause");
    sounds.stopAmbience();
  }

  // Weather: carries on the weather held still by a look at the Journal when
  // the player is back at that same pond. Returns false when there is none
  // to carry on (a new visit's weather starts instead).
  function resumeParkedWeather(pondId) {
    const parkedPondId = parkedWeatherPondId;
    parkedWeatherPondId = null;
    if (weather === null || parkedPondId !== pondId) {
      return false;
    }
    if (!document.hidden) {
      weather.resume();
    }
    return true;
  }

  // Moves keyboard focus to something sensible on the new screen so screen
  // readers announce the change.
  function moveFocus(target) {
    if (isFirstRoute || target === null) {
      return;
    }
    target.focus({ preventScroll: true });
  }

  // Increased activity: checks which pond has it now, tells whatever is on
  // screen if it has moved on, and waits for the next move. Also called when
  // the tab is shown again, since a sleeping device can hold the timer up.
  function followActivity() {
    if (isDestroyed) {
      return;
    }
    const now = Date.now();
    const newActive = activePondId(now);
    if (newActive !== activeNow) {
      activeNow = newActive;
      if (pondView !== null) {
        pondView.setActivePond(activeNow);
        if (currentPondId === activeNow) {
          pondView.announceActivity("The fish have just moved in here. Enjoy!");
        } else if (currentPondId !== null) {
          pondView.announceActivity("The busy spot has moved to " + pondById(activeNow).name + ".");
        }
      }
      if (!pickerElement.hidden) {
        renderPicker();
      }
    }
    if (activityTimer !== null) {
      window.clearTimeout(activityTimer);
    }
    // The small extra wait makes sure the reset has passed when the timer fires.
    activityTimer = window.setTimeout(followActivity, nextActivityChange(now) - now + 50);
  }

  // Draws the pond picker.
  function renderPicker() {
    const summary = journal.summary();
    const activeUntil = clockText(nextActivityChange(Date.now()));
    let cards = "";
    for (const pond of PONDS) {
      const progress = summary.ponds[pond.id];
      let stars = "";
      let starNames = [];
      for (const fish of FISH) {
        if (fish.rarity === "exotic" && fish.ponds.includes(pond.id) && journal.isCaught(fish.id)) {
          stars = stars + `<span class="fishing-star" aria-hidden="true">&#9733;</span>`;
          starNames.push(fish.name);
        }
      }
      let starsText = "";
      if (starNames.length > 0) {
        starsText = `<span class="visually-hidden">Exotic caught: ${escapeHtml(starNames.join(", "))}</span>`;
      }
      let activeTag = "";
      let activeNote = "";
      let activeClass = "";
      if (pond.id === activeNow) {
        activeClass = " is-active-pond";
        activeTag = `<span class="fishing-active-tag">Increased activity</span>`;
        activeNote = `<span class="fishing-active-note">Quicker bites and more rare fish until ${escapeHtml(activeUntil)}</span>`;
      }
      cards = cards + `
        <li>
          <a class="fishing-pond-card glass${activeClass}" href="/games/fishing/${escapeHtml(pond.id)}">
            <span class="fishing-pond-art"><img data-picture="${IMAGE_BASE}pond-${escapeHtml(pond.id)}.webp" alt="" width="960" height="540" decoding="async">${activeTag}</span>
            <span class="fishing-pond-info">
              <span class="fishing-pond-title">${escapeHtml(pond.name)}</span>
              <span class="fishing-pond-place">${escapeHtml(pond.place)}</span>
              ${activeNote}
              <span class="fishing-pond-found">${progress.found} of ${progress.total} found <span class="fishing-stars">${stars}</span>${starsText}</span>
            </span>
          </a>
        </li>`;
    }
    // What has been caught so far, for a player who has just come from a pond.
    let tripMarkup = "";
    const trip = tripLog.read();
    if (trip !== null) {
      tripMarkup = `
        <section class="fishing-trip card glass" aria-labelledby="fishingTripTitle">
          <h2 class="fishing-block-title" id="fishingTripTitle">Your fishing trip</h2>
          <p class="fishing-trip-text">${escapeHtml(tripSentence(trip))}</p>
          ${tripListHtml(trip)}
          <div class="row">
            <button class="btn btn-primary" type="button" data-share-trip><span data-icon="share"></span>Share my catch</button>
            <button class="btn btn-outline" type="button" data-new-trip>Start a new trip</button>
          </div>
        </section>`;
    }
    releasePictures(pickerElement);
    pickerElement.innerHTML = `
      <div class="fishing-picker-inner stack">
        <header class="page-head">
          <div>
            <p class="section-label">Games</p>
            <h1 class="page-title fishing-title" tabindex="-1"><img class="fishing-emote" data-picture="${IMAGE_BASE}emote-fishing.webp" alt="" width="40" height="40"><span>Fishing</span></h1>
          </div>
          <a class="btn btn-outline small" href="/games">Back to games</a>
        </header>
        <p class="page-sub">Pick a pond, cast a line and fill your journal.</p>
        ${tripMarkup}
        <ul class="fishing-pond-cards">${cards}</ul>
        <p><a class="btn btn-primary" href="/games/fishing/journal">Open your journal (${summary.speciesCaught} of ${summary.speciesTotal} found)</a></p>
        <section class="fishing-how card glass" aria-labelledby="fishingHowTitle">
          <h2 class="fishing-block-title" id="fishingHowTitle">How it works</h2>
          <ol class="fishing-how-list">
            <li><strong>Hold to cast.</strong> Hold the button (or Space) until the ring fills.</li>
            <li><strong>Tap when the bobber dips.</strong> That's a bite!</li>
            <li><strong>Tap fast for a Perfect Catch.</strong> You'll find rarer fish.</li>
            <li><strong>Go where it's busy.</strong> One pond a day has faster bites and more rare fish.</li>
          </ol>
        </section>
      </div>`;
    hydrateIcons(pickerElement);
    showPictures(pickerElement);
    if (trip !== null) {
      pickerElement.querySelector("[data-share-trip]").addEventListener("click", shareCurrentTrip);
      pickerElement.querySelector("[data-new-trip]").addEventListener("click", function startNewTrip() {
        tripLog.clear();
        if (pondView !== null) {
          pondView.setCanShare(false);
        }
        renderPicker();
        pickerElement.querySelector(".fishing-title").focus({ preventScroll: true });
      });
    }
  }

  // Shows a trip somebody shared, read from the code in its link.
  function showSharedTrip(code) {
    leavePond();
    hideAll();
    currentPondId = null;
    tripElement.innerHTML = sharedTripHtml(readTrip(code));
    tripElement.hidden = false;
    moveFocus(tripElement.querySelector(".page-title"));
  }

  // Shows the pond picker.
  function showPicker() {
    leavePond();
    hideAll();
    currentPondId = null;
    renderPicker();
    pickerElement.hidden = false;
    moveFocus(pickerElement.querySelector(".fishing-title"));
  }

  // Shows the journal.
  function showJournal() {
    leavePond(true);
    hideAll();
    currentPondId = null;
    journalView.show();
    moveFocus(journalElement.querySelector(".page-title"));
  }

  // Shows a pond and starts the scene and ambience for it.
  function showPond(pondId) {
    routeToken = routeToken + 1;
    const token = routeToken;
    hideAll();
    ensurePond(pondId);
    const hasChangedPond = currentPondId !== pondId;
    if (session.getSnapshot().pondId !== pondId) {
      session.setPond(pondId);
    }
    currentPondId = pondId;
    pondView.setPond(pondId);
    pondView.show();
    // Music left playing from another game stops now.
    announceGameStart();
    sounds.startAmbience(pondId);
    if (hasChangedPond) {
      for (const handler of pondChangeHandlers.slice()) {
        try {
          handler(pondId);
        } catch (error) {
          console.warn("[fishing] a pond handler failed", error);
        }
      }
    }
    if (!resumeParkedWeather(pondId)) {
      startWeather();
    }
    preparePond(pondId, token);
    moveFocus(pondElement.querySelector(".fishing-action"));
  }

  // Draws whatever the address after /games/fishing asks for.
  function showRoute(newRouteParts) {
    if (isDestroyed) {
      return;
    }
    routeToken = routeToken + 1;
    followActivity();
    let first = "";
    if (newRouteParts.length > 0) {
      first = newRouteParts[0];
    }
    if (first === "") {
      showPicker();
    } else if (first === "journal") {
      showJournal();
    } else if (first === "trip" && newRouteParts.length > 1) {
      showSharedTrip(newRouteParts[1]);
    } else if (pondById(first) !== null) {
      showPond(first);
    } else {
      navigate("/games/fishing", { replace: true });
      return;
    }
    isFirstRoute = false;
  }

  // Applies the site's game sound settings to the fishing sounds.
  function applySoundSettings(settings) {
    sounds.setEnabled(settings.game_sound === true);
    sounds.setVolume(settings.game_volume);
  }
  const stopFollowingSettings = onSettingsChange(applySoundSettings);

  // The tab was hidden or shown: the scene and the ambience rest while hidden.
  function handleVisibility() {
    if (!document.hidden) {
      followActivity();
    }
    if (currentPondId === null || root.hidden) {
      return;
    }
    if (document.hidden) {
      tripLog.rest();
      // Weather: holds still while hidden (no thunder in a background tab).
      if (weather !== null) {
        weather.pause();
      }
      callScene("pause");
      sounds.stopAmbience();
      window.clearTimeout(awayTimer);
      awayTimer = window.setTimeout(leaveLive, AWAY_MILLISECONDS);
    } else {
      if (weather !== null) {
        weather.resume();
      }
      callScene("resume");
      sounds.startAmbience(currentPondId);
      window.clearTimeout(awayTimer);
      // Before the scene is ready, preparePond joins.
      if (scenePondId === currentPondId) {
        live.join(currentPondId);
      }
    }
  }
  document.addEventListener("visibilitychange", handleVisibility);
  window.addEventListener("pagehide", leaveLive);

  // The whole games view was hidden (the player went to another tab of the
  // site): wind the line in and rest everything. Showing the view again
  // calls showRoute, which brings the right screen back.
  const hiddenObserver = new MutationObserver(function onRootAttributes() {
    if (root.hidden && !isDestroyed) {
      leavePond();
      hideAll();
      // No pond is showing now: tab switches must not wake the scene or the
      // ambience, and a pond still loading must not finish onto a hidden view.
      currentPondId = null;
      routeToken = routeToken + 1;
    }
  });
  hiddenObserver.observe(root, { attributes: true, attributeFilter: ["hidden"] });

  // The journal changed while the picker shows (another tab caught a fish).
  const stopFollowingJournal = journal.onChange(function onJournalChange() {
    if (!pickerElement.hidden) {
      renderPicker();
    }
  });

  // Takes the whole screen down.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    isDestroyed = true;
    if (activityTimer !== null) {
      window.clearTimeout(activityTimer);
      activityTimer = null;
    }
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("pagehide", leaveLive);
    leaveLive();
    live.dispose();
    hiddenObserver.disconnect();
    stopFollowingSettings();
    stopFollowingJournal();
    for (const unsubscribe of sessionUnsubscribers) {
      unsubscribe();
    }
    sessionUnsubscribers.length = 0;
    stopWeather();
    if (stopHearingWater !== null) {
      stopHearingWater();
      stopHearingWater = null;
    }
    if (session !== null) {
      session.destroy();
    }
    if (pondView !== null) {
      pondView.destroy();
    }
    journalView.destroy();
    callScene("dispose");
    if (thumbnailRenderer !== null) {
      thumbnailRenderer.dispose();
      thumbnailRenderer = null;
    }
    sounds.dispose();
    pondChangeHandlers.length = 0;
    localCatchHandlers.length = 0;
    releasePictures(root);
    root.innerHTML = "";
  }

  // Adds a handler to a list and returns the function that removes it.
  function addHandler(list, handler) {
    list.push(handler);
    return function removeHandler() {
      const position = list.indexOf(handler);
      if (position >= 0) {
        list.splice(position, 1);
      }
    };
  }

  const party = {
    // The pond being fished, or null on the picker or the journal.
    getPondId: function getPondId() {
      return currentPondId;
    },
    // Calls handler(pondId) when the player changes pond; returns a remover.
    onPondChange: function onPondChange(handler) {
      return addHandler(pondChangeHandlers, handler);
    },
    // Calls handler({ catchRecord, journalResult }) at every catch; returns a remover.
    onLocalCatch: function onLocalCatch(handler) {
      return addHandler(localCatchHandlers, handler);
    },
    // Shows another player's catch in the feed.
    showPartyCatch: function showPartyCatch(info) {
      if (pondView !== null && fishById(info.fishId) !== null) {
        pondView.showPartyCatch(info);
      }
    },
    // Swaps in a (shared) Focused Fishing meter.
    useFocusMeter: function useFocusMeter(meter) {
      if (session === null) {
        pendingMeter = meter;
        return;
      }
      session.setFocusMeter(meter);
      pondView.refreshFocus();
      callScene("setFocusTier", session.getSnapshot().focusTier);
    }
  };

  showRoute(routeParts);

  return { showRoute: showRoute, destroy: destroy, party: party };
}
