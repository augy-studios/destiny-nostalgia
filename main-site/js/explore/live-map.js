// Everybody else on the same map, live: who they are, where they fly and what
// they say. Written after js/fishing/live-pond.js, which does the same for
// ponds.
//
// It goes through Supabase Realtime's broadcast channels, which only pass
// messages on: nothing is stored anywhere, and there is no account or address
// in them, just a random id made up for this visit and the player's name if
// they have set one.
//
// SEATS people share a copy of a map. Whoever arrives listens for a moment,
// takes a free seat, or looks in the next copy when all are taken. When two
// take the same seat at once, the one who has had it longer keeps it. A seat
// only counts heads: nobody is moved because of it.
//
// Each message costs one for sending and one for everybody who gets it, and
// the site has a limited number a month. So: nothing while alone, nothing while
// still but a sign of life, and flown paths in bundles (path-teller.js).
//
// Every message is checked before it is used (explore-wire.js): anybody can
// send anything to a public channel. What somebody says, their name and their
// goodbye also have to prove that they come from the owner of the id
// (live-key.js). And whoever has been here a while keeps their place, however
// many strangers claim it: made-up people can fill the free seats of a copy, but
// not empty the taken ones. Without a connection the player simply
// has the map to themselves, and it tries again later.

import { HEARTBEAT_MILLISECONDS, REALTIME_ADDRESS, RETRY_MILLISECONDS } from "../fishing/realtime-address.js";
import { repeatSteadily } from "../fishing/steady-timer.js";
import { isFlooding, isJump, readExploreMessage, writeExploreMessage } from "./explore-wire.js";
import {
  COPIES_MOST, goGapFor, GONE_MILLISECONDS, HERE_ANSWER_GAP_MILLISECONDS, HERE_STILL_MILLISECONDS, LISTEN_MILLISECONDS, LIVE_MESSAGES_MOST, SEATS,
  WANT_AGAIN_MILLISECONDS,
} from "./limits.js";
import { createLiveKey, isProven } from "./live-key.js";
import { createPathTeller } from "./path-teller.js";
import { mapById } from "./places.js";

const TOPIC_START = "realtime:destinycorridors-explore-";
const EVENT_NAME = "explore";

// How often it looks whether a sign of life is due and who has gone quiet.
const KEEP_UP_MILLISECONDS = 5000;
// An answer to "who is here?" waits up to this long, so that several askers
// get one answer, and a full copy doesn't answer all at the same moment.
const ANSWER_WAIT_MILLISECONDS = 200;
// Answers that others make this player send, at most, in a minute. Honest
// arrivals need far fewer, and somebody who asks without end gets no more.
const ANSWERS_MOST = 12;
const ANSWERS_MILLISECONDS = 60000;
// After a silence this long a connection may have died without a word, so a
// returning player asks it for a sign of life and gives it this long.
const QUIET_MILLISECONDS = 30000;
const SIGN_OF_LIFE_MILLISECONDS = 4000;
// Somebody who has had their seat for less than this has only just come, unless
// they were here this short a while ago.
const JUST_COME_SECONDS = 3;
const SHORT_AWAY_MILLISECONDS = 60000;
// Whoever has a seat answers a claim to it within about a second. One who says
// nothing for this long has gone without a goodbye, and the seat is free.
const CLAIM_MILLISECONDS = 4000;
// Whoever has been here this long isn't put out by a newcomer's word alone.
const SETTLED_MILLISECONDS = 10000;
// Two who both had the same seat all along, on two sides of a broken line, are
// real but rare: a settled player makes way this seldom, and only for a free seat.
const MAKE_WAY_MILLISECONDS = 300000;
// A claim to a settled player's seat is answered within this time, whatever
// else others asked for, because silence would lose it (CLAIM_MILLISECONDS).
const CLAIM_ANSWER_MILLISECONDS = 3000;
// Proofs somebody known may be ahead of the last one heard: each costs a hash.
const PROOFS_MISSED_MOST = 64;
// Messages from ids nobody knows, all together, within MESSAGE_WINDOW: a page
// can make up a new id for every message.
const UNKNOWN_MESSAGES_MOST = 40;
// No honest message is longer than this, by far.
const LONGEST_RAW = 6000;
// A "here" further than this from where somebody was last seen puts them right.
const PUT_RIGHT_DISTANCE = 1;
const REMEMBERED_MOST = 200;

