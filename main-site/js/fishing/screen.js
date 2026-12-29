// The fishing screen: a standalone page inside the games view, at
// /games/fishing (pond picker), /games/fishing/<pond> and
// /games/fishing/journal, plus /games/fishing/trip/<code> for a trip somebody
// shared (trip.js). It owns one FishingSession, one journal, one set of
// sounds and (once a pond is first visited) one 3D scene, and wires them to
// the pond view and the journal view. Fishing is just for fun: nothing here
// sends a score anywhere.
//
// It is also what a party sees when it goes fishing (js/play/party-play.js):
// then it shows only the pond the host picked, with the party in it.

import { activePondIds, nextActivityChange } from "./activity.js";
import { FISH, fishById, isOpenPond, openPonds, pondById } from "./fish-data.js";
import { FishingSession } from "./session.js";
import { companyChoiceHtml, fishingOptions, followCompanyChoice } from "./options.js";
import { createPondCompany } from "./pond-company.js";
import { createHeadcount, headcountText } from "./pond-headcount.js";
import { sharedClock } from "./shared-clock.js";
import { createJournal } from "./journal.js";
import { TIMINGS, WEIGHT } from "./rules.js";
import { tickOnClicks, vibrate } from "./haptics.js";
import { createFishingMusic } from "./fishing-music.js";
import { createFishingSounds, soundFiles } from "./fishing-sounds.js";
import { createPondView } from "./pond-view.js";
import { poukaVisitAt } from "./pouka-visits.js";
import { createJournalView, firstWeatherText } from "./journal-view.js";
import { saveScreenshot } from "./screenshot.js";
import { createTripLog, readTrip, tripFishCount } from "./trip.js";
import { sharedTripHtml, shareTrip, tripListHtml, tripSentence } from "./trip-view.js";
import { connectWeather, createWeather, readWeatherDebug } from "./weather.js";
import { navigate } from "../router.js";
import { announceGameStart } from "../play/game-start.js";
import { askForNameFirst } from "../name-prompt.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { ensureStylesheet, escapeHtml, hydrateIcons, toast } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";

// The site's build of the vendored Three.js, shared with Destinillion (lazy-loaded; see vendor/three/README.md).
const THREE_URL = "/vendor/three/three.site.r187b.min.js";
// Where the pond pictures live.
const IMAGE_BASE = "/images/fishing/";
// The screen's own stylesheet.
const STYLESHEET_URL = "/css/fishing.css";
// The scene container, canvas and still view styles (builder 2).
const SCENE_STYLESHEET_URL = "/css/fishing-scene.css";

