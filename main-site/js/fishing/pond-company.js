// Everybody whose rods this player sees at a pond: their party
// (party-shore.js), and, when they want that, whoever else is there
// (live-pond.js). It puts the two together: the party's places come first,
// strangers get what is left, and somebody of the party who is also among the
// strangers is seen once.

import { createLivePond } from "./live-pond.js";
import { lowestFreePlace, placeX, SHORE_PLACES } from "./shore-places.js";

// callbacks:
//   onPlace(place)          this player's place on the shore (0 is the middle)
//   onOthers(others)        [{ id, place, bobber, hasJustCome }]
//   onMoment(id, message, name)   somebody did something (live-pond.js); name
//                           is who, or null when they have none
// options:
//   party         the party's shore, or null
//   company       "everyone" or "party" to start with
//   getName()     this player's name for strangers, or null
//   makeLive(callbacks)     for tests
// Returns { arrive(pondId), leave(), setCompany(company), tell(kind, details),
// wake(), dispose() }.
export function createPondCompany(callbacks, { party, company, getName, makeLive = createLivePond }) {
  let choice = company;
  let pondId = null;
  // Among the strangers: this player's place, and the others there.
  let livePlace = 0;
  let strangers = [];
  // The party's state (party-shore.js), or null without one.
  let partyState = null;
  let toldPlace = null;
  // Where strangers are shown while there is a party, by id.
  const shownPlaces = new Map();

  function isWithParty() {
    return party !== null && partyState !== null && partyState.place !== null;
  }

  // Moves a cast along the shore by as much as its place was moved.
  function movedBobber(bobber, fromPlace, toPlace) {
    if (bobber === null) {
      return null;
    }
    return { x: bobber.x + placeX(toPlace) - placeX(fromPlace), z: bobber.z };
  }

  // Gives each stranger one of the places the party leaves free.
  function placeStrangers() {
    const partyIds = new Set();
    const taken = new Set([partyState.place]);
    for (const person of partyState.others) {
      partyIds.add(person.liveId);
      taken.add(person.place);
    }
    const guests = strangers.filter((stranger) => {
      return !partyIds.has(stranger.id);
    });
    const kept = new Map();
    for (const stranger of guests) {
      const place = shownPlaces.get(stranger.id);
      if (place !== undefined && !taken.has(place)) {
        kept.set(stranger.id, place);
        taken.add(place);
      }
    }
    for (const stranger of guests) {
      const place = lowestFreePlace(taken, SHORE_PLACES);
      if (!kept.has(stranger.id) && place !== null) {
        kept.set(stranger.id, place);
        taken.add(place);
      }
    }
    shownPlaces.clear();
    for (const [id, place] of kept) {
      shownPlaces.set(id, place);
    }
  }

  // Tells the screen where this player stands and who else is there.
  function report() {
    if (pondId === null) {
      return;
    }
    let place = livePlace;
    let others = strangers;
    if (isWithParty()) {
      place = partyState.place;
      placeStrangers();
      others = partyState.others.map((person) => {
        return { id: `party:${person.pid}`, place: person.place, bobber: person.bobber, hasJustCome: person.hasJustCome };
      });
      for (const stranger of strangers) {
        const shownPlace = shownPlaces.get(stranger.id);
        if (shownPlace !== undefined) {
          others.push({ ...stranger, place: shownPlace, bobber: movedBobber(stranger.bobber, stranger.place, shownPlace) });
        }
      }
    }
    if (place !== toldPlace) {
      toldPlace = place;
      callbacks.onPlace(place);
    }
    callbacks.onOthers(others);
  }

  const live = makeLive({
    onPlace(place) {
      livePlace = place;
      report();
    },
    onOthers(others) {
      strangers = others;
      report();
    },
    onMoment(id, message) {
      if (!isWithParty()) {
        callbacks.onMoment(id, message, message.name);
        return;
      }
      const shownPlace = shownPlaces.get(id);
      const stranger = strangers.find((candidate) => {
        return candidate.id === id;
      });
      if (shownPlace === undefined || stranger === undefined) {
        return;
      }
      if (message.kind === "cast") {
        callbacks.onMoment(id, { ...message, ...movedBobber(message, stranger.place, shownPlace) }, null);
        return;
      }
      callbacks.onMoment(id, message, message.name);
    },
  });

  // Joins or leaves the strangers, as chosen, and tells the party.
  function applyChoice() {
    if (pondId === null) {
      return;
    }
    let liveId = "";
    if (choice === "everyone") {
      live.join(pondId);
      liveId = live.getId();
    } else {
      live.leave();
      strangers = [];
    }
    if (party !== null) {
      party.arrive(liveId);
    }
  }

  if (party !== null) {
    party.listen({
      onChange(state) {
        partyState = state;
        report();
      },
      onAction(pid, action) {
        if (pondId === null || !isWithParty()) {
          return;
        }
        const person = partyState.others.find((candidate) => {
          return candidate.pid === pid;
        });
        if (person !== undefined) {
          callbacks.onMoment(`party:${pid}`, action, person.name);
        }
      },
    });
  }

  function leave() {
    pondId = null;
    live.leave();
    strangers = [];
    livePlace = 0;
    toldPlace = null;
    shownPlaces.clear();
    if (party !== null) {
      party.leave();
    }
    callbacks.onOthers([]);
  }

  return {
    // This player is at a pond, ready to fish.
    arrive(newPondId) {
      if (pondId !== newPondId) {
        toldPlace = null;
      }
      pondId = newPondId;
      applyChoice();
      report();
    },
    leave,
    // Whose rods to see from now on.
    setCompany(newChoice) {
      if (newChoice !== choice) {
        choice = newChoice;
        applyChoice();
        report();
      }
    },
    // This player did something (live-pond.js's tell).
    tell(kind, details) {
      if (pondId === null) {
        return;
      }
      if (party !== null) {
        party.tell(kind, details);
      }
      if (choice !== "everyone") {
        return;
      }
      const forStrangers = { ...details };
      if (kind === "cast" && isWithParty()) {
        Object.assign(forStrangers, movedBobber(details, partyState.place, livePlace));
      }
      if (kind === "land") {
        forStrangers.name = getName();
      }
      live.tell(kind, forStrangers);
    },
    // The player looks at the page again.
    wake() {
      live.wake();
    },
    dispose() {
      leave();
      live.dispose();
    },
  };
}