// Makes the live link. callbacks:
//   getMe()                this player as { name (or null), colour }
//   getSpot()              where this player is, or will arrive:
//                          { place: { x, y, z }, area }
//   onSeat(seat)           this player has a seat in a copy
//   onOthers(others)       who else is here: [{ id, name, colour, place, area }]
//   onArrive(id, name), onLeave(id, name)
//   onMove(id, message)    as follow.js takes it
//   onSay(id, name, text)
//   onState(state)         "joining", "here" or "offline"
//   onId(id)               this player goes on under another id
// testParts (tests only) can replace createSocket(address), now(), makeKey(),
// repeat(callback, milliseconds) and random().
// Returns { join(mapId), leave(), wake(), getId(), move(spot), say(text),
// refresh(), setPartyIds(ids), dispose() }.
export function createLiveMap(callbacks, testParts) {
  let parts = {
    createSocket(address) {
      return new WebSocket(address);
    },
    now() {
      return performance.now();
    },
    makeKey: createLiveKey,
    repeat: repeatSteadily,
    random: Math.random,
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  let map = null;
  let copy = 1;
  let socket = null;
  let myId = "";
  // What proves that id (live-key.js).
  let myKey = null;
  let idMap = null;
  // This player's seat, or null while still listening for who is here.
  let mySeat = null;
  let seatSince = 0;
  // When this player came into this copy, made way for somebody, and answered a
  // claim to their seat.
  let enteredAt = 0;
  let madeWayAt = -Infinity;
  let claimAnsweredAt = -Infinity;
  // The seat from before the connection broke, to take again.
  let lastSeat = null;
  let pathNumber = 0;
  // When anything last came in, and whether an answer to our heartbeat is due.
  let lastHeardAt = 0;
  let isAnswerDue = false;
  // When this player last sent anything, "here", and "want".
  let lastSentAt = -Infinity;
  let lastHereAt = -Infinity;
  let lastWantAt = -Infinity;
  const answerTimes = [];
  // Everybody else by id: { name, colour, seat, ageSeconds, heardAt, place,
  // area, placeAt, pathNumber, recent, metAt, lastProof, provenRecent }.
  const others = new Map();
  const unknownRecent = [];
  // Seats that somebody new claims from one who may be gone: the newest "here"
  // of whoever claims it, and the timer that decides. By seat.
  const claims = new Map();
  // When ids that have gone were last here, and the last proof of each, so that
  // nobody can bring them back with an old one: { at, lastProof }.
  const seenAt = new Map();
  // The ids of party members, who get this player's moves from the party.
  let partyIds = new Set();
  let nextReference = 1;
  let isJoined = false;
  let failures = 0;
  let listenTimer = null;
  let retryTimer = null;
  let hereTimer = null;
  let signOfLifeTimer = null;
  let stopHeartbeat = null;
  let stopKeepUp = null;
  let isDisposed = false;

  const teller = createPathTeller({
    now: parts.now,
    getMap() {
      return map;
    },
    getGap: gapNow,
    send(points, area, isMoving) {
      pathNumber = pathNumber + 1;
      broadcast({ kind: "go", pathNumber, points, area, isMoving });
    },
  });

  // Milliseconds between two of this player's paths: Infinity when everybody
  // else here is in the party, or there is nobody.
  function gapNow() {
    if (!isJoined || mySeat === null) {
      return Infinity;
    }
    for (const id of others.keys()) {
      if (!partyIds.has(id)) {
        return goGapFor(others.size);
      }
    }
    return Infinity;
  }

  /* Telling the screen ------------------------------------------------ */

  // Who is here now, once this player has a seat too.
  function sayOthers() {
    if (mySeat === null && others.size > 0) {
      return;
    }
    const list = [];
    for (const [id, other] of others) {
      list.push({ id, name: other.name, colour: other.colour, place: other.place, area: other.area });
    }
    callbacks.onOthers(list);
  }

  // Somebody was here until now.
  function remember(id, lastProof) {
    if (seenAt.size >= REMEMBERED_MOST) {
      seenAt.delete(seenAt.keys().next().value);
    }
    seenAt.delete(id);
    seenAt.set(id, { at: parts.now(), lastProof });
  }

  // Forgets somebody who left or went quiet, and says so.
  function letGo(id) {
    const { name, lastProof } = others.get(id);
    others.delete(id);
    remember(id, lastProof);
    sayOthers();
    callbacks.onLeave(id, name);
  }

  // Whether somebody new has only just come, and wasn't here a moment ago.
  function hasJustCome(message) {
    const before = seenAt.get(message.id);
    if (before !== undefined && parts.now() - before.at < SHORT_AWAY_MILLISECONDS) {
      return false;
    }
    return mySeat !== null && message.ageSeconds < JUST_COME_SECONDS;
  }

  /* Sending ----------------------------------------------------------- */

  // Sends one Phoenix message, if the connection is up.
  function sendRaw(topic, event, payload) {
    if (socket === null || socket.readyState !== 1) {
      return;
    }
    const reference = String(nextReference);
    nextReference = nextReference + 1;
    socket.send(JSON.stringify({ topic, event, payload, ref: reference, join_ref: "1" }));
  }

  // The channel of this copy of the map.
  function topicNow() {
    return `${TOPIC_START}${map.id}-${copy}`;
  }

  // Goes on under a new id when the old one has a single proof left, which is
  // for its goodbye.
  function renewId() {
    if (myKey.left() > 0) {
      sendOwn({ kind: "bye" });
    }
    myKey = parts.makeKey();
    myId = myKey.id;
    callbacks.onId(myId);
    sayHere();
  }

  // Sends one of our own messages to the others.
  function broadcast(message) {
    if (!isJoined) {
      return;
    }
    if (myKey.left() <= 1 && message.kind !== "bye") {
      renewId();
      if (message.kind === "here") {
        return;
      }
    }
    sendOwn(message);
  }

  // Puts the id on a message, and its proof where it needs one.
  function sendOwn(message) {
    lastSentAt = parts.now();
    let proof = {};
    if (message.kind !== "want" && message.kind !== "go") {
      proof = myKey.next();
    }
    const payload = writeExploreMessage({ ...message, ...proof, id: myId });
    sendRaw(topicNow(), "broadcast", { type: "broadcast", event: EVENT_NAME, payload });
  }

  // Says that this player is here, and where.
  function sayHere() {
    clearTimeout(hereTimer);
    hereTimer = null;
    if (mySeat === null) {
      return;
    }
    const spot = teller.startOfNext(callbacks.getSpot());
    const me = callbacks.getMe();
    lastHereAt = parts.now();
    broadcast({ kind: "here", seat: mySeat, ageSeconds: (parts.now() - seatSince) / 1000, name: me.name, colour: me.colour, place: spot.place, area: spot.area, pathNumber });
  }

  // Says it soon, at most once a second, however often it is asked for.
  function sayHereSoon(wait) {
    if (hereTimer !== null || mySeat === null) {
      return;
    }
    const allowedIn = lastHereAt + HERE_ANSWER_GAP_MILLISECONDS - parts.now();
    hereTimer = setTimeout(sayHere, Math.max(wait, allowedIn));
  }

  // Whether the others may make this player send one more answer.
  function mayAnswer() {
    while (answerTimes.length > 0 && parts.now() - answerTimes[0] >= ANSWERS_MILLISECONDS) {
      answerTimes.shift();
    }
    if (answerTimes.length >= ANSWERS_MOST) {
      return false;
    }
    answerTimes.push(parts.now());
    return true;
  }

  // Answers somebody else. Several questions at once are one answer.
  function answer() {
    if (mySeat !== null && hereTimer === null && mayAnswer()) {
      sayHereSoon(parts.random() * ANSWER_WAIT_MILLISECONDS);
    }
  }

  // Answers somebody who claims this player's seat, however much was asked
  // before: never left out, but one answer may be for many claims.
  function answerClaim() {
    if (hereTimer === null) {
      const wait = Math.max(parts.random() * ANSWER_WAIT_MILLISECONDS, claimAnsweredAt + CLAIM_ANSWER_MILLISECONDS - parts.now());
      claimAnsweredAt = parts.now() + wait;
      sayHereSoon(wait);
    }
  }

  function askWhoIsHere() {
    lastWantAt = parts.now();
    broadcast({ kind: "want" });
  }

  /* Seats ------------------------------------------------------------- */

  // The seat from before if it is still free, else the lowest nobody has, or
  // null when all are taken. Whoever just lost a seat takes any free one: two
  // who both took the lowest would only meet again.
  function freeSeat(isAnyFine) {
    const taken = new Set();
    for (const other of others.values()) {
      taken.add(other.seat);
    }
    if (lastSeat !== null && !taken.has(lastSeat)) {
      return lastSeat;
    }
    const free = [];
    for (let seat = 0; seat < SEATS; seat += 1) {
      if (!taken.has(seat)) {
        free.push(seat);
      }
    }
    if (free.length === 0) {
      return null;
    }
    if (isAnyFine) {
      return free[Math.floor(parts.random() * free.length)];
    }
    return free[0];
  }

  // Takes a seat, or moves on to the next copy when there is none.
  function takeSeat(isAnyFine) {
    listenTimer = null;
    const seat = freeSeat(isAnyFine);
    if (seat === null) {
      if (mySeat === null || !isSettled()) {
        moveOn();
      }
      return;
    }
    const isFirst = mySeat === null;
    mySeat = seat;
    if (seat !== lastSeat) {
      seatSince = parts.now();
      lastSeat = seat;
    }
    if (isFirst) {
      enteredAt = parts.now();
      callbacks.onSeat(seat);
      sayOthers();
      callbacks.onState("here");
      sayHere();
      return;
    }
    // Moved by somebody else's message: that is on the same allowance as
    // answers, so nobody can be made to send without end.
    if (mayAnswer()) {
      sayHere();
    } else {
      sayHereSoon(ANSWERS_MILLISECONDS / ANSWERS_MOST);
    }
  }

  // This copy is full: tries the next one.
  function moveOn() {
    if (mySeat !== null) {
      broadcast({ kind: "bye" });
    }
    lastSeat = null;
    closeSocket();
    if (copy < COPIES_MOST) {
      copy = copy + 1;
      open();
      return;
    }
    copy = 1;
    failures = RETRY_MILLISECONDS.length;
    tryLater();
  }

  /* Reading ----------------------------------------------------------- */

  // Reads one of the others' messages, the cheap checks first.
  function hear(value) {
    if (value === null || typeof value !== "object") {
      return;
    }
    if (value.id === myId) {
      // Our own never come back, so somebody copies the id. Chat and names need a
      // proof; a made-up path doesn't, and saying where we are puts that right.
      if (value.t === "go") {
        answer();
      }
      return;
    }
    const other = others.get(value.id);
    if (other === undefined) {
      if (isFlooding(unknownRecent, parts.now(), UNKNOWN_MESSAGES_MOST)) {
        return;
      }
      hearUnknown(value);
      return;
    }
    if (value.t === "want" || value.t === "go") {
      hearUnproven(value, other);
      return;
    }
    const message = readExploreMessage(value);
    if (message === null || !isTheirs(message, other)) {
      return;
    }
    other.lastProof = { proofNumber: message.proofNumber, proof: message.proof };
    if (isFlooding(other.provenRecent, parts.now(), LIVE_MESSAGES_MOST)) {
      return;
    }
    other.heardAt = parts.now();
    if (message.kind === "here") {
      hearHere(message, other);
    } else if (message.kind === "say" && mySeat !== null) {
      callbacks.onSay(message.id, other.name, message.text);
    } else if (message.kind === "bye") {
      letGo(message.id);
    }
  }

  // Whether a message with a known id comes from its owner. Somebody who copies
  // the id can't use up what its owner may send, only what strangers may.
  function isTheirs(message, other) {
    const missed = message.proofNumber - other.lastProof.proofNumber;
    if (missed > PROOFS_MISSED_MOST && isFlooding(unknownRecent, parts.now(), UNKNOWN_MESSAGES_MOST)) {
      return false;
    }
    return isProven(message, other.lastProof);
  }

  // A question or a path with a known id. Neither proves anything.
  function hearUnproven(value, other) {
    if (isFlooding(other.recent, parts.now(), LIVE_MESSAGES_MOST)) {
      return;
    }
    const message = readExploreMessage(value);
    if (message === null) {
      return;
    }
    other.heardAt = parts.now();
    if (message.kind === "want") {
      answer();
    } else {
      hearGo(message, other);
    }
  }

  // The last proof seen from an id that isn't here, or null for a new one.
  function lastProofOf(id) {
    for (const { message } of claims.values()) {
      if (message.id === id) {
        return { proofNumber: message.proofNumber, proof: message.proof };
      }
    }
    const before = seenAt.get(id);
    if (before === undefined) {
      return null;
    }
    return before.lastProof;
  }

  // A message from an id that isn't here as far as this player knows.
  function hearUnknown(value) {
    if (value.t === "want" || value.t === "here" || value.t === "bye") {
      const message = readExploreMessage(value);
      if (message === null) {
        return;
      }
      if (message.kind === "want") {
        answer();
      } else if (!isProven(message, lastProofOf(message.id))) {
        return;
      } else if (message.kind === "bye") {
        dropClaim(message.id);
      } else {
        hearHere(message, undefined);
      }
      return;
    }
    // Somebody whose "here" got lost. Asked for at most every 15 seconds,
    // whatever ids turn up.
    if ((value.t === "go" || value.t === "say") && mySeat !== null && others.size < SEATS - 1 && parts.now() - lastWantAt >= WANT_AGAIN_MILLISECONDS) {
      if (readExploreMessage(value) !== null) {
        askWhoIsHere();
      }
    }
  }

  // Somebody flew a path.
  function hearGo(message, other) {
    if (message.pathNumber <= other.pathNumber) {
      return;
    }
    other.pathNumber = message.pathNumber;
    tellMove(message.id, other, message.points, message.area, message.isMoving);
  }

  // Tells the screen where somebody goes, and remembers where that ends.
  function tellMove(id, other, points, area, isMoving) {
    let hasJump = area !== other.area;
    let previous = other.place;
    let seconds = (parts.now() - other.placeAt) / 1000;
    let previousTime = 0;
    for (const point of points) {
      if (point.milliseconds > 0) {
        seconds = (point.milliseconds - previousTime) / 1000;
      }
      hasJump = hasJump || isJump(map, previous, point, seconds);
      previousTime = point.milliseconds;
      previous = point;
    }
    other.place = { x: previous.x, y: previous.y, z: previous.z };
    other.area = area;
    other.placeAt = parts.now();
    if (mySeat !== null) {
      callbacks.onMove(id, { points, area, isMoving, isParty: false, gapSeconds: goGapFor(Math.max(1, others.size)) / 1000, isJump: hasJump });
    }
  }

  // Whether somebody else has the better right to this player's seat. Close
  // calls go by id, so both sides decide the same.
  function isSeatTheirs(message) {
    const myAge = Math.round((parts.now() - seatSince) / 1000);
    if (Math.abs(message.ageSeconds - myAge) <= 2) {
      return message.id < myId;
    }
    return message.ageSeconds > myAge;
  }

  // Whether this player has been in this copy for a while.
  function isSettled() {
    return parts.now() - enteredAt >= SETTLED_MILLISECONDS;
  }

  // Whether this player gives up their seat for whoever claims it. Anybody can
  // say they have had it for days, so a settled player seldom does.
  function isMakingWay(message) {
    if (!isSeatTheirs(message)) {
      return false;
    }
    if (!isSettled()) {
      return true;
    }
    const taken = new Set([mySeat]);
    for (const other of others.values()) {
      taken.add(other.seat);
    }
    if (taken.size >= SEATS || parts.now() - madeWayAt < MAKE_WAY_MILLISECONDS) {
      return false;
    }
    madeWayAt = parts.now();
    return true;
  }

  // Whether another person keeps their seat for now when somebody claims it:
  // the claim then waits for a sign of life from them (noteClaim).
  function isHolderKept(message, known, holder) {
    if (parts.now() - holder.metAt >= SETTLED_MILLISECONDS) {
      return true;
    }
    return known === undefined && message.ageSeconds <= holder.ageSeconds + (parts.now() - holder.heardAt) / 1000;
  }

  // Somebody new says they have a seat that another person got before them.
  // They get it when that person says nothing for a while.
  function noteClaim(message, holderId) {
    const claim = claims.get(message.seat);
    if (claim !== undefined) {
      if (claim.message.id === message.id) {
        claim.message = message;
      }
      return;
    }
    const claimedAt = parts.now();
    const timer = setTimeout(() => {
      const { message: newest } = claims.get(message.seat);
      claims.delete(message.seat);
      const holder = others.get(holderId);
      const claimer = others.get(newest.id);
      const isHeld = holder !== undefined && holder.seat === newest.seat;
      if (isHeld && holder.heardAt > claimedAt) {
        return;
      }
      if (isHeld) {
        others.delete(holderId);
        remember(holderId, holder.lastProof);
      }
      if (claimer === undefined) {
        hearHere(newest, undefined);
        return;
      }
      // Somebody known, who may have moved since: only the seat is news, unless
      // yet another person has taken it.
      const isTakenAgain = newest.seat === mySeat || [...others.values()].some((other) => {
        return other !== claimer && other.seat === newest.seat;
      });
      if (!isTakenAgain) {
        claimer.seat = newest.seat;
      }
      if (isHeld) {
        sayOthers();
      }
    }, CLAIM_MILLISECONDS);
    claims.set(message.seat, { message, timer });
  }

  // Whoever claimed a seat has left again.
  function dropClaim(id) {
    for (const [seat, claim] of claims) {
      if (claim.message.id === id) {
        clearTimeout(claim.timer);
        claims.delete(seat);
      }
    }
  }

  // Somebody says they are here. known is what we had of them, or undefined.
  function hearHere(message, known) {
    const isMine = mySeat !== null && message.seat === mySeat;
    if (isMine && !isMakingWay(message)) {
      // They hear it from us, and move.
      answerClaim();
      return;
    }
    let hasLostSomebody = false;
    for (const [id, other] of others) {
      if (id !== message.id && other.seat === message.seat) {
        if (isHolderKept(message, known, other)) {
          noteClaim(message, id);
          return;
        }
        // The other will say which seat they take instead.
        others.delete(id);
        remember(id, other.lastProof);
        hasLostSomebody = true;
      }
    }
    if (known === undefined) {
      others.set(message.id, {
        name: message.name, colour: message.colour, seat: message.seat, ageSeconds: message.ageSeconds, heardAt: parts.now(),
        place: message.place, area: message.area, placeAt: parts.now(), pathNumber: message.pathNumber, recent: [],
        metAt: parts.now(), lastProof: { proofNumber: message.proofNumber, proof: message.proof }, provenRecent: [],
      });
      const isNew = hasJustCome(message);
      sayOthers();
      if (isNew) {
        callbacks.onArrive(message.id, message.name);
      }
    } else {
      updateKnown(message, known, hasLostSomebody);
    }
    if (isMine) {
      lastSeat = null;
      takeSeat(true);
    }
  }

  // Somebody we know says how things are: name, colour, seat and place.
  // hasLostSomebody: another person has just been dropped from the list.
  function updateKnown(message, known, hasLostSomebody) {
    const isChanged = hasLostSomebody || known.name !== message.name || known.colour !== message.colour;
    const { x, y, z } = message.place;
    known.name = message.name;
    known.colour = message.colour;
    known.seat = message.seat;
    known.ageSeconds = message.ageSeconds;
    known.pathNumber = message.pathNumber;
    if (isChanged) {
      sayOthers();
    }
    // A path got lost, so they are somewhere else than we thought.
    if (known.area !== message.area || Math.hypot(x - known.place.x, y - known.place.y, z - known.place.z) > PUT_RIGHT_DISTANCE) {
      tellMove(message.id, known, [{ milliseconds: 0, x, y, z }], message.area, false);
    }
  }

  /* The connection ---------------------------------------------------- */

  // Forgets whoever has gone quiet, and gives a sign of life when nothing else
  // was sent for a while and anybody is there to hear it.
  function keepUp() {
    for (const [id, other] of [...others]) {
      if (parts.now() - other.heardAt > GONE_MILLISECONDS && others.has(id)) {
        letGo(id);
      }
    }
    if (others.size > 0 && parts.now() - lastSentAt >= HERE_STILL_MILLISECONDS) {
      sayHere();
    }
  }

  // Connects to the copy and starts listening.
  function open() {
    let opened = null;
    callbacks.onState("joining");
    try {
      opened = parts.createSocket(REALTIME_ADDRESS);
    } catch (error) {
      tryLater();
      return;
    }
    socket = opened;
    mySeat = null;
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
    if (typeof text !== "string" || text.length > LONGEST_RAW) {
      return;
    }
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
      askWhoIsHere();
      listenTimer = setTimeout(takeSeat, LISTEN_MILLISECONDS, false);
      stopKeepUp = parts.repeat(keepUp, KEEP_UP_MILLISECONDS);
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
    clearTimeout(hereTimer);
    hereTimer = null;
    if (stopHeartbeat !== null) {
      stopHeartbeat();
      stopHeartbeat = null;
    }
    if (stopKeepUp !== null) {
      stopKeepUp();
      stopKeepUp = null;
    }
    for (const claim of claims.values()) {
      clearTimeout(claim.timer);
    }
    claims.clear();
    isJoined = false;
    mySeat = null;
    teller.reset();
    const closing = socket;
    socket = null;
    if (closing !== null) {
      closing.close();
    }
    if (others.size > 0) {
      for (const [id, other] of others) {
        remember(id, other.lastProof);
      }
      others.clear();
      sayOthers();
    }
  }

  // Tries to connect again after a while, longer each time.
  function tryLater() {
    if (map === null || isDisposed) {
      return;
    }
    callbacks.onState("offline");
    const step = Math.min(failures, RETRY_MILLISECONDS.length - 1);
    failures = failures + 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, RETRY_MILLISECONDS[step] * (0.75 + parts.random() * 0.5));
  }

  // Leaves the map, saying goodbye.
  function leave() {
    clearTimeout(retryTimer);
    if (map === null) {
      return;
    }
    // Nobody has heard of somebody without a seat.
    if (mySeat !== null && others.size > 0) {
      broadcast({ kind: "bye" });
    }
    closeSocket();
    map = null;
    lastSeat = null;
  }

  return {
    // Goes to a map (leaving the one before). The same map again is fine.
    join(mapId) {
      const newMap = mapById(mapId);
      if (isDisposed || newMap === null || map === newMap) {
        return;
      }
      leave();
      map = newMap;
      copy = 1;
      failures = 0;
      // Somebody who comes back to the map they rested on is still the same.
      if (idMap !== mapId || myKey.left() <= 1) {
        idMap = mapId;
        myKey = parts.makeKey();
        myId = myKey.id;
      }
      open();
    },
    leave,
    // The player looks at the page again: a connection that was lost while
    // they were away is put right at once, not after the usual wait.
    wake() {
      if (map === null || isDisposed) {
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
    // This player's id on the map being visited.
    getId() {
      return myId;
    },
    // Every frame: where this player is, as { place, area, isMoving }.
    move(spot) {
      if (mySeat !== null) {
        teller.move(spot);
      }
    },
    // Says something to the others. Returns how many are there to read it, or
    // null while there is no connection.
    say(text) {
      if (!isJoined || mySeat === null) {
        return null;
      }
      if (others.size > 0) {
        broadcast({ kind: "say", text });
      }
      return others.size;
    },
    // This player's name or colour changed.
    refresh() {
      if (others.size > 0) {
        sayHereSoon(0);
      }
    },
    // The ids of the party's members among the strangers (a Set).
    setPartyIds(ids) {
      partyIds = ids;
    },
    dispose() {
      leave();
      isDisposed = true;
    },
  };
}
