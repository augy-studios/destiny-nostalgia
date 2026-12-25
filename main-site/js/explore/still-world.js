// The world without 3D: a picture of the map and its spots as buttons. Your
// place is still a real one, so the others see your orb move when you pick a
// spot. No Three.js here.
import { createFlight } from "./flight.js";
import { mapPicture } from "./places.js";

// Nothing is known about the ground here, so nothing holds the orb.
const NO_GROUND = { height: 0, kind: "none" };

// Escapes text for HTML.
function escapeHtml(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// The picture and the buttons.
function stillHtml(map) {
  const buttons = map.spots.map((spot) => {
    return `<button type="button" class="btn btn-secondary btn-small" data-spot="${escapeHtml(spot.id)}" aria-pressed="false">${escapeHtml(spot.name)}</button>`;
  });
  return `
    <div class="explore-still">
      <img class="explore-still-picture" src="${mapPicture(map)}" alt="" />
      <div class="explore-still-spots" role="group" aria-label="Places to go">${buttons.join("")}</div>
      <p class="explore-still-note" role="status">You're here, just without the 3D view. Pick a spot to float to, and chat as usual.</p>
    </div>`;
}

// Builds the still world of `map` in `host`. The same methods as the 3D world
// (world.js); the ones about pictures do nothing.
export function createStillWorld(host, { map }) {
  host.insertAdjacentHTML("beforeend", stillHtml(map));
  const element = host.querySelector(".explore-still");
  const picture = element.querySelector(".explore-still-picture");
  const note = element.querySelector(".explore-still-note");
  const flight = createFlight({
    start: map.starts[0],
    map,
    groundAt() {
      return NO_GROUND;
    },
  });
  const listeners = new Set();
  const state = { area: map.starts[0].area, isIn: false, follower: null, others: [] };

  // A missing picture leaves the plain background.
  picture.addEventListener("error", function onMissing() {
    picture.hidden = true;
  });

  // Tells the screen that something changed.
  function tell(change) {
    for (const listener of [...listeners]) {
      listener(change);
    }
  }

  // Goes to a spot at once.
  function goToSpot(id) {
    const spot = map.spots.find((candidate) => {
      return candidate.id === id;
    });
    if (spot === undefined) {
      return;
    }
    flight.goTo(spot, true);
    for (const button of element.querySelectorAll("[data-spot]")) {
      button.setAttribute("aria-pressed", String(button.dataset.spot === id));
    }
    note.textContent = `You're here now: ${spot.name}.`;
    if (state.area !== spot.area) {
      state.area = spot.area;
      tell("area");
    }
  }

  element.addEventListener("click", function onPick(event) {
    const button = event.target.closest("[data-spot]");
    if (button !== null) {
      goToSpot(button.dataset.spot);
    }
  });

  // Everybody in the same hall, nearest first.
  function nearby() {
    const list = [];
    if (state.follower === null) {
      return list;
    }
    for (const person of state.others) {
      const spot = state.follower.at(person.id, performance.now());
      if (person.isHere !== false && spot !== null && spot !== undefined && spot.area === state.area) {
        list.push({ id: person.id, distance: Math.hypot(spot.x - flight.place.x, spot.y - flight.place.y, spot.z - flight.place.z) });
      }
    }
    list.sort((one, two) => {
      return one.distance - two.distance;
    });
    return list;
  }

  // For the methods that have nothing to do here.
  function doNothing() {}

  return {
    flight,
    isWebGl() {
      return false;
    },
    get area() {
      return state.area;
    },
    // Flying is off: only the spots move you.
    setInput: doNothing,
    setSeat(number) {
      if (!state.isIn && map.starts[number] !== undefined) {
        flight.goTo(map.starts[number], true);
      }
    },
    arriveAt(target) {
      if (!state.isIn) {
        state.area = target.area;
        flight.goTo(target, true);
      }
    },
    stepIn() {
      state.isIn = true;
    },
    setOthers(list) {
      state.others = list;
    },
    setFollower(follower) {
      state.follower = follower;
    },
    say: doNothing,
    setOwnColour: doNothing,
    setNamesShown: doNothing,
    spots() {
      return map.spots;
    },
    goToSpot,
    isRiding() {
      return false;
    },
    skipRide: doNothing,
    nearby,
    personAt() {
      return null;
    },
    ripple: doNothing,
    setWeather: doNothing,
    setQuality: doNothing,
    setMotionReduced: doNothing,
    resize: doNothing,
    capture() {
      return null;
    },
    pause: doNothing,
    resume: doNothing,
    onState(listener) {
      listeners.add(listener);
      return function stopListening() {
        listeners.delete(listener);
      };
    },
    getStats() {
      return { fps: 0, quality: "still", renderScale: 1, triangles: 0, drawCalls: 0, textures: 0, x: flight.place.x, y: flight.place.y, z: flight.place.z };
    },
    dispose() {
      listeners.clear();
      element.remove();
    },
  };
}
