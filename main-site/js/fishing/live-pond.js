// Fishing with whoever else is at the same pond, live. Every cast, bite and
// catch is told to the others as it happens, and theirs to this player.
//
// It goes through Supabase Realtime's broadcast channels, which only pass
// messages on: nothing is stored anywhere, and there is no account or address in
// them, just a random id made up for this visit and the player's leaderboard
// name if they have set one. Where the service is stands in realtime-address.js.
//
// Up to PLACES people share a stretch of shore, a "room". Whoever arrives
// listens for a moment, takes the lowest free place, or looks in the next room
// when all are taken. When two take the same place at once, the one who has
// been there longer keeps it.
//
// Every message is checked before it is used: anybody can send anything to a
// public channel. Without a connection, or if anything goes wrong, the player
// simply fishes alone, and it tries again later.
//
// A player whose tab is in the background is still at the pond. One whose
// device stopped (a phone in a pocket) keeps their place for GONE_MILLISECONDS
// and gets it back when they return in time.
//
// The messages, all with v (version), t (kind) and id (who):
//   want                      who is here?
//   here { s, a, o, n }       I am: my place, seconds I have had it, where my
//                             bobber is ([x, z] or 0), and my name if I have one
//   bye                       I am leaving
//   charge, uncharge          I'm drawing the rod back, or let it down again
//   cast { x, z }             my bobber flies to there
//   bite, hook { p }, empty, reel   as they say; p is 1 for a Perfect Catch
//   land { f, k, p, n }       I caught this fish: its id and weight (kg), and my
//                             name if I have one
//   pickup                    I picked it up

import { readDisplayName } from "../display-names.js";
import { readChatText } from "./chat.js";
import { fishById } from "./fish-data.js";
import { HEARTBEAT_MILLISECONDS, newVisitId, REALTIME_ADDRESS, RETRY_MILLISECONDS } from "./realtime-address.js";
import { WEIGHT } from "./rules.js";
import { lowestFreePlace } from "./shore-places.js";
import { repeatSteadily } from "./steady-timer.js";

const TOPIC_START = "realtime:destinycorridors-pond-";
const EVENT_NAME = "fishing";
const VERSION = 1;

// How many can stand at one stretch of shore, this player included.
export const PLACES = 6;
// Rooms to look through before giving up and fishing alone.
const MOST_ROOMS = 30;

// How long a newcomer listens before taking a place.
export const LISTEN_MILLISECONDS = 900;
// How often each player says they are still here, and how long after the last
// word from somebody they count as gone. That is long enough for a look at
// another app on a phone, which stops the page.
export const HERE_MILLISECONDS = 20000;
export const GONE_MILLISECONDS = 150000;
// After a silence this long a connection may have died without a word, so a
// returning player asks it for a sign of life and gives it this long.
const QUIET_MILLISECONDS = 30000;
const SIGN_OF_LIFE_MILLISECONDS = 4000;
// Somebody who has had their place for less than this has only just come.
const JUST_COME_SECONDS = 3;
// More messages than this from one player within the time are dropped.
const FLOOD_COUNT = 24;
const FLOOD_MILLISECONDS = 5000;
// Where a bobber can be (metres), a little wider than the pond ever puts it.
const BOBBER_LIMITS = { x: 12, nearZ: -6, farZ: -14 };

// Kinds with nothing but who they are from.
const PLAIN_KINDS = ["want", "bye", "charge", "uncharge", "bite", "empty", "reel", "pickup"];

/* ------------------------------------------------------------------ */
/* Messages                                                             */
/* ------------------------------------------------------------------ */

// A number as it goes over the wire: two decimals are plenty.
export function round(value) {
  return Math.round(value * 100) / 100;
}

// Whether a value is a number from low to high.
function isBetween(value, low, high) {
  return typeof value === "number" && value >= low && value <= high;
}

// Whether x and z are somewhere a bobber can be.
export function isBobberPlace(x, z) {
  return isBetween(x, -BOBBER_LIMITS.x, BOBBER_LIMITS.x) && isBetween(z, BOBBER_LIMITS.farZ, BOBBER_LIMITS.nearZ);
}