// A time as the player's own clock shows it, like "17:00" or "5:00 PM".
function clockText(time) {
  return new Date(time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// The names of ponds as part of a sentence: "The Farm, Midtown and Mothyards".
function pondNamesText(pondIds) {
  const names = pondIds.map((pondId) => {
    return pondById(pondId).name;
  });
  if (names.length < 2) {
    return names.join("");
  }
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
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
    // Nothing to take a picture of.
    capture: function capture() {
      return null;
    },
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

// The fishing trip going on now, for sharing (trip.js). It is kept here, not
// in the mounted screen, so a look at another game doesn't lose it; it is
// gone when the page is closed.
// What to call somebody at the pond, who may have no name.
function nameOrGuardian(name) {
  if (typeof name === "string") {
    return name;
  }
  return "Another Guardian";
}

// One journal for the whole page: the party's pond and the player's own screen
// can both be in it, and each would save over the other's catches.
const journal = createJournal();
// Always listening, so a catch in another tab is read even with no screen open.
journal.onChange(function keepListening() {});

const tripLog = createTripLog(function wallClock() {
  return Date.now();
});

// Mounts the fishing screen into `root`. routeParts is what follows
// "/games/fishing" in the address, for example [], ["edz"] or ["journal"].
// isCurrent() (optional) is asked once the stylesheets have loaded; when it
// says false, nothing is drawn and the result is null.
// party (optional) is the party fishing together: { shore, onLobby() }, where
// shore is a party-shore.js. The address is then left alone.
// Returns { showRoute(routeParts), destroy() }.
export async function mountFishing(root, { routeParts, isCurrent, party = null }) {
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
  let hasUnlockedSound = false;
  let isFirstRoute = true;
  // The ponds with increased activity (activity.js), and the timer that waits
  // for it to move on.
  let activeNow = activePondIds(sharedClock.now());
  let activityTimer = null;
  // Weather: the rain and storms at the pond being fished (weather.js), and
  // the function that unhooks it from the scene, sounds and session.
  let weather = null;
  // Whether a pouka was visiting when that was last looked at.
  let isPoukaClose = false;
  // When the last visit the player was told of began.
  let lastPoukaVisit = -Infinity;
  let disconnectWeather = null;
  // Water: the function that stops hearing the 3D view's splash moments,
  // and how heavy the fish now leaving the water is (0 to 1, for its sound).
  let stopHearingWater = null;
  let landingWeight = 0.5;
  // The others at the pond (pond-company.js), from when it is ready to play
  // until the player leaves it. Being in another tab or window isn't leaving.
  const catchNewsTimers = new Set();
  let shore = null;
  if (party !== null) {
    shore = party.shore;
  }
  const company = createPondCompany({
    onPlace: function onPlace(place) {
      callScene("setPlace", place);
    },
    onOthers: function onOthers(others) {
      callScene("setOthers", others);
    },
    onArrival: function onArrival(name) {
      if (pondView !== null) {
        pondView.showArrival(nameOrGuardian(name));
      }
    },
    onSay: function onSay(channel, id, name, text) {
      if (pondView !== null) {
        pondView.addChat(channel, id, nameOrGuardian(name), text);
      }
    },
    onChannels: function onChannels(channels) {
      if (pondView !== null) {
        pondView.setChatChannels(channels);
      }
    },
    onMoment: function onMoment(id, message, name) {
      callScene("playOther", id, message);
      if (message.kind === "land") {
        tellCatchNews(message, name);
      }
    }
  }, {
    party: shore,
    company: fishingOptions.get().company,
    getName: function getName() {
      return getSettings().name;
    }
  });
  // How many people fish at each pond now, for the picker and for rarer fish.
  const headcount = createHeadcount({ onCounts: showHeadcount });
  const sessionUnsubscribers = [];

  const startSettings = getSettings();
  const sounds = createFishingSounds({ enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  const music = createFishingMusic(startSettings);
  // Browsers only let music start inside a press.
  for (const eventName of ["pointerup", "keydown"]) {
    root.addEventListener(eventName, music.unlock);
  }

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
      details.wallPower = event.wallPower;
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
      if (stats !== null && stats !== undefined && !["ultra", "high", "still"].includes(stats.quality)) {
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
    joinCompany();
  }

  // Says what somebody else caught, once their fish is on the beach. name is
  // null for somebody without one.
  function tellCatchNews(message, name) {
    const playerName = nameOrGuardian(name);
    const timer = window.setTimeout(function showNews() {
      catchNewsTimers.delete(timer);
      if (pondView !== null && currentPondId !== null) {
        pondView.showPartyCatch({ playerName: playerName, fishId: message.fishId, weightKilograms: message.weightKilograms, isPerfect: message.isPerfect, isInView: scene.isWebGl() });
      }
    }, TIMINGS.landingMilliseconds);
    catchNewsTimers.add(timer);
  }

  // Leaves the others at the pond.
  function leaveCompany() {
    headcount.leavePond();
    if (session !== null) {
      session.setGuardianCount(1);
      pondView.setGuardianCount(1);
    }
    for (const timer of catchNewsTimers) {
      window.clearTimeout(timer);
    }
    catchNewsTimers.clear();
    company.leave();
  }

  // Stands with the others at the pond, once it is ready to play.
  function joinCompany() {
    // What the player starts with, in case it was changed elsewhere.
    company.setCompany(fishingOptions.get().company);
    company.arrive(currentPondId);
    headcount.fishAt(currentPondId);
  }

  // Shows how many people are fishing: on every card of the picker, and at the pond
  // being fished. countAt gives the number for a pond's id, or is null while nobody
  // can tell; hasFailed then says that it was tried without luck.
  function showHeadcount(countAt, hasFailed) {
    for (const element of pickerElement.querySelectorAll("[data-headcount]")) {
      let text = "Checking who's fishing here...";
      if (countAt !== null) {
        text = headcountText(countAt(element.getAttribute("data-headcount")));
      } else if (hasFailed) {
        text = "Can't see who's fishing here right now";
      }
      element.textContent = text;
    }
    if (session !== null && currentPondId !== null) {
      let count = 1;
      if (countAt !== null) {
        count = Math.max(1, countAt(currentPondId));
      }
      session.setGuardianCount(count);
      pondView.setGuardianCount(count);
    }
  }

  // Says so when a pouka comes close at the Pouka Pond, once a visit.
  function followPouka() {
    const now = sharedClock.now();
    const since = poukaVisitAt(currentPondId, now);
    if ((since !== null) !== isPoukaClose) {
      isPoukaClose = since !== null;
      callScene("refresh");
    }
    if (since === null || pondView === null) {
      return;
    }
    // Two looks at one visit find the same start, give or take the clock being put right.
    const start = now - since;
    if (Math.abs(start - lastPoukaVisit) > 5000) {
      lastPoukaVisit = start;
      pondView.showPoukaVisit();
    }
  }

  // Weather: follows the pond's weather, the same for everybody there, and
  // ties it to the scene, the sounds, the session and the screen-reader news.
  // It rests while the tab is hidden.
  function startWeather(pondId) {
    stopWeather();
    isPoukaClose = false;
    weather = createWeather({ pondId: pondId, clock: { now: sharedClock.now }, onChange: onWeatherTick, debug: readWeatherDebug() });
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

  // Weather: stops following it. Every timer stops, the rain sound
  // fades out and the sky is clear.
  function stopWeather() {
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
      vibrate("tap");
      callScene("startCharge");
      company.tell("charge");
    });
    listen("charge-cancel", function onChargeCancel() {
      callScene("cancelCharge");
      company.tell("uncharge");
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
      company.tell("cast", castTarget);
      sounds.play("cast");
      vibrate("cast");
    });
    listen("line-out", function onLineOut() {
      sounds.play("plop");
    });
    listen("bite", function onBite() {
      callScene("bite");
      company.tell("bite");
      sounds.play("bite");
      vibrate("bite");
    });
    listen("hook", function onHook(details) {
      callScene("hook", details.quality);
      company.tell("hook", { isPerfect: details.quality === "perfect" });
      sounds.play("hook");
      if (details.quality === "perfect") {
        sounds.play("perfect");
        vibrate("perfect");
      } else {
        vibrate("hook");
      }
    });
    listen("empty", function onEmpty(details) {
      callScene("emptyHook", details.reason);
      company.tell("empty");
      sounds.play("miss");
      vibrate("miss");
    });
    listen("reel-in", function onReelIn() {
      vibrate("tap");
      callScene("reelIn");
      company.tell("reel");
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
    });
    listen("land", function onLand(details) {
      callScene("landFish", details.catchRecord);
      company.tell("land", { fishId: details.catchRecord.fishId, weightKilograms: details.catchRecord.weightKilograms, isPerfect: details.catchRecord.isPerfect === true });
      sounds.play("land");
      sounds.playCatch(details.catchRecord.rarity);
      vibrate(`catch-${details.catchRecord.rarity}`);
      if (pendingCatch !== null) {
        pondView.announceCatch(pendingCatch);
      }
    });
    listen("pickup", function onPickup() {
      callScene("pickUpFish");
      company.tell("pickup");
      sounds.play("pickup");
      vibrate("pickup");
      if (pendingCatch !== null) {
        pondView.showResult(pendingCatch);
        pendingCatch = null;
        pondView.setCanShare(true);
      }
    });
    // A new pond drops any catch still waiting for its card.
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
    if (fishingOptions.get().relaxedHook) {
      scale = 2;
    }
    session = new FishingSession({ pondId: pondId, hookWindowScale: scale, wallClock: sharedClock.now });
    // In a party the host takes everybody along to another pond.
    let partyControls = null;
    if (party !== null) {
      partyControls = {
        isHost: shore.isHost,
        onPond: shore.changePond,
        onLobby: party.onLobby
      };
    }
    pondView = createPondView(pondElement, {
      session: session,
      journal: journal,
      sounds: sounds,
      // The scene in use now (the no-op one until the real one loads).
      getScene: function getScene() {
        return scene;
      },
      options: fishingOptions,
      party: partyControls,
      onCompanyChoice: function onCompanyChoice() {
        company.setCompany(fishingOptions.get().company);
      },
      onChat: company.say,
      getThumbnails: getThumbnails,
      onShare: shareCurrentTrip,
      onScreenshot: takeScreenshot
    });
    pondView.setCanShare(tripLog.read() !== null);
    pondView.setActivePonds(activeNow);
    wireSession();
  }

  // Shares the trip going on now, if anything was caught.
  function shareCurrentTrip() {
    const trip = tripLog.read();
    if (trip !== null) {
      shareTrip(trip);
    }
  }

  // What a screenshot says about this moment (screenshot.js).
  function screenshotDetails() {
    const pond = pondById(currentPondId);
    const trip = tripLog.read();
    // Only rain and storms: they last a little longer than the weather that brought them.
    let weatherWords = undefined;
    if (session.weather !== "clear") {
      weatherWords = firstWeatherText(session.weather, pond.id);
    }
    let fishCount = 0;
    if (trip !== null) {
      fishCount = tripFishCount(trip);
    }
    return {
      playerName: getSettings().name,
      pondName: pond.name,
      place: pond.place,
      weather: weatherWords,
      fishCount: fishCount,
      date: new Date()
    };
  }

  // Saves a big picture of the pond as it looks now, without the buttons.
  async function takeScreenshot() {
    const pondId = currentPondId;
    try {
      const { width, height } = await saveScreenshot(scene, screenshotDetails);
      toast("Screenshot saved! It's " + width + " × " + height + ", in your downloads.");
    } catch (error) {
      if (isDestroyed || currentPondId !== pondId) {
        // The player left before it was taken.
        return;
      }
      console.warn("[fishing] the screenshot failed", error);
      toast("That screenshot didn't work. Give it another go.");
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
    headcount.unwatch();
  }

  // Stops fishing when the player leaves the pond: the line is wound in, the
  // scene rests and the ambience and the weather stop.
  function leavePond() {
    tripLog.rest();
    if (session !== null && session.getSnapshot().state !== "idle") {
      session.reelIn("leave");
    }
    leaveCompany();
    stopWeather();
    callScene("pause");
    sounds.stopAmbience();
    music.rest();
  }

  // Moves keyboard focus to something sensible on the new screen so screen
  // readers announce the change.
  function moveFocus(target) {
    if (isFirstRoute || target === null) {
      return;
    }
    target.focus({ preventScroll: true });
  }

  // Checks the time with the site, and then which pond is busy by it.
  function checkClock() {
    sharedClock.check().then(followActivity);
  }

  // What is looked at again every time the weather is.
  function onWeatherTick() {
    checkClock();
    followPouka();
  }

  // Increased activity: checks which ponds have it now, tells whatever is on
  // screen if it has moved on, and waits for the next move. Also called when
  // the tab is shown again, since a sleeping device can hold the timer up.
  function followActivity() {
    if (isDestroyed) {
      return;
    }
    const now = sharedClock.now();
    const newActive = activePondIds(now);
    if (newActive.join() !== activeNow.join()) {
      activeNow = newActive;
      if (pondView !== null) {
        pondView.setActivePonds(activeNow);
        if (activeNow.includes(currentPondId)) {
          pondView.announceActivity("The fish have just moved in here. Enjoy!");
        } else if (currentPondId !== null) {
          pondView.announceActivity("The busy spots have moved to " + pondNamesText(activeNow) + ".");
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
    const activeUntil = clockText(nextActivityChange(sharedClock.now()));
    let gameCards = "";
    let moreCards = "";
    for (const pond of openPonds()) {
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
      if (activeNow.includes(pond.id)) {
        activeClass = " is-active-pond";
        activeTag = `<span class="fishing-active-tag">Increased activity</span>`;
        activeNote = `<span class="fishing-active-note">Quicker bites and more rare fish until ${escapeHtml(activeUntil)}</span>`;
      }
      const card = `
        <li>
          <a class="fishing-pond-card glass${activeClass}" href="/games/fishing/${escapeHtml(pond.id)}">
            <span class="fishing-pond-art"><img data-picture="${IMAGE_BASE}pond-${escapeHtml(pond.id)}.webp" alt="" width="960" height="540" decoding="async">${activeTag}</span>
            <span class="fishing-pond-info">
              <span class="fishing-pond-title">${escapeHtml(pond.name)}</span>
              <span class="fishing-pond-place">${escapeHtml(pond.place)}</span>
              <span class="fishing-pond-headcount" data-headcount="${escapeHtml(pond.id)}"></span>
              ${activeNote}
              <span class="fishing-pond-found">${progress.found} of ${progress.total} found <span class="fishing-stars">${stars}</span>${starsText}</span>
            </span>
          </a>
        </li>`;
      if (pond.isFromGame === true) {
        gameCards = gameCards + card;
      } else {
        moreCards = moreCards + card;
      }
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
        <section class="stack" aria-labelledby="fishingGamePonds">
          <h2 class="fishing-block-title" id="fishingGamePonds">Ponds from Destiny 2</h2>
          <ul class="fishing-pond-cards">${gameCards}</ul>
        </section>
        <section class="stack" aria-labelledby="fishingMorePonds">
          <h2 class="fishing-block-title" id="fishingMorePonds">More places to fish</h2>
          <p class="fishing-small muted">You can't fish here in Destiny 2, but we thought you should.</p>
          <ul class="fishing-pond-cards">${moreCards}</ul>
        </section>
        <fieldset class="fishing-company card glass">${companyChoiceHtml("fishingCompany")}</fieldset>
        <p><a class="btn btn-primary" href="/games/fishing/journal">Open your journal (${summary.speciesCaught} of ${summary.speciesTotal} found)</a></p>
        <section class="fishing-how card glass" aria-labelledby="fishingHowTitle">
          <h2 class="fishing-block-title" id="fishingHowTitle">How it works</h2>
          <ol class="fishing-how-list">
            <li><strong>Hold to cast.</strong> Hold the button (or Space) until the ring fills.</li>
            <li><strong>Tap when the bobber dips.</strong> That's a bite!</li>
            <li><strong>Tap fast for a Perfect Catch.</strong> You'll find rarer fish.</li>
            <li><strong>Try every pond.</strong> Each one has fish you won't find anywhere else.</li>
            <li><strong>Go where it's busy.</strong> Three ponds a day have faster bites and more rare fish, plus wilder weather outdoors.</li>
            <li><strong>Fish where the people are.</strong> The more Guardians at a pond, the rarer the fish. In a thunderstorm it's even better!</li>
            <li><strong>Say hi.</strong> Chat with everyone nearby, or just your party. Tab switches between the two.</li>
            <li><strong>Bring friends.</strong> <a href="/party?game=fishing">Host a party</a> and fish together.</li>
          </ol>
        </section>
      </div>`;
    hydrateIcons(pickerElement);
    showPictures(pickerElement);
    followCompanyChoice(pickerElement.querySelector(".fishing-company"));
    headcount.watch();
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
    releasePictures(tripElement);
    tripElement.innerHTML = sharedTripHtml(readTrip(code));
    showPictures(tripElement);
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
    leavePond();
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
    if (session.getSnapshot().pondId !== pondId) {
      session.setPond(pondId);
    }
    currentPondId = pondId;
    pondView.setPond(pondId);
    pondView.show();
    // Music left playing from another game stops now.
    announceGameStart();
    sounds.startAmbience(pondId);
    music.playAt(pondId);
    startWeather(pondId);
    if (document.hidden) {
      // A party can be taken to a pond while this tab is in the background.
      sounds.stopAmbience();
      tripLog.rest();
    }
    preparePond(pondId, token);
    moveFocus(pondElement.querySelector(".fishing-action"));
    if (party === null) {
      // Closing the question is as good as skipping it: the pond is open.
      askForNameFirst({ isClosingFine: true });
    }
  }

  // Draws whatever the address after /games/fishing asks for.
  function showRoute(newRouteParts) {
    if (isDestroyed || party !== null) {
      return;
    }
    routeToken = routeToken + 1;
    followActivity();
    checkClock();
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
    } else if (isOpenPond(first)) {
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
    music.update(settings);
  }
  const stopFollowingOptions = fishingOptions.onChangedElsewhere(function onOptions() {
    company.setCompany(fishingOptions.get().company);
    if (!pickerElement.hidden) {
      renderPicker();
    }
  });
  // Follows the site's settings: the sounds, and the scene when another quality is picked.
  const stopFollowingSettings = onSettingsChange(function onSettings(settings, previous) {
    applySoundSettings(settings);
    if (settings.graphics_quality !== previous.graphics_quality) {
      callScene("setQuality", settings.graphics_quality);
      matchSoundsToView();
    }
  });

  // The tab was hidden or shown: the scene and the ambience rest while hidden.
  function handleVisibility() {
    if (!document.hidden) {
      followActivity();
      checkClock();
      headcount.wake();
    }
    if (currentPondId === null || root.hidden) {
      return;
    }
    if (document.hidden) {
      tripLog.rest();
      // Weather: rests while hidden (no thunder in a background tab).
      if (weather !== null) {
        weather.pause();
      }
      callScene("pause");
      sounds.stopAmbience();
    } else {
      if (weather !== null) {
        weather.resume();
      }
      callScene("resume");
      sounds.startAmbience(currentPondId);
      // The line stayed out: the trip's time goes on.
      if (session.getSnapshot().state !== "idle") {
        tripLog.fish();
      }
      company.wake();
    }
  }
  document.addEventListener("visibilitychange", handleVisibility);

  // The page itself goes away; the browser may bring it back as it was.
  function handlePageShow(event) {
    if (event.persisted && currentPondId !== null && scenePondId === currentPondId) {
      joinCompany();
    }
    if (event.persisted && !pickerElement.hidden) {
      headcount.watch();
    }
  }
  // The page goes away: says goodbye to the others, and stops counting.
  function handlePageHide() {
    leaveCompany();
    headcount.close();
  }
  window.addEventListener("pagehide", handlePageHide);
  window.addEventListener("pageshow", handlePageShow);

  // The whole games view was hidden (the player went to another tab of the
  // site): wind the line in and rest everything. Showing the view again
  // calls showRoute, which brings the right screen back. A party's pond is
  // put away by the lobby too, and comes back by itself.
  const hiddenObserver = new MutationObserver(function onRootAttributes() {
    if (isDestroyed) {
      return;
    }
    if (party !== null) {
      followParty();
      return;
    }
    if (root.hidden) {
      leavePond();
      hideAll();
      // No pond is showing now: tab switches must not wake the scene or the
      // ambience, and a pond still loading must not finish onto a hidden view.
      currentPondId = null;
      routeToken = routeToken + 1;
    }
  });
  if (party === null) {
    hiddenObserver.observe(root, { attributes: true, attributeFilter: ["hidden"] });
  } else {
    for (let ancestor = root; ancestor !== null; ancestor = ancestor.parentElement) {
      hiddenObserver.observe(ancestor, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  // Party: shows the pond the party is at while it is on screen, and puts it
  // away while it isn't.
  function followParty() {
    if (isDestroyed) {
      return;
    }
    let wantedPondId = null;
    if (root.closest("[hidden]") === null) {
      wantedPondId = shore.getPondId();
    }
    if (wantedPondId === currentPondId) {
      return;
    }
    if (wantedPondId === null) {
      leavePond();
      hideAll();
      currentPondId = null;
      routeToken = routeToken + 1;
      return;
    }
    checkClock();
    followActivity();
    showPond(wantedPondId);
    isFirstRoute = false;
  }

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
    window.removeEventListener("pagehide", handlePageHide);
    window.removeEventListener("pageshow", handlePageShow);
    leaveCompany();
    company.dispose();
    headcount.close();
    hiddenObserver.disconnect();
    stopFollowingSettings();
    stopFollowingOptions();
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
    for (const eventName of ["pointerup", "keydown"]) {
      root.removeEventListener(eventName, music.unlock);
    }
    music.dispose();
    stopTicking();
    releasePictures(root);
    root.innerHTML = "";
  }

  // Every other button ticks too. The fishing button and Pick up have moments
  // of their own above.
  const stopTicking = tickOnClicks(root, ".fishing-action, .fishing-pickup");

  if (party === null) {
    showRoute(routeParts);
  } else {
    shore.onPondChange(followParty);
    followParty();
  }

  return { showRoute: showRoute, destroy: destroy };
}
