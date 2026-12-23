// Everybody whose rods this player sees at a pond: their party
// (party-shore.js), and, when they want that, whoever else is there
// (live-pond.js). It puts the two together: the party's places come first,
// strangers get what is left, and somebody of the party who is also among the
// strangers is seen once.

import { createLivePond } from "./live-pond.js";
import { lowestFreePlace, placeX, SHORE_PLACES } from "./shore-places.js";

// Somebody who was here this short a while ago hasn't just arrived: they looked
// at the lobby, or lost their connection.
const SHORT_AWAY_MILLISECONDS = 60000;

// callbacks:
//   onPlace(place)          this player's place on the shore (0 is the middle)
//   onOthers(others)        [{ id, place, bobber, hasJustCome }]
//   onArrival(name)         somebody new came to the pond; name is null when they
//                           have none
//   onMoment(id, message, name)   somebody did something (live-pond.js); name
//                           is who, or null when they have none
//   onSay(channel, id, name, text)   somebody said something on the "local" or
//                           "party" channel (chat.js)
//   onChannels(channels)    the chat channels this player has now: "party",
//                           then "local", which goes with seeing people from
//                           outside the party
// options:
//   party         the party's shore, or null
//   company       "everyone" or "party" to start with
//   getName()     this player's name for strangers, or null
//   makeLive(callbacks), now()   for tests
// Returns { arrive(pondId), leave(), setCompany(company), tell(kind, details),
// say(channel, text), wake(), dispose() }.
export function createPondCompany(callbacks, { party, company, getName, makeLive = createLivePond, now = () => { return performance.now(); } }) {
  let choice = company;
  let pondId = null;
  // Among the strangers: this player's place, and the others there.
  let livePlace = 0;
  let strangers = [];
  // The party's state (party-shore.js), or null without one.
  let partyState = null;
  let toldPlace = null;
  // The channels the screen was last told about, joined.
  let toldChannels = "";
  // Where strangers are shown while there is a party, by id.
  const shownPlaces = new Map();
  // Everybody on the screen now, by id, and when each one was last seen here.
  let shownIds = [];
  const lastSeen = new Map();

  // Tells the screen when the chat channels change.
  function reportChannels() {
    const channels = [];
    if (party !== null && party.hasChat()) {
      channels.push("party");
    }
    if (choice === "everyone") {
      channels.push("local");
    }
    if (channels.join() !== toldChannels) {
      toldChannels = channels.join();
      callbacks.onChannels(channels);
    }
  }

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

  // Tells the screen about whoever has just come.
  function announce(others) {
    for (const other of others) {
      const seenAt = lastSeen.get(other.id);
      lastSeen.set(other.id, now());
      if (other.hasJustCome && (seenAt === undefined || now() - seenAt > SHORT_AWAY_MILLISECONDS)) {
        callbacks.onArrival(other.name);
      }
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
        return { id: `party:${person.pid}`, name: person.name, place: person.place, bobber: person.bobber, hasJustCome: person.hasJustCome };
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
    // Those who are still here were seen until now.
    for (const id of shownIds) {
      lastSeen.set(id, now());
    }
    shownIds = others.map((other) => {
      return other.id;
    });
    callbacks.onOthers(others);
    announce(others);
  }

  const live = makeLive({
    getName,
    onSay(id, name, text) {
      callbacks.onSay("local", id, name, text);
    },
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
        reportChannels();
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
      onSay(pid, name, text) {
        // Also on the way to another pond.
        callbacks.onSay("party", `party:${pid}`, name, text);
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
    shownIds = [];
    lastSeen.clear();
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
      // Every time: the screen may be a new one.
      toldChannels = "";
      reportChannels();
    },
    leave,
    // Whose rods to see from now on.
    setCompany(newChoice) {
      if (newChoice !== choice) {
        choice = newChoice;
        applyChoice();
        report();
        reportChannels();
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
    // Says something. Returns "sent", "alone" (nobody is there to read it) or
    // "offline".
    say(channel, text) {
      if (channel === "party" && party !== null) {
        return party.say(text);
      }
      let readers = null;
      if (pondId !== null) {
        readers = live.say(text);
      }
      if (readers === null) {
        return "offline";
      }
      if (readers === 0) {
        return "alone";
      }
      return "sent";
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