// A name from the channel, or null.
function readName(value) {
  const { name, problem } = readDisplayName(value);
  if (problem !== null) {
    return null;
  }
  return name;
}

// Reads a message from the channel. Returns null for anything that isn't one,
// otherwise a new object with only the parts it knows, under full names:
// { kind, id } and, by kind, place, ageSeconds, bobber ({ x, z } or null) and
// name, x and z, isPerfect, fishId, weightKilograms, isPerfect and name, or
// text (censored). A
// name is null when there is none, or none fit to show.
export function readLiveMessage(value) {
  if (value === null || typeof value !== "object" || value.v !== VERSION) {
    return null;
  }
  if (typeof value.id !== "string" || !/^[a-z0-9]{12}$/.test(value.id)) {
    return null;
  }
  const message = { kind: value.t, id: value.id };
  if (PLAIN_KINDS.includes(value.t)) {
    return message;
  }
  if (value.t === "here") {
    if (!Number.isInteger(value.s) || !isBetween(value.s, 0, PLACES - 1) || !isBetween(value.a, 0, 1000000)) {
      return null;
    }
    message.place = value.s;
    message.ageSeconds = value.a;
    message.bobber = null;
    if (Array.isArray(value.o) && isBobberPlace(value.o[0], value.o[1])) {
      message.bobber = { x: value.o[0], z: value.o[1] };
    }
    message.name = readName(value.n);
    return message;
  }
  if (value.t === "say") {
    message.text = readChatText(value.m);
    if (message.text === null) {
      return null;
    }
    return message;
  }
  if (value.t === "cast") {
    if (!isBobberPlace(value.x, value.z)) {
      return null;
    }
    message.x = value.x;
    message.z = value.z;
    return message;
  }
  if (value.t === "hook") {
    message.isPerfect = value.p === 1;
    return message;
  }
  if (value.t === "land") {
    if (typeof value.f !== "string" || fishById(value.f) === null || !isBetween(value.k, WEIGHT.minimumKilograms, WEIGHT.maximumKilograms)) {
      return null;
    }
    message.fishId = value.f;
    message.weightKilograms = value.k;
    message.isPerfect = value.p === 1;
    message.name = readName(value.n);
    return message;
  }
  return null;
}

// Writes a message for the channel: the other way round from readLiveMessage.
export function writeLiveMessage(message) {
  const value = { v: VERSION, t: message.kind, id: message.id };
  if (message.kind === "here") {
    value.s = message.place;
    value.a = Math.round(message.ageSeconds);
    value.o = 0;
    if (message.bobber !== null) {
      value.o = [round(message.bobber.x), round(message.bobber.z)];
    }
  }
  if (message.kind === "say") {
    value.m = message.text;
  }
  if (message.kind === "cast") {
    value.x = round(message.x);
    value.z = round(message.z);
  }
  if (message.kind === "land") {
    value.f = message.fishId;
    value.k = message.weightKilograms;
  }
  if (["here", "land"].includes(message.kind) && typeof message.name === "string") {
    value.n = message.name;
  }
  if (message.isPerfect === true) {
    value.p = 1;
  }
  return value;
}

// Whether somebody sends more than a person fishing ever would. recent is the
// list of when they last did (kept up to date here).
export function isFlooding(recent, now) {
  while (recent.length > 0 && now - recent[0] >= FLOOD_MILLISECONDS) {
    recent.shift();
  }
  if (recent.length >= FLOOD_COUNT) {
    return true;
  }
  recent.push(now);
  return false;
}

/* ------------------------------------------------------------------ */
/* The pond's company                                                   */
/* ------------------------------------------------------------------ */

