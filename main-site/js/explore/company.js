// Everybody this player sees on a map: their party (party-walk.js) and, when
// they want that, whoever else is there (live-map.js). It puts the two
// together, so somebody of the party who is also among the strangers is seen
// once, as party; decides when to rest; and gives the screen one simple list.
//
// Ids: "party:<pid>" for the party, the id of the visit for strangers.

import { createChatLimiter } from "../fishing/chat.js";
import { repeatSteadily } from "../fishing/steady-timer.js";
import { isJump } from "./explore-wire.js";
import { FIRST_COLOUR, goGapFor, HIDDEN_MINUTES, IDLE_MINUTES, JOIN_WAIT_MILLISECONDS, PARTY_GO_MILLISECONDS, STARTS_PER_MAP } from "./limits.js";
import { createLiveMap } from "./live-map.js";
import { mapById } from "./places.js";

const IDLE_MILLISECONDS = IDLE_MINUTES * 60000;
const HIDDEN_MILLISECONDS = HIDDEN_MINUTES * 60000;
const IDLE_CHECK_MILLISECONDS = 30000;
// The connection is only looked after when the player was away this long:
// wake() is called on every key and tap.
const AWAY_MILLISECONDS = 10000;
// Somebody of the party who was here this short a while ago hasn't just
// arrived: they looked at the lobby, or lost their connection.
const SHORT_AWAY_MILLISECONDS = 60000;
// "Ana floated in" for strangers, at most this often in ten seconds.
const NEWS_MOST = 4;

