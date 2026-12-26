// Explore: fly round the places of the site's games as a small glowing orb, on
// your own, with whoever is there, or with your party. It has two pages inside
// the games view: the picker at /games/explore and a map at
// /games/explore/<map>. There is no score, and nothing of a visit is kept.
//
// This file ties the parts together and owns their order: the name question,
// the loading screen, the world (world.js), "Step in", and then the others
// (company.js). There is never more than one world at a time.
//
// It is also what a party sees when it goes exploring (js/play/party-play.js):
// then it shows only the map the host picked, with the party on it.

import { createHeadcount } from "../fishing/pond-headcount.js";
import { saveScreenshot } from "../fishing/screenshot.js";
import { firstWeatherText } from "../fishing/journal-view.js";
import { graphicsQuality } from "../graphics-quality.js";
import { releasePictures } from "../image-blob.js";
import { askForNameFirst } from "../name-prompt.js";
import { announceGameStart } from "../play/game-start.js";
import { navigate } from "../router.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { ensureStylesheet, toast } from "../ui.js";
import { createCompany } from "./company.js";
import { buzz, buzzOnClicks, isMotionReduced } from "./controls.js";
import { createFollower } from "./follow.js";
import { FIELD_OF_VIEW, WAY_BACK_REACHES } from "./limits.js";
import { createMapView, nameOrGuardian } from "./map-view.js";
import { exploreOptions } from "./options.js";
import { createPicker } from "./picker.js";
import { mapById, mapsToShow } from "./places.js";
import { arrivalFrom, createMapDoor } from "./map-doors.js";
import { createOldTowerWay } from "./rooms/tower-two-old-way.js";
import { SECRET_MAP_ID, createSecretWay } from "./secret-way.js";
import { createExploreSounds } from "./sounds.js";

// Fishing's stylesheets have the frame, the buttons and the chat.
const STYLESHEETS = ["/css/fishing.css", "/css/fishing-scene.css", "/css/explore.css"];
const PICKER_ADDRESS = "/games/explore";
const NAME_TEXT = "Pick a name so people know who's floating next to them.";
const FOUND_TEXT = "You found the Galaxy Pools! The middle of the pool takes you home again.";
// The last world gets this long to stop being built. A download that hangs may
// never stop, and must not keep the player out of the next place.
const CLEARING_MILLISECONDS = 4000;
// Whoever comes through the light sees at least this much of the secret place's
// loading screen, however quickly it is built: the light needs a moment to fade.
const ARRIVING_MILLISECONDS = 2600;
// How often the player's surroundings are put into words, at most.
const PLACE_NEWS_MILLISECONDS = 5000;
// This near to a spot of the map the player is "at" it, and this near to
// somebody they are "close by", in metres.
const SPOT_DISTANCE = 12;
const CLOSE_DISTANCE = 15;
const NAMES_IN_NEWS = 3;
// The way back stays this far from the edge of the stage, in pixels.
const WAY_BACK_INSET = { across: 90, top: 80, bottom: 40 };
// People on the maps are counted apart from the ponds (pond-headcount.js).
const HEADCOUNT = {
  topic: "realtime:destinycorridors-explorers",
  field: "map",
  isPlace(id) {
    return mapById(id) !== null;
  },
  words: "exploring here",
};

// These outlive one screen: somebody exploring with a party goes through the light on
// their own, into the player's own screen, and comes back to the party's.
//   isInLight        the next place comes out of white light
//   isFirstFind      it is the secret place, for the first time
//   partyAddress     where the party waits, or null
//   cameFrom         the map whose door (map-doors.js) they have just gone through
const passage = { isInLight: false, isFirstFind: false, partyAddress: null, cameFrom: null };

// Names in a sentence: "Ana", "Ana and Bo", "Ana, Bo and 2 others".
function namesInWords(names) {
  if (names.length === 1) {
    return names[0];
  }
  if (names.length <= NAMES_IN_NEWS) {
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }
  const shown = names.slice(0, NAMES_IN_NEWS - 1);
  return `${shown.join(", ")} and ${names.length - shown.length} others`;
}

// Where a spot is, in the middle of a sentence: "at the church" for "The church",
// "high above it all" for "High above it all".
function spotInWords(name) {
  const lower = name.charAt(0).toLowerCase() + name.slice(1);
  if (lower.startsWith("the ")) {
    return `at ${lower}`;
  }
  return lower;
}