// Makes the live link. callbacks:
//   onPlace(place)            this player's place on the shore changed (0 is
//                             the middle)
//   onOthers(others)          who else is here: [{ id, name, place, bobber,
//                             hasJustCome }]; after onPlace, on arriving
//   getName()                 (optional) this player's name, or null
//   onMoment(id, message)     somebody did something (a message above, from
//                             charge to pickup)
// testParts (tests only) can replace createSocket(address), now(), makeId() and
// repeat(callback, milliseconds). Returns { join(pondId), leave(), wake(),
// getId(), tell(kind, details), dispose() }.
export function createLivePond(callbacks, testParts) {
  let parts = {
    createSocket(address) {
      return new WebSocket(address);
    },
    now() {
      return performance.now();
    },
    makeId: newVisitId,
    repeat: repeatSteadily,
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  let pondId = null;
  let room = 0;
  let socket = null;
  let myId = "";
  // This player's place, or null while still listening for who is here.
  let myPlace = null;
  let placeSince = 0;
  // The place this player had before the connection broke, to take again.
  let lastPlace = null;
  // When anything last came in, and whether an answer to our heartbeat is due.
  let lastHeardAt = 0;
  let isAnswerDue = false;
  // When we last told somebody that a place is ours.
  let lastAnswerAt = -Infinity;
  // Where this player's bobber is, for somebody who arrives later.
  let myBobber = null;
  // Everybody else by id: { name, place, ageSeconds, heardAt, bobber,
  // hasJustCome, recent }.
  const others = new Map();
  let nextReference = 1;
  let isJoined = false;
  let failures = 0;
  let listenTimer = null;
  let retryTimer = null;
  let stopHeartbeat = null;
  let stopHere = null;
  let signOfLifeTimer = null;
  let isDisposed = false;

  // Tells the screen who is here now, once this player has a place too.
  function sayOthers() {
    if (myPlace === null && others.size > 0) {
      return;
    }
    const list = [];
    for (const [id, other] of others) {
      list.push({ id, name: other.name, place: other.place, bobber: other.bobber, hasJustCome: other.hasJustCome });
    }
    callbacks.onOthers(list);
  }

  // Sends one Phoenix message, if the connection is up.
  function sendRaw(topic, event, payload) {
    if (socket === null || socket.readyState !== 1) {
      return;
    }
    const reference = String(nextReference);
    nextReference = nextReference + 1;
    socket.send(JSON.stringify({ topic, event, payload, ref: reference, join_ref: "1" }));
  }

  // The channel of this stretch of shore.
  function topicNow() {
    return TOPIC_START + pondId + "-" + room;
  }

  // Sends one of our own messages to the others.
  function broadcast(message) {
    if (!isJoined) {
      return;
    }
    const payload = writeLiveMessage({ ...message, id: myId });
    sendRaw(topicNow(), "broadcast", { type: "broadcast", event: EVENT_NAME, payload });
  }

  // Says that this player is here, and where.
  function sayHere() {
    if (myPlace !== null) {
      let name = null;
      if (typeof callbacks.getName === "function") {
        name = callbacks.getName();
      }
      broadcast({ kind: "here", name, place: myPlace, ageSeconds: (parts.now() - placeSince) / 1000, bobber: myBobber });
    }
  }

  // The place this player had before if it is still free, else the lowest
  // nobody has, or null when all are taken.
  function freePlace() {
    const taken = new Set();
    for (const other of others.values()) {
      taken.add(other.place);
    }
    if (lastPlace !== null && !taken.has(lastPlace)) {
      return lastPlace;
    }
    return lowestFreePlace(taken, PLACES);
  }

  // Takes a free place, or moves on to the next room when there is none.
  function takePlace() {
    listenTimer = null;
    const place = freePlace();
    if (place === null) {
      moveOn();
      return;
    }
    myPlace = place;
    if (place !== lastPlace) {
      placeSince = parts.now();
      lastPlace = place;
    }
    callbacks.onPlace(place);
    sayOthers();
    sayHere();
  }

  // This stretch of shore is full: tries the next one.
  function moveOn() {
    broadcast({ kind: "bye" });
    const nextRoom = room + 1;
    lastPlace = null;
    closeSocket();
    if (nextRoom < MOST_ROOMS) {
      room = nextRoom;
      open();
    }
  }

  // Reads one of the others' messages.
  function hear(value) {
    if (value === null || typeof value !== "object") {
      return;
    }
    // Chat takes some work to read, so strangers and floods go first.
    const other = others.get(value.id);
    if (other === undefined && value.t === "say") {
      return;
    }
    if (other !== undefined && isFlooding(other.recent, parts.now())) {
      return;
    }
    const message = readLiveMessage(value);
    if (message === null || message.id === myId) {
      return;
    }
    if (message.kind === "want") {
      sayHere();
      return;
    }
    if (message.kind === "here") {
      hearHere(message, other);
      return;
    }
    if (other === undefined) {
      return;
    }
    other.heardAt = parts.now();
    if (message.kind === "bye") {
      others.delete(message.id);
      sayOthers();
      return;
    }
    if (message.kind === "say") {
      callbacks.onSay(message.id, other.name, message.text);
      return;
    }
    if (message.kind === "cast") {
      other.bobber = { x: message.x, z: message.z };
    }
    if (["hook", "empty", "reel", "land"].includes(message.kind)) {
      other.bobber = null;
    }
    callbacks.onMoment(message.id, message);
  }

  // Somebody says they are here. known is what we had of them, if anything.
  function hearHere(message, known) {
    // Two at one place: the one who has had it longer stays. Close calls go by
    // id, so both sides decide the same.
    if (message.place === myPlace) {
      const myAge = Math.round((parts.now() - placeSince) / 1000);
      let isTheirs = message.ageSeconds > myAge;
      if (Math.abs(message.ageSeconds - myAge) <= 2) {
        isTheirs = message.id < myId;
      }
      if (!isTheirs) {
        // They hear it from us, and move. Once a second at most, or two who
        // both think so would never stop telling each other.
        if (parts.now() - lastAnswerAt > 1000) {
          lastAnswerAt = parts.now();
          sayHere();
        }
        return;
      }
    }
    for (const [id, other] of others) {
      if (id !== message.id && other.place === message.place) {
        if (known === undefined && message.ageSeconds <= other.ageSeconds + (parts.now() - other.heardAt) / 1000) {
          return;
        }
        others.delete(id);
      }
    }
    if (known === undefined) {
      // One more than there are places can only be somebody playing tricks.
      if (others.size >= PLACES) {
        return;
      }
      others.set(message.id, { name: message.name, place: message.place, ageSeconds: message.ageSeconds, heardAt: parts.now(), bobber: message.bobber, hasJustCome: message.ageSeconds < JUST_COME_SECONDS, recent: [] });
      sayOthers();
    } else {
      const hasMoved = known.place !== message.place;
      known.place = message.place;
      known.name = message.name;
      known.ageSeconds = message.ageSeconds;
      known.heardAt = parts.now();
      known.bobber = message.bobber;
      if (hasMoved) {
        sayOthers();
      }
    }
    if (message.place === myPlace) {
      lastPlace = null;
      takePlace();
    }
  }

  // Every HERE_MILLISECONDS: says we are still here (when anybody is there to
  // hear it) and forgets the ones who have gone quiet.
  function keepUp() {
    let hasChanged = false;
    for (const [id, other] of others) {
      if (parts.now() - other.heardAt > GONE_MILLISECONDS) {
        others.delete(id);
        hasChanged = true;
      }
    }
    if (hasChanged) {
      sayOthers();
    }
    if (others.size > 0) {
      sayHere();
    }
  }

  // Connects to the room and starts listening.
  function open() {
    let opened = null;
    try {
      opened = parts.createSocket(REALTIME_ADDRESS);
    } catch (error) {
      tryLater();
      return;
    }
    socket = opened;
    myPlace = null;
    lastHeardAt = parts.now();
    isAnswerDue = false;
    opened.onopen = () => {
      if (socket !== opened) {
        return;
      }
      sendRaw(topicNow(), "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, postgres_changes: [], private: false } });
      stopHeartbeat = parts.repeat(beat, HEARTBEAT_MILLISECONDS);
    };
    opened.onmessage = (event) => {
      if (socket === opened) {
        lastHeardAt = parts.now();
        isAnswerDue = false;
        readRaw(event.data);
      }
    };
    opened.onclose = () => {
      if (socket === opened) {
        closeSocket();
        tryLater();
      }
    };
  }

  // The connection's heartbeat. Realtime answers each one, so when nothing at
  // all has come in since the last, the connection is dead.
  function beat() {
    if (isAnswerDue) {
      closeSocket();
      tryLater();
      return;
    }
    isAnswerDue = true;
    sendRaw("phoenix", "heartbeat", {});
  }

  // Opens a new connection right away.
  function openAgain() {
    clearTimeout(retryTimer);
    failures = 0;
    closeSocket();
    open();
  }

  // Reads one Phoenix message.
  function readRaw(text) {
    let raw = null;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      return;
    }
    if (raw === null || typeof raw !== "object" || raw.topic !== topicNow() || raw.payload === null || typeof raw.payload !== "object") {
      return;
    }
    if (raw.event === "broadcast" && raw.payload.event === EVENT_NAME) {
      hear(raw.payload.payload);
      return;
    }
    if (raw.event === "phx_reply" && !isJoined) {
      if (raw.payload.status !== "ok") {
        closeSocket();
        tryLater();
        return;
      }
      isJoined = true;
      failures = 0;
      broadcast({ kind: "want" });
      listenTimer = setTimeout(takePlace, LISTEN_MILLISECONDS);
      stopHere = parts.repeat(keepUp, HERE_MILLISECONDS);
      return;
    }
    if (raw.event === "phx_error" || raw.event === "phx_close") {
      closeSocket();
      tryLater();
    }
  }

  // Lets go of the connection and everybody on it.
  function closeSocket() {
    clearTimeout(listenTimer);
    clearTimeout(signOfLifeTimer);
    if (stopHeartbeat !== null) {
      stopHeartbeat();
      stopHeartbeat = null;
    }
    if (stopHere !== null) {
      stopHere();
      stopHere = null;
    }
    isJoined = false;
    myPlace = null;
    const closing = socket;
    socket = null;
    if (closing !== null) {
      closing.close();
    }
    if (others.size > 0) {
      others.clear();
      sayOthers();
    }
  }

  // Tries to connect again after a while, longer each time.
  function tryLater() {
    if (pondId === null || isDisposed) {
      return;
    }
    const step = Math.min(failures, RETRY_MILLISECONDS.length - 1);
    failures = failures + 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, RETRY_MILLISECONDS[step] * (0.75 + Math.random() * 0.5));
  }

  // Leaves the pond, saying goodbye.
  function leave() {
    clearTimeout(retryTimer);
    if (pondId === null) {
      return;
    }
    broadcast({ kind: "bye" });
    closeSocket();
    pondId = null;
    lastPlace = null;
    myBobber = null;
  }

  return {
    // Goes to a pond (leaving the one before). The same pond again is fine.
    join(newPondId) {
      if (isDisposed || pondId === newPondId) {
        return;
      }
      leave();
      pondId = newPondId;
      room = 0;
      failures = 0;
      myId = parts.makeId();
      open();
    },
    leave,
    // The player looks at the page again: a connection that was lost while
    // they were away is put right at once, not after the usual wait.
    wake() {
      if (pondId === null || isDisposed) {
        return;
      }
      if (socket === null) {
        openAgain();
        return;
      }
      if (parts.now() - lastHeardAt < QUIET_MILLISECONDS) {
        return;
      }
      const watched = socket;
      const heardBefore = lastHeardAt;
      isAnswerDue = true;
      sendRaw("phoenix", "heartbeat", {});
      clearTimeout(signOfLifeTimer);
      signOfLifeTimer = setTimeout(() => {
        if (socket === watched && lastHeardAt === heardBefore) {
          openAgain();
        }
      }, SIGN_OF_LIFE_MILLISECONDS);
    },
    // This player's id at the pond being visited.
    getId() {
      return myId;
    },
    // Says something to the others. Returns how many are there to read it, or
    // null while there is no connection.
    say(text) {
      if (!isJoined || myPlace === null) {
        return null;
      }
      if (others.size > 0) {
        broadcast({ kind: "say", text });
      }
      return others.size;
    },
    // Tells the others what this player just did: a kind from the list at the
    // top, and its details under their full names (see readLiveMessage).
    tell(kind, details) {
      if (kind === "cast") {
        myBobber = { x: details.x, z: details.z };
      }
      if (["hook", "empty", "reel", "land"].includes(kind)) {
        myBobber = null;
      }
      // Alone, there is nobody to tell.
      if (others.size > 0) {
        broadcast({ ...details, kind });
      }
    },
    dispose() {
      leave();
      isDisposed = true;
    },
  };
}