// callbacks:
//   onOthers(list)          [{ id, name, colour, isParty, isHere }]. The chat
//                           channels can have changed too: see channels()
//   onMove(id, message)     where somebody goes, for follow.js. Everybody new
//                           in the list gets one right after onOthers
//   onSay(channel, id, name, text)
//   onArrive(name, isParty), onLeave(name, isParty)   name can be null
//   onMap(mapId)            the party's host took everybody somewhere; call
//                           enter(mapId) once this player has stepped in there
//   onState(state)          "joining", "here", "alone", "offline" or "resting"
// options:
//   party         party-walk.js's, or null
//   options       { company }, or an object whose get() gives that
//   getName()     this player's name for strangers, or null
//   getColour()   this player's colour, 0 to 6. Asked again at every enter(): it is
//                 mostly picked before that, on the start screen
//   makeLive(callbacks), now(), repeat(callback, milliseconds), random()   for
//                 tests
// Returns { enter(mapId), leave(), move(spot), say(channel, text), setName(),
// setColour(index), setCompany(company), channels(), wake(), rest(), close() }.
export function createCompany(callbacks, {
  party = null, options = { company: "everyone" }, getName, getColour, makeLive = createLiveMap, repeat = repeatSteadily, random = Math.random,
  now = () => { return performance.now(); },
}) {
  let choice = options.company;
  if (typeof options.get === "function") {
    choice = options.get().company;
  }
  let colour = FIRST_COLOUR;
  if (typeof getColour === "function") {
    colour = getColour();
  }
  // The map this player has stepped into, or null.
  let map = null;
  let isResting = false;
  let isClosed = false;
  // Where this player's orb is: { place, area, isMoving }, or null before the
  // first move.
  let mySpot = null;
  let startSeat = 0;
  // enter() waiting for a seat: a function that takes it, or null.
  let giveSeat = null;
  let seatTimer = null;
  let liveState = "joining";
  // Among the strangers: [{ id, name, colour, place, area }].
  let strangers = [];
  // Everybody on the screen by id: { place, at }, their last known place.
  const shown = new Map();
  // The party's people when the screen was last told, by pid, or null while
  // this player hasn't been seen among them yet.
  let toldParty = null;
  // The ids among the strangers that people of the party have given up, by pid.
  // Their goodbye there comes later than the party's word of it, and until then
  // they would be seen twice.
  const givenUpIds = new Map();
  // The id each of them had there when last heard of, by pid.
  const liveIdOf = new Map();
  const partySeenAt = new Map();
  let toldState = "";
  // When the player last did something, and when the last frame was drawn.
  let activeAt = now();
  let frameAt = now();
  let stopChecking = null;
  let newsLimiter = createChatLimiter(NEWS_MOST);

  /* Who is here ------------------------------------------------------- */

  // The party's people on this map, without this player.
  function partyPeople() {
    if (party === null || map === null || party.mapId() !== map.id) {
      return [];
    }
    return party.people().filter((person) => {
      return !person.isMe;
    });
  }

  // Whether an id among the strangers was somebody of the party until just now.
  function isGivenUp(liveId) {
    return [...givenUpIds.values()].includes(liveId);
  }

  // The goodbye has come: whoever has this id from now on is really there.
  function forgetGivenUp(liveId) {
    for (const [pid, id] of givenUpIds) {
      if (id === liveId) {
        givenUpIds.delete(pid);
      }
    }
  }

  // Notes who of the party isn't among the strangers any more. Somebody whose
  // party link broke gave nothing up, and is still seen there.
  function noteGivenUpIds() {
    for (const person of partyPeople()) {
      const before = liveIdOf.get(person.pid);
      if (person.liveId !== "") {
        givenUpIds.delete(person.pid);
      } else if (before !== undefined && before !== "" && strangers.some((stranger) => { return stranger.id === before; })) {
        givenUpIds.set(person.pid, before);
      }
      liveIdOf.set(person.pid, person.liveId);
    }
  }

  // The person of the party who has this id among the strangers, or undefined.
  function partyPersonOf(liveId) {
    return partyPeople().find((person) => {
      return person.liveId === liveId;
    });
  }

  function reportState() {
    if (map === null) {
      return;
    }
    let state = "alone";
    if (isResting) {
      state = "resting";
    } else if (choice === "everyone" && liveState !== "here") {
      state = liveState;
    } else if (shown.size > 0) {
      state = "here";
    }
    if (state !== toldState) {
      toldState = state;
      callbacks.onState(state);
    }
  }

  // Hands a move on, and notices when nobody could have flown it.
  function passMove(id, { points, area, isMoving, isParty, gapSeconds }, isKnownJump) {
    const known = shown.get(id);
    const last = points[points.length - 1];
    const place = { x: last.x, y: last.y, z: last.z };
    let hasJump = isKnownJump;
    if (known !== undefined && isParty) {
      hasJump = known.area !== area || isJump(map, known.place, place, (now() - known.at) / 1000);
    }
    shown.set(id, { place, area, at: now() });
    callbacks.onMove(id, { points, area, isMoving, isParty, gapSeconds, isJump: hasJump });
  }

  // Tells the screen who is here, and where whoever is new stands.
  function report() {
    if (map === null) {
      return;
    }
    const list = [];
    const places = new Map();
    const partyIds = new Set();
    for (const person of partyPeople()) {
      const id = `party:${person.pid}`;
      list.push({ id, name: person.name, colour: person.colour, isParty: true, isHere: true });
      places.set(id, person);
      if (person.liveId !== "") {
        partyIds.add(person.liveId);
      }
    }
    live.setPartyIds(partyIds);
    for (const stranger of strangers) {
      if (!partyIds.has(stranger.id) && !isGivenUp(stranger.id)) {
        list.push({ id: stranger.id, name: stranger.name, colour: stranger.colour, isParty: false, isHere: true });
        places.set(stranger.id, stranger);
      }
    }
    for (const id of [...shown.keys()]) {
      if (!places.has(id)) {
        shown.delete(id);
      }
    }
    callbacks.onOthers(list);
    for (const { id, isParty } of list) {
      if (!shown.has(id)) {
        const { place, area } = places.get(id);
        let gapSeconds = PARTY_GO_MILLISECONDS / 1000;
        if (!isParty) {
          gapSeconds = goGapFor(strangers.length) / 1000;
        }
        passMove(id, { points: [{ milliseconds: 0, x: place.x, y: place.y, z: place.z }], area, isMoving: false, isParty, gapSeconds }, false);
      }
    }
    reportState();
  }

  // Says who of the party came and went since the last time.
  function reportPartyNews() {
    if (map === null || party.mapId() !== map.id) {
      return;
    }
    const people = party.people();
    const isSeen = people.some((person) => {
      return person.isMe;
    });
    if (toldParty === null && !isSeen) {
      return;
    }
    const before = toldParty;
    toldParty = new Map(people.map((person) => {
      return [person.pid, person];
    }));
    if (before === null) {
      return;
    }
    for (const [pid, person] of before) {
      if (!toldParty.has(pid) && !person.isMe) {
        partySeenAt.set(pid, now());
        // Whoever only lost the party's link is still seen, as a stranger.
        const isStillSeen = shown.has(person.liveId);
        if (!isStillSeen) {
          callbacks.onLeave(person.name, true);
        }
      }
    }
    for (const [pid, person] of toldParty) {
      const seenAt = partySeenAt.get(pid);
      if (!before.has(pid) && !person.isMe && (seenAt === undefined || now() - seenAt > SHORT_AWAY_MILLISECONDS)) {
        callbacks.onArrive(person.name, true);
      }
    }
  }

  /* The seat ----------------------------------------------------------- */

  // Answers enter(), once.
  function settleSeat(seat) {
    clearTimeout(seatTimer);
    if (giveSeat !== null) {
      const give = giveSeat;
      giveSeat = null;
      startSeat = seat;
      give({ seat });
    }
  }

  // In a party the seat is this player's place in it, as the host says.
  function settlePartySeat() {
    if (giveSeat === null || map === null || party.mapId() !== map.id) {
      return;
    }
    const mine = party.people().find((person) => {
      return person.isMe;
    });
    if (mine !== undefined) {
      settleSeat(mine.seat);
    }
  }

  // Whether the party decides this player's seat.
  function isSeatFromParty() {
    return party !== null && party.hasChat();
  }

  /* Strangers ---------------------------------------------------------- */

  const live = makeLive({
    getMe() {
      let name = null;
      if (typeof getName === "function") {
        name = getName();
      }
      return { name, colour };
    },
    getSpot() {
      if (mySpot !== null) {
        return mySpot;
      }
      const start = map.starts[startSeat];
      return { place: { x: start.at[0], y: start.at[1], z: start.at[2] }, area: start.area };
    },
    onSeat(seat) {
      if (!isSeatFromParty()) {
        settleSeat(seat);
      }
    },
    onOthers(others) {
      strangers = others;
      report();
    },
    onArrive(id, name) {
      if (partyPersonOf(id) === undefined && newsLimiter.allow("arrive", now())) {
        callbacks.onArrive(name, false);
      }
    },
    onLeave(id, name) {
      const wasGivenUp = isGivenUp(id);
      forgetGivenUp(id);
      if (partyPersonOf(id) === undefined && !wasGivenUp && newsLimiter.allow("leave", now())) {
        callbacks.onLeave(name, false);
      }
    },
    onMove(id, message) {
      const stranger = strangers.find((candidate) => {
        return candidate.id === id;
      });
      if (stranger === undefined) {
        return;
      }
      const last = message.points[message.points.length - 1];
      stranger.place = { x: last.x, y: last.y, z: last.z };
      stranger.area = message.area;
      // Somebody of the party moves by the party's messages alone: anybody
      // could copy their id here.
      if (shown.has(id)) {
        passMove(id, message, message.isJump);
      }
    },
    onSay(id, name, text) {
      const person = partyPersonOf(id);
      if (person !== undefined) {
        callbacks.onSay("local", `party:${person.pid}`, person.name, text);
        return;
      }
      callbacks.onSay("local", id, name, text);
    },
    // The party knows this player by another id among the strangers from now on.
    onId(id) {
      if (party !== null) {
        party.setLiveId(id);
      }
    },
    onState(state) {
      liveState = state;
      if (state !== "here") {
        // Everybody is counted anew, so nobody's goodbye is still to come.
        givenUpIds.clear();
      }
      reportState();
    },
  });

  // Goes among the strangers or leaves them, as chosen, and tells the party
  // the id there.
  function joinOrLeaveLive() {
    let liveId = "";
    if (map !== null && !isResting && choice === "everyone") {
      live.join(map.id);
      liveId = live.getId();
    } else {
      live.leave();
      strangers = [];
      liveState = "joining";
    }
    if (party !== null) {
      party.setLiveId(liveId);
    }
  }

  /* The party ---------------------------------------------------------- */

  if (party !== null) {
    party.setColour(colour);
    party.attach({
      onPeople() {
        noteGivenUpIds();
        settlePartySeat();
        report();
        reportPartyNews();
      },
      onMove(pid, spot) {
        const id = `party:${pid}`;
        if (shown.has(id)) {
          const { x, y, z } = spot.place;
          passMove(id, { points: [{ milliseconds: 0, x, y, z }], area: spot.area, isMoving: spot.isMoving, isParty: true, gapSeconds: PARTY_GO_MILLISECONDS / 1000 }, false);
        }
      },
      onSay(pid, name, text) {
        // Also on the way to another map, and from the lobby.
        callbacks.onSay("party", `party:${pid}`, name, text);
      },
      onMap(mapId) {
        toldParty = null;
        callbacks.onMap(mapId);
      },
    });
  }

  // Takes the colour this player has picked by now, and tells the others.
  function wearColour(index) {
    if (index === colour) {
      return;
    }
    colour = index;
    live.refresh();
    if (party !== null) {
      party.setColour(index);
    }
  }

  /* Resting ------------------------------------------------------------ */

  // Leaves the strangers until the player is back: every orb in a copy costs
  // messages, also one nobody is looking at. The party costs nothing, so it
  // goes on.
  function rest() {
    if (map === null || isResting) {
      return;
    }
    isResting = true;
    joinOrLeaveLive();
    report();
  }

  // The player is there.
  function wake() {
    const wasAwayFor = now() - activeAt;
    activeAt = now();
    frameAt = now();
    if (map === null || isClosed) {
      return;
    }
    if (isResting) {
      isResting = false;
      joinOrLeaveLive();
      report();
      return;
    }
    if (choice === "everyone" && wasAwayFor > AWAY_MILLISECONDS) {
      live.wake();
    }
  }

  // A page without frames is hidden: move() isn't called there.
  function checkIdle() {
    if (now() - activeAt >= IDLE_MILLISECONDS || now() - frameAt >= HIDDEN_MILLISECONDS) {
      rest();
    }
  }

  function leave() {
    if (map === null) {
      return;
    }
    settleSeat(startSeat);
    stopChecking();
    map = null;
    isResting = false;
    joinOrLeaveLive();
    if (party !== null) {
      party.setHere(false);
    }
    mySpot = null;
    toldParty = null;
    toldState = "";
    givenUpIds.clear();
    liveIdOf.clear();
    shown.clear();
    callbacks.onOthers([]);
  }

  return {
    // This player steps into a map. Resolves to { seat }: which of the map's
    // starts is theirs, in JOIN_WAIT_MILLISECONDS at most.
    enter(mapId) {
      leave();
      const newMap = mapById(mapId);
      if (isClosed || newMap === null) {
        return Promise.resolve({ seat: 0 });
      }
      map = newMap;
      if (typeof getColour === "function") {
        wearColour(getColour());
      }
      activeAt = now();
      frameAt = now();
      newsLimiter = createChatLimiter(NEWS_MOST);
      const seated = new Promise((resolve) => {
        giveSeat = resolve;
      });
      seatTimer = setTimeout(() => {
        settleSeat(Math.floor(random() * STARTS_PER_MAP));
      }, JOIN_WAIT_MILLISECONDS);
      stopChecking = repeat(checkIdle, IDLE_CHECK_MILLISECONDS);
      joinOrLeaveLive();
      if (party !== null && party.mapId() === map.id) {
        party.setHere(true);
      }
      // Nobody else to ask.
      if (choice !== "everyone" && !isSeatFromParty()) {
        settleSeat(0);
      }
      report();
      return seated;
    },
    leave,
    // Every frame: { x, y, z, area, isMoving }.
    move({ x, y, z, area, isMoving }) {
      if (map === null) {
        return;
      }
      frameAt = now();
      if (isMoving) {
        if (isResting) {
          wake();
        }
        activeAt = now();
      }
      mySpot = { place: { x, y, z }, area, isMoving };
      if (party !== null) {
        party.move(mySpot);
      }
      if (choice === "everyone" && !isResting) {
        live.move(mySpot);
      }
    },
    // Says something. Returns "sent", "alone" (nobody is there to read it) or
    // "offline".
    say(channel, text) {
      wake();
      if (channel === "party") {
        if (party === null) {
          return "offline";
        }
        return party.say(text);
      }
      let readers = null;
      if (map !== null && choice === "everyone") {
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
    // This player has another name (getName() gives it).
    setName() {
      live.refresh();
    },
    setColour: wearColour,
    // Who to see from now on: "everyone" or "party".
    setCompany(newChoice) {
      if (newChoice === choice) {
        return;
      }
      choice = newChoice;
      if (map !== null) {
        joinOrLeaveLive();
        report();
      }
    },
    // The chat channels this player has now: "party", "local", both or none.
    channels() {
      const channels = [];
      if (party !== null && party.hasChat()) {
        channels.push("party");
      }
      if (choice === "everyone") {
        channels.push("local");
      }
      return channels;
    },
    wake,
    rest,
    close() {
      leave();
      isClosed = true;
      live.dispose();
      if (party !== null) {
        party.attach(null);
      }
    },
  };
}