// Where on the stage to point at the map's centre for a player far out: { x, y,
// angle }, or null while the map can be seen. eye is the flight's eye, size the
// stage's { width, height }.
export function wayBackPointer(eye, centre, size) {
  const across = centre[0] - eye.x;
  const up = centre[1] - eye.y;
  const along = centre[2] - eye.z;
  // The centre as the eye sees it: right, up and ahead.
  const right = across * Math.cos(eye.yaw) - along * Math.sin(eye.yaw);
  const level = -across * Math.sin(eye.yaw) - along * Math.cos(eye.yaw);
  const ahead = level * Math.cos(eye.pitch) + up * Math.sin(eye.pitch);
  const above = up * Math.cos(eye.pitch) - level * Math.sin(eye.pitch);
  const halfWidth = size.width / 2;
  const halfHeight = size.height / 2;
  const scale = halfHeight / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  if (ahead > 0) {
    const isInView = Math.abs((right / ahead) * scale) < halfWidth * 0.9 && Math.abs((above / ahead) * scale) < halfHeight * 0.9;
    if (isInView) {
      return null;
    }
  }
  let length = Math.hypot(right, above);
  let toRight = 0;
  let toTop = -1;
  if (length > 0.001) {
    toRight = right / length;
    toTop = above / length;
  }
  // From the middle of the stage towards it, as far as the inset allows.
  const mostAcross = Math.max(10, halfWidth - WAY_BACK_INSET.across);
  let mostDown = Math.max(10, halfHeight - WAY_BACK_INSET.bottom);
  if (toTop > 0) {
    mostDown = Math.max(10, halfHeight - WAY_BACK_INSET.top);
  }
  length = Math.min(mostAcross / Math.max(0.001, Math.abs(toRight)), mostDown / Math.max(0.001, Math.abs(toTop)));
  return {
    x: Math.round(halfWidth + toRight * length),
    y: Math.round(halfHeight - toTop * length),
    angle: Math.round((Math.atan2(toRight, toTop) * 180) / Math.PI),
  };
}

