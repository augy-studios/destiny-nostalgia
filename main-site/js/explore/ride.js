// Explore: rides from one hall of a room to another, such as the pods of Clarity
// Control. A door whose place in rooms/ has a `ride` doesn't go dark: the orb sits
// in something that moves, and gets out by itself on the other side.
//
// The room draws the ride (explorerTools.ride, see rooms/atraks-ride.js):
//   start(ride)           begins the one that doorAt() gave
//   move(delta, isReduced)   "riding", "arrived" once when the orb has to be moved
//                         on to the other side, or "over"
//   seat()                where the orb is taken to: { at, yaw, pitch }
//   keepIn(place)         holds it in there
//   placeAfter(place)     where it is on the other side
//   shake()               how far the eye trembles: [x, y, z]
//   heard()               what is heard (ride-sounds.js)
// While it lasts the rider is in an area of their own (`ride.area`), so nobody else
// sees an orb hang about in an empty shaft.

// The turn towards the window takes at least this long (seconds).
const TURN_SECONDS = 1.5;

// parts:
//   show          the ride of the room, as above
//   doorAt(area, place)   as in room-world.js
//   camera        the camera of the scene
//   getFlight()   the flight of the orb
//   setArea(area) puts the player into another area
// Returns { isOn, watch(area), move(delta, isReduced), stop(), way }.
export function createRides({ show, doorAt, camera, getFlight, setArea }) {
  // The door the ride began at, or null when there is none.
  let door = null;
  // After a ride the orb is still inside the door it came out of. It has to leave
  // that before the next one begins.
  let isLeaving = false;

  function keepIn(place) {
    show.keepIn(place);
  }

  // Begins a ride when the orb is in a door that has one. Returns whether it did.
  function watch(area) {
    const flight = getFlight();
    const found = doorAt(area, flight.place);
    if (found === null) {
      isLeaving = false;
      return false;
    }
    if (isLeaving || found.ride === undefined) {
      return false;
    }
    door = found;
    show.start(door.ride);
    setArea(door.ride.area);
    flight.goTo(show.seat(), false, TURN_SECONDS);
    flight.keepIn = keepIn;
    return true;
  }

  // Puts the orb where it is on the other side, looking the same way in there.
  function carryOver() {
    const flight = getFlight();
    const { eye, place } = flight;
    const height = eye.y - place.y;
    const { x, y, z } = show.placeAfter(place);
    flight.goTo({ at: [x, y, z], yaw: eye.yaw + Math.PI, pitch: eye.pitch }, true);
    eye.y = y + height;
  }

  // Lets go of the orb.
  function letGo() {
    getFlight().keepIn = null;
    door = null;
  }

  // Moves a ride on by one picture. The camera was placed before this.
  function move(delta, isReduced) {
    const flight = getFlight();
    const answer = show.move(delta, isReduced);
    if (answer === "arrived") {
      carryOver();
    }
    const { eye } = flight;
    let trembling = [0, 0, 0];
    if (!isReduced) {
      trembling = show.shake();
    }
    camera.position.set(eye.x + trembling[0], eye.y + trembling[1], eye.z + trembling[2]);
    camera.rotation.set(eye.pitch, eye.yaw, 0);
    if (answer === "over") {
      const { area, at, yaw, pitch } = door;
      letGo();
      isLeaving = true;
      setArea(area);
      flight.goTo({ at, yaw, pitch }, isReduced);
    }
  }

  return {
    get isOn() {
      return door !== null;
    },
    // Where the ride goes, for whoever skips it: { area, at, yaw, pitch }.
    get way() {
      return door;
    },
    // What is heard of it now, or null.
    heard() {
      if (door === null) {
        return null;
      }
      return show.heard();
    },
    watch,
    move,
    // Ends a ride at once. The caller takes the orb somewhere else.
    stop() {
      if (door !== null) {
        letGo();
        isLeaving = true;
      }
    },
  };
}