// Mounts Explore into `root`. routeParts is what follows "/games/explore" in the
// address, for example [] or ["nessus"]. isCurrent() (optional) is asked once the
// stylesheets have loaded; when it says false, nothing is drawn and the result is
// null. party (optional) is the party exploring together: { walk, onLobby() },
// where walk is a party-walk.js. The address is then left alone.
// Returns { showRoute(routeParts), destroy() }.
export async function mountExplore(root, { routeParts, isCurrent, party = null }) {
  for (const address of STYLESHEETS) {
    await ensureStylesheet(address);
  }
  // The player went elsewhere meanwhile: `root` belongs to another page now.
  if (typeof isCurrent === "function" && isCurrent() !== true) {
    return null;
  }

  let isDestroyed = false;
  let isFirstRoute = true;
  // Counts up with every page shown, so whatever belongs to an older one stops.
  let visit = 0;
  let currentMapId = null;
  let world = null;
  // The element that world is in. Each has its own, so that a late one being
  // cleared away can't take the next one with it.
  let worldHost = null;
  let stopHearingWorld = null;
  let follower = null;
  // Stops the world being built now, and resolves once the last one is gone.
  let building = null;
  let clearing = Promise.resolve();
  let isStepping = false;
  let hasSteppedIn = false;
  let isResting = false;
  // The device took the 3D view of this map away.
  let isViewLost = false;
  // Whether the player knows that the others can't be reached.
  let hasSaidOffline = false;
  // The chat channels the view has, joined into one text.
  let shownChannels = "";
  let people = [];
  let frameId = null;
  let lastPlaceNews = "";
  let lastPlaceNewsAt = -Infinity;
  let nextLookAt = 0;
  let isFarOut = false;
  // The hidden way of this map (secret-way.js), or null, and how light it is.
  let secretWay = null;
  // The door of this map to another one, or null, and the map one came from.
  let mapDoor = null;
  // The way through the ruin of the old Tower (rooms/tower-two-old-way.js), or null.
  let oldTowerWay = null;
  let cameFrom = null;
  let shownLight = 0;
  let lastTickAt = 0;

  root.innerHTML = `
    <div class="fishing explore">
      <section class="fishing-picker" hidden></section>
      <section class="fishing-pond-screen" hidden></section>
    </div>`;
  const pickerElement = root.querySelector(".fishing-picker");
  const mapElement = root.querySelector(".fishing-pond-screen");

  let walk = null;
  let partyControls = null;
  if (party !== null) {
    walk = party.walk;
    partyControls = {
      isHost: walk.isHost,
      onMap: walk.setMap,
      onLobby: party.onLobby,
    };
  }

  const picker = createPicker(pickerElement);
  const view = createMapView(mapElement, {
    options: exploreOptions,
    party: partyControls,
    getFlight: function getFlownFlight() {
      // Without the 3D view only the spots move the player.
      if (world !== null && !world.isWebGl()) {
        return null;
      }
      return getFlight();
    },
    onScreenshot: takeScreenshot,
    onChat: function onChat(channel, text) {
      return company.say(channel, text);
    },
    onHome: goHome,
    onSecret() {
      goToOtherPlace(SECRET_MAP_ID);
    },
    onSkip() {
      if (world !== null) {
        world.skipRide();
      }
    },
    onSpot: function onSpot(spotId) {
      if (world !== null) {
        world.goToSpot(spotId, isMotionReduced());
      }
    },
    onOption: applyOption,
    onMute: function onMute(id, isMuted) {
      // What they said last doesn't stay over their orb either.
      if (isMuted && world !== null) {
        world.say(id, "");
      }
    },
    onTap: function onTap(across, down) {
      if (world === null) {
        return null;
      }
      return world.personAt(across, down);
    },
    onUse: noticePlayer,
    onStepIn: stepIn,
    onStill: enterWithoutView,
    onBack: goBack,
  });
  const sounds = createExploreSounds(getSettings(), {
    root,
    getWorld: function getWorld() {
      return world;
    },
    onWeatherNews: function onWeatherNews(text) {
      if (hasSteppedIn && typeof text === "string" && text !== "") {
        view.announce(text);
      }
    },
  });
  const headcount = createHeadcount({ onCounts: showCounts }, undefined, HEADCOUNT);
  const company = createCompany({
    onOthers: function onOthers(list) {
      for (const person of people) {
        const isStillHere = list.some((other) => {
          return other.id === person.id;
        });
        if (!isStillHere && follower !== null) {
          follower.forget(person.id);
        }
      }
      people = list;
      showPeople();
      showChannels();
    },
    onMove: function onMove(id, message) {
      if (follower !== null) {
        follower.take(id, message, performance.now());
      }
    },
    onSay: function onSay(channel, id, name, text) {
      if (view.addChat(channel, id, nameOrGuardian(name), text) && world !== null) {
        world.say(id, text);
      }
    },
    onArrive: function onArrive(name) {
      view.showMessage(`${nameOrGuardian(name)} floated in.`);
      buzz();
    },
    onLeave: function onLeave(name) {
      view.showMessage(`${nameOrGuardian(name)} drifted off.`);
    },
    onMap: followParty,
    onState: showCompanyState,
  }, {
    party: walk,
    options: exploreOptions.get(),
    getName: function getName() {
      return getSettings().name;
    },
    getColour: function getColour() {
      return exploreOptions.get().colour;
    },
  });

  function getFlight() {
    if (world === null || !hasSteppedIn) {
      return null;
    }
    return world.flight;
  }

  /* ---------- the others ---------- */

  // Offers the chat channels there are now. The party's comes once the host has
  // answered, and goes with the party. Only when they changed: it draws the menu
  // of channels anew, which somebody may have open.
  function showChannels() {
    const channels = company.channels();
    if (channels.join() !== shownChannels) {
      shownChannels = channels.join();
      view.setChatChannels(channels);
    }
  }

  // Shows who is here, in the list and with their names and orbs.
  function showPeople() {
    view.setPeople(people);
    if (world !== null) {
      world.setOthers(people);
    }
  }

  function showCompanyState(state) {
    showChannels();
    if (state === "offline" && hasSteppedIn && !hasSaidOffline) {
      // Once: it tries again every minute, and each try ends here.
      hasSaidOffline = true;
      view.showMessage("Can't reach the others right now. You can still look around.");
    } else if (state === "here" || state === "alone") {
      hasSaidOffline = false;
    }
    if (state === "resting") {
      isResting = true;
      // Nobody meets them, so they aren't counted.
      headcount.leavePond();
    } else if (isResting && state !== "joining") {
      isResting = false;
      headcount.fishAt(currentMapId);
      if (state !== "offline") {
        view.showMessage("You've been away for a bit. Welcome back.");
      }
    }
  }

  // The player did something, so they aren't away.
  function noticePlayer() {
    if (hasSteppedIn) {
      company.wake();
      // With reduced motion the world only draws when it is told to.
      world.setInput({});
    }
  }

  // How many people are on each map, for the cards and for the map's button.
  function showCounts(countAt, hasFailed) {
    picker.setCounts(countAt, hasFailed);
    if (currentMapId !== null) {
      let count = 1;
      if (countAt !== null) {
        count = Math.max(1, countAt(currentMapId));
      }
      view.setCrowd(count);
    }
  }

  /* ---------- a map: loading, stepping in, leaving ---------- */

  // The quality to draw with: a phone or tablet starts at medium at most.
  function wantedQuality() {
    const quality = graphicsQuality();
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches && (quality === "ultra" || quality === "high")) {
      return "medium";
    }
    return quality;
  }

  // Shows a map: the loading screen first, then the name question, then the
  // world is built behind the loading screen.
  async function openMap(mapId) {
    // A party goes through a door together: wherever it was, it comes from there.
    let before = passage.cameFrom;
    passage.cameFrom = null;
    if (party !== null) {
      before = currentMapId;
    }
    // Somebody whose party went on while they were still loading never stepped in.
    const wasFlying = party === null || hasSteppedIn || isStepping;
    leaveMap();
    cameFrom = before;
    const thisVisit = visit;
    const map = mapById(mapId);
    currentMapId = mapId;
    picker.hide();
    headcount.unwatch();
    view.setMap(mapId);
    view.show();
    secretWay = createSecretWay(mapId);
    mapDoor = createMapDoor(mapId);
    oldTowerWay = createOldTowerWay(mapId);
    let arrivesAt = 0;
    if (passage.isInLight) {
      passage.isInLight = false;
      if (map.isSecret === true) {
        arrivesAt = performance.now() + ARRIVING_MILLISECONDS;
      }
      view.fadeLight();
    }
    if (map.isSecret !== true) {
      // Back among the others or with the party: nobody is waiting any more.
      passage.partyAddress = null;
    }
    if (!isFirstRoute) {
      view.loading.focusTitle();
    }
    if (party === null) {
      const mayGoOn = await askForNameFirst({ text: NAME_TEXT });
      if (thisVisit !== visit) {
        return;
      }
      if (!mayGoOn) {
        goBack();
        return;
      }
    }
    // Music left playing from another game stops now.
    announceGameStart();
    sounds.enter(map);
    view.loading.start();
    await clearing;
    if (thisVisit !== visit) {
      return;
    }
    const stopper = new AbortController();
    const host = makeWorldHost();
    const made = import("./world.js").then((worldModule) => {
      return worldModule.createWorld(host, worldOptions(map, stopper.signal));
    });
    building = { stopper, made };
    let newWorld = null;
    try {
      newWorld = await made;
    } catch (error) {
      console.warn("[explore] the place could not be built", error);
    }
    if (thisVisit !== visit || stopper.signal.aborted) {
      // leaveMap or enterWithoutView clears this one away.
      return;
    }
    building = null;
    if (newWorld === null) {
      view.loading.fail();
      return;
    }
    useWorld(newWorld);
    if (arrivesAt > performance.now()) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, arrivesAt - performance.now());
      });
      if (thisVisit !== visit || hasSteppedIn || isStepping) {
        return;
      }
    }
    if (world.isWebGl()) {
      view.loading.ready();
      if (wasFlying && arrivalFrom(cameFrom, currentMapId) !== null && !hasSteppedIn && !isStepping) {
        // Out of the door: they were flying already, so nobody is asked again.
        stepIn();
      }
    } else {
      view.loading.fail();
    }
  }

  // What a world needs to know when it is made.
  function worldOptions(map, signal) {
    return {
      map,
      quality: wantedQuality(),
      isMotionReduced: isMotionReduced(),
      others: people,
      signal,
      onProgress: function onProgress(share, step) {
        if (!signal.aborted) {
          view.loading.setProgress(share, step);
        }
      },
      // The device took the 3D view away. The map's picture has taken over.
      onLost: function onLost() {
        if (signal.aborted) {
          return;
        }
        isViewLost = true;
        if (hasSteppedIn) {
          showLostView();
        }
      },
    };
  }

  // Only the picture of the map is left: nothing to steer or to photograph.
  function showLostView() {
    view.releaseAll();
    view.setPicture(false);
    view.showMessage("The view gave up on this device. You can still hang out and chat.");
  }

  // An empty element over the whole stage for the next world.
  function makeWorldHost() {
    removeWorldHost();
    worldHost = document.createElement("div");
    worldHost.className = "explore-world";
    view.getSceneHost().append(worldHost);
    return worldHost;
  }

  function removeWorldHost() {
    if (worldHost !== null) {
      worldHost.remove();
      worldHost = null;
    }
  }

  // Takes a new world into use, before the player steps in.
  function useWorld(newWorld) {
    world = newWorld;
    follower = createFollower({ map: mapById(currentMapId) });
    world.setFollower(follower);
    world.setOwnColour(exploreOptions.get().colour);
    world.setNamesShown(exploreOptions.get().areNamesShown);
    world.setWeather(sounds.getWeather());
    stopHearingWorld = world.onState(hearWorld);
    world.resize();
  }

  // "Go in without the view": gives up on the 3D view and takes the plain one.
  async function enterWithoutView() {
    if (isStepping) {
      return;
    }
    if (world === null) {
      const thisVisit = visit;
      const map = mapById(currentMapId);
      isStepping = true;
      stopBuilding();
      await clearing;
      if (thisVisit !== visit) {
        return;
      }
      const host = makeWorldHost();
      let stillWorld = null;
      try {
        const worldModule = await import("./world.js");
        stillWorld = await worldModule.createWorld(host, { ...worldOptions(map, new AbortController().signal), isStill: true });
      } catch (error) {
        console.warn("[explore] the plain view could not start", error);
      }
      if (thisVisit !== visit) {
        if (stillWorld !== null) {
          stillWorld.dispose();
        }
        return;
      }
      isStepping = false;
      if (stillWorld === null) {
        toast("That didn't work. Give it another go.", { kind: "error" });
        return;
      }
      useWorld(stillWorld);
    }
    stepIn();
  }

  // The player goes in: takes a free place among the others, and starts flying.
  async function stepIn() {
    if (isStepping || hasSteppedIn || world === null) {
      return;
    }
    isStepping = true;
    const thisVisit = visit;
    view.loading.joining();
    showChannels();
    // What the player picked, in case it was changed elsewhere.
    company.setCompany(exploreOptions.get().company);
    let seat = null;
    try {
      seat = (await company.enter(currentMapId)).seat;
    } catch (error) {
      console.warn("[explore] the others can't be reached", error);
    }
    if (thisVisit !== visit) {
      return;
    }
    if (Number.isInteger(seat)) {
      world.setSeat(seat);
    } else {
      seat = 0;
    }
    const arrival = arrivalFrom(cameFrom, currentMapId, seat);
    if (arrival !== null) {
      world.arriveAt(arrival);
    }
    isStepping = false;
    hasSteppedIn = true;
    world.stepIn();
    if (document.hidden) {
      world.pause();
    }
    headcount.fishAt(currentMapId);
    view.setReady({ spots: world.spots(), hasPicture: world.isWebGl() && !isViewLost });
    if (isViewLost) {
      showLostView();
    }
    showChannels();
    showPeople();
    sounds.stepIn();
    if (passage.isFirstFind && mapById(currentMapId).isSecret === true) {
      passage.isFirstFind = false;
      view.showMessage(FOUND_TEXT);
    }
    startLoop();
  }

  // Stops the world being built, and makes the next one wait until it is gone.
  function stopBuilding() {
    if (building === null) {
      return;
    }
    const { stopper, made } = building;
    building = null;
    stopper.abort();
    removeWorldHost();
    const before = clearing;
    const cleared = made.then((lateWorld) => {
      if (lateWorld !== null) {
        lateWorld.dispose();
      }
    }).catch(() => {}).then(() => {
      return before;
    });
    const waited = new Promise((resolve) => {
      window.setTimeout(resolve, CLEARING_MILLISECONDS);
    });
    clearing = Promise.race([cleared, waited]);
  }

  // Leaves the map: the others, the sounds and the world, in that order.
  function leaveMap() {
    visit = visit + 1;
    stopLoop();
    stopBuilding();
    if (currentMapId === null) {
      return;
    }
    if (hasSteppedIn || isStepping) {
      company.leave();
    }
    headcount.leavePond();
    sounds.leave();
    if (stopHearingWorld !== null) {
      stopHearingWorld();
      stopHearingWorld = null;
    }
    if (world !== null) {
      world.dispose();
      world = null;
    }
    removeWorldHost();
    follower = null;
    people = [];
    currentMapId = null;
    isStepping = false;
    hasSteppedIn = false;
    isResting = false;
    isViewLost = false;
    hasSaidOffline = false;
    isFarOut = false;
    lastPlaceNews = "";
    secretWay = null;
    mapDoor = null;
    oldTowerWay = null;
    cameFrom = null;
    shownLight = 0;
    view.setLight(0);
    view.hide();
  }

  /* ---------- while flying ---------- */

  function hearWorld(name) {
    if (!hasSteppedIn) {
      return;
    }
    if (name === "water-in" || name === "water-out") {
      sounds.splash();
      if (name === "water-in") {
        buzz();
      }
    }
  }

  // Runs once a frame, beside the world's own loop: tells the others where the
  // player is, and looks round a few times a second.
  function tick(now) {
    frameId = window.requestAnimationFrame(tick);
    const flight = getFlight();
    const seconds = Math.min(Math.max(now - lastTickAt, 0) / 1000, 0.1);
    lastTickAt = now;
    if (flight === null) {
      return;
    }
    if (secretWay !== null && world.isWebGl() && !isViewLost && feelSecretWay(flight, seconds)) {
      return;
    }
    if (mapDoor !== null && world.isWebGl() && !isViewLost && feelMapDoor(flight)) {
      return;
    }
    if (oldTowerWay !== null && world.isWebGl() && !isViewLost && feelOldTowerWay(flight, seconds)) {
      return;
    }
    tellPlace(flight.isMoving);
    view.setRiding(world.isRiding());
    if (now >= nextLookAt) {
      nextLookAt = now + 100;
      sounds.listen();
      lookForWayBack(flight);
      describePlace(flight, now);
    }
  }

  // Draws the orb on and fills the view with light, as a gathering light says.
  function followLight(flight, feeling) {
    flight.place.x += feeling.moveX;
    flight.place.y += feeling.moveY;
    flight.place.z += feeling.moveZ;
    if (feeling.share !== shownLight) {
      shownLight = feeling.share;
      view.setLight(shownLight);
    }
  }

  // Close to the hidden way the light gathers round the orb and draws it on, until
  // it goes through. Returns whether it just did: this map is gone then.
  function feelSecretWay(flight, seconds) {
    const feeling = secretWay.feel(flight.place, seconds, isMotionReduced());
    followLight(flight, feeling);
    if (!feeling.isThrough) {
      return false;
    }
    goThroughLight(secretWay.to);
    return true;
  }

  // At a door to another map: says where it leads, and goes there. Returns whether
  // it just did: this map is gone then. A party stays together, so there only its
  // host opens the door, for everybody.
  function feelMapDoor(flight) {
    // A glide to a spot of the list may cross the doorway without meaning to.
    if (flight.isGliding()) {
      return false;
    }
    const felt = mapDoor.feel(flight.place, world.area);
    if (felt !== "near" && felt !== "through") {
      return false;
    }
    if (party !== null && !partyControls.isHost && walk.isOver()) {
      view.showMessage("Your party's over, so this door stays shut. Open Explore on your own to go through.");
      return false;
    }
    if (felt === "near") {
      view.showMessage(mapDoor.hint);
      return false;
    }
    if (party !== null) {
      if (partyControls.isHost) {
        partyControls.onMap(mapDoor.to);
        return true;
      }
      view.showMessage("Only your party's host can open this door. You'll all go through together.");
      return false;
    }
    view.releaseAll();
    passage.cameFrom = currentMapId;
    navigate(`${PICKER_ADDRESS}/${mapDoor.to}`);
    return true;
  }

  // Close to the ruin of the old Tower the same light takes the orb to the old Tower
  // itself. Returns whether it just did: this map is gone then. A party stays together
  // here as at a door: its host takes everybody along.
  function feelOldTowerWay(flight, seconds) {
    const isShut = party !== null && !partyControls.isHost;
    const feeling = oldTowerWay.feel(flight.place, seconds, { isReduced: isMotionReduced(), isGliding: flight.isGliding(), isShut });
    followLight(flight, feeling);
    if (feeling.isNear) {
      let text = oldTowerWay.hint;
      if (isShut && walk.isOver()) {
        text = "That's the old Tower. Your party's over, so open Explore on your own to step inside.";
      } else if (isShut) {
        text = "That's the old Tower. Only your party's host can take you inside, and you'll all go together.";
      }
      view.showMessage(text);
    }
    if (!feeling.isThrough) {
      return false;
    }
    const goal = oldTowerWay.to;
    if (party !== null) {
      // If the party can't go now, the light fades and one can come again.
      oldTowerWay = createOldTowerWay(currentMapId);
      partyControls.onMap(goal);
      return true;
    }
    goThroughLight(goal);
    return true;
  }

  // Through a gathered light, to the place at its other end.
  function goThroughLight(mapId) {
    buzz();
    passage.isInLight = true;
    goToOtherPlace(mapId);
  }

  // To the secret place, or from there back home. Only this player goes: a party
  // stays where it is, and is there again on the way home.
  function goToOtherPlace(mapId) {
    view.releaseAll();
    if (mapId === SECRET_MAP_ID) {
      passage.isFirstFind = !exploreOptions.get().hasFoundSecret;
      exploreOptions.set({ hasFoundSecret: true });
      if (party !== null) {
        passage.partyAddress = window.location.pathname + window.location.search;
      }
    }
    let address = `${PICKER_ADDRESS}/${mapId}`;
    if (mapId !== SECRET_MAP_ID && passage.partyAddress !== null) {
      address = passage.partyAddress;
      passage.partyAddress = null;
    }
    navigate(address);
  }

  function startLoop() {
    if (frameId === null) {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  // Tells the others where the player is. The world knows which hall that is in.
  function tellPlace(isMoving) {
    const { x, y, z } = world.flight.place;
    company.move({ x, y, z, area: world.area, isMoving });
  }

  // Far out, a small sign shows where the map is.
  function lookForWayBack(flight) {
    const map = mapById(currentMapId);
    const isNowFarOut = flight.gap > map.reach * WAY_BACK_REACHES;
    if (isNowFarOut && !isFarOut) {
      if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
        view.showMessage("You're a long way out. The home button takes you back.");
      } else {
        view.showMessage("You're a long way out. R takes you back.");
      }
    }
    isFarOut = isNowFarOut;
    if (isFarOut) {
      view.setWayBack(wayBackPointer(flight.eye, map.centre, view.getSize()));
    } else {
      view.setWayBack(null);
    }
  }

  // Puts the player's surroundings into words for a screen reader, when they
  // have changed and the player has come to rest.
  function describePlace(flight, now) {
    if (flight.isMoving || world.isRiding() || now - lastPlaceNewsAt < PLACE_NEWS_MILLISECONDS) {
      return;
    }
    const sentences = [];
    let nearestSpot = null;
    let nearestDistance = SPOT_DISTANCE;
    for (const spot of world.spots()) {
      const distance = Math.hypot(spot.at[0] - flight.place.x, spot.at[1] - flight.place.y, spot.at[2] - flight.place.z);
      if (distance < nearestDistance) {
        nearestSpot = spot;
        nearestDistance = distance;
      }
    }
    if (nearestSpot !== null) {
      sentences.push(`You're ${spotInWords(nearestSpot.name)}.`);
    }
    const closeNames = [];
    for (const { id, distance } of world.nearby()) {
      const person = people.find((candidate) => {
        return candidate.id === id;
      });
      if (person !== undefined && distance < CLOSE_DISTANCE) {
        closeNames.push(nameOrGuardian(person.name));
      }
    }
    if (closeNames.length === 1) {
      sentences.push(`${closeNames[0]} is close by.`);
    } else if (closeNames.length > 1) {
      // By name, so that two orbs swapping places isn't news.
      closeNames.sort();
      sentences.push(`${namesInWords(closeNames)} are close by.`);
    }
    const news = sentences.join(" ");
    if (news !== lastPlaceNews) {
      lastPlaceNews = news;
      if (news !== "") {
        lastPlaceNewsAt = now;
        view.announce(news);
      }
    }
  }

  function goHome() {
    if (world === null || !hasSteppedIn) {
      return;
    }
    const map = mapById(currentMapId);
    const start = map.starts[0];
    if (world.area === start.area && world.isWebGl()) {
      world.flight.goTo(start, isMotionReduced());
      world.setInput({});
      return;
    }
    // From another hall only a spot leads through the door, and without the 3D
    // view only a spot leads anywhere.
    const spot = map.spots.find((candidate) => {
      return candidate.area === start.area;
    });
    world.goToSpot(spot.id, isMotionReduced());
  }

  // What a screenshot says about this moment (js/fishing/screenshot.js).
  function screenshotDetails() {
    const map = mapById(currentMapId);
    const weather = sounds.getWeather();
    let weatherWords = undefined;
    if (weather !== null) {
      const kind = weather.currentState().catchWeather;
      if (kind !== "clear") {
        weatherWords = firstWeatherText(kind, map.sceneId);
      }
    }
    return { playerName: getSettings().name, pondName: map.name, place: map.place, weather: weatherWords, fishCount: 0, date: new Date() };
  }

  // Saves a big picture of what the player sees, without buttons or names.
  async function takeScreenshot() {
    const thisVisit = visit;
    if (world === null || !hasSteppedIn) {
      return;
    }
    try {
      await saveScreenshot(world, screenshotDetails);
      if (thisVisit === visit) {
        view.showMessage("Saved your screenshot.");
      }
    } catch (error) {
      if (thisVisit !== visit) {
        // The player left before it was taken.
        return;
      }
      console.warn("[explore] the screenshot failed", error);
      view.showMessage("That screenshot didn't work. Try again?");
    }
  }

  // An option was changed, in the menu or in another tab.
  function applyOption(id) {
    const saved = exploreOptions.get();
    if (id === "company") {
      company.setCompany(saved.company);
      showChannels();
    } else if (id === "colour") {
      company.setColour(saved.colour);
      if (world !== null) {
        world.setOwnColour(saved.colour);
      }
    } else if (id === "names" && world !== null) {
      world.setNamesShown(saved.areNamesShown);
    }
  }

  /* ---------- the pages ---------- */

  function goBack() {
    navigate(PICKER_ADDRESS);
  }

  function showPicker() {
    leaveMap();
    view.hide();
    passage.isInLight = false;
    passage.partyAddress = null;
    picker.show();
    headcount.watch();
    if (!isFirstRoute) {
      picker.focusTitle();
    }
  }

  // Draws whatever the address after /games/explore asks for.
  function showRoute(newRouteParts) {
    if (isDestroyed || party !== null) {
      return;
    }
    let mapId = "";
    if (newRouteParts.length > 0) {
      mapId = newRouteParts[0];
    }
    const isOpen = mapsToShow(exploreOptions.get().hasFoundSecret).some((map) => {
      return map.id === mapId;
    });
    if (isOpen) {
      if (mapId !== currentMapId) {
        openMap(mapId);
      }
    } else if (mapId === "") {
      showPicker();
    } else {
      const unknown = mapById(mapId);
      // The address of the secret place says nothing about it.
      if (unknown === null || unknown.isSecret !== true) {
        toast("That place isn't open yet.");
      }
      navigate(PICKER_ADDRESS, { replace: true });
      return;
    }
    isFirstRoute = false;
  }

  // Party: shows the map the party is on while it can be seen, and puts it away
  // while it can't (the lobby is open). The walk itself goes on.
  function followParty() {
    if (isDestroyed || party === null) {
      return;
    }
    let wantedMapId = null;
    if (root.closest("[hidden]") === null) {
      wantedMapId = walk.mapId();
    }
    if (wantedMapId === currentMapId) {
      return;
    }
    if (wantedMapId === null) {
      leaveMap();
      return;
    }
    const hadMap = currentMapId !== null;
    openMap(wantedMapId);
    if (hadMap) {
      toast(`Your party's off to ${mapById(wantedMapId).sentenceName}.`);
    }
  }

  /* ---------- the page around it ---------- */

  const stopFollowingSettings = onSettingsChange(function onSettings(settings, previous) {
    sounds.update(settings);
    if (world !== null && settings.graphics_quality !== previous.graphics_quality) {
      world.setQuality(wantedQuality());
    }
    if (world !== null && settings.moving_background !== previous.moving_background) {
      world.setMotionReduced(isMotionReduced());
    }
    if (settings.name !== previous.name) {
      company.setName();
    }
  });
  const stopFollowingOptions = exploreOptions.onChangedElsewhere(function onOptions() {
    picker.refreshOptions();
    view.drawOptions();
    for (const id of ["company", "colour", "names"]) {
      applyOption(id);
    }
  });
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function handleMotion() {
    if (world !== null) {
      world.setMotionReduced(isMotionReduced());
    }
  }
  motionQuery.addEventListener("change", handleMotion);

  // The stage changed size, or the picture in it would be stretched.
  const sizeObserver = new ResizeObserver(function onSize() {
    if (world !== null) {
      world.resize();
    }
  });
  sizeObserver.observe(view.getSceneHost());

  // The tab was hidden or shown: the picture and the water rest while hidden,
  // the music plays on.
  function handleVisibility() {
    if (!document.hidden) {
      headcount.wake();
    }
    if (currentMapId === null) {
      return;
    }
    sounds.setHidden(document.hidden);
    if (world === null || !hasSteppedIn) {
      return;
    }
    if (document.hidden) {
      // No more frames from now on: the others see the orb stop here.
      view.releaseAll();
      tellPlace(false);
      world.pause();
    } else {
      world.resume();
      company.wake();
    }
  }
  document.addEventListener("visibilitychange", handleVisibility);

  // The page goes away: says goodbye to the others, and stops counting.
  function handlePageHide() {
    if (hasSteppedIn) {
      company.leave();
    }
    headcount.leavePond();
    headcount.close();
  }
  // The browser may bring it back as it was.
  function handlePageShow(event) {
    if (!event.persisted) {
      return;
    }
    if (hasSteppedIn) {
      company.enter(currentMapId);
      headcount.fishAt(currentMapId);
    }
    if (picker.isShown()) {
      headcount.watch();
    }
  }
  window.addEventListener("pagehide", handlePageHide);
  window.addEventListener("pageshow", handlePageShow);

  // The whole games view was hidden (another tab of the site), or the party went
  // to the lobby: the world is let go. Showing the view again calls showRoute; a
  // party's map comes back by itself.
  const hiddenObserver = new MutationObserver(function onHidden() {
    if (isDestroyed) {
      return;
    }
    if (party !== null) {
      followParty();
    } else if (root.hidden) {
      leaveMap();
      picker.hide();
      headcount.unwatch();
    }
  });
  if (party === null) {
    hiddenObserver.observe(root, { attributes: true, attributeFilter: ["hidden"] });
  } else {
    for (let ancestor = root; ancestor !== null; ancestor = ancestor.parentElement) {
      hiddenObserver.observe(ancestor, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  const stopBuzzing = buzzOnClicks(root);

  // Takes the whole page down.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    leaveMap();
    isDestroyed = true;
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("pagehide", handlePageHide);
    window.removeEventListener("pageshow", handlePageShow);
    motionQuery.removeEventListener("change", handleMotion);
    hiddenObserver.disconnect();
    sizeObserver.disconnect();
    stopFollowingSettings();
    stopFollowingOptions();
    stopBuzzing();
    company.close();
    headcount.close();
    sounds.dispose();
    view.destroy();
    picker.destroy();
    releasePictures(root);
    root.innerHTML = "";
  }

  if (party === null) {
    showRoute(routeParts);
  } else {
    followParty();
  }

  return { showRoute, destroy };
}
