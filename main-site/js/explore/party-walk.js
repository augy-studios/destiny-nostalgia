// A party on a map together: who of the party is there, where each orb is and
// what they say. The host's device keeps it: guests tell the host where they
// go, and the host passes everybody's moves on in one bundle and says who is
// there whenever that changes (and every few seconds, for whoever missed it).
// This goes over the party's own direct connection, which costs nothing. The
// messages are in explore-wire.js.
//
// It lives on while the lobby is shown and the map is put away, so a host who
// looks at the lobby still passes everything on.

import { createChatLimiter, readChatText } from "../fishing/chat.js";
import { repeatSteadily } from "../fishing/steady-timer.js";
import {
  isFlooding, isOpenMap, PARTY_KINDS, readPartyAll, readPartyChat, readPartyGo, readPartyMe, readPartyWho, writePartyAll, writePartyChat, writePartyGo,
  writePartyMe, writePartyWho,
} from "./explore-wire.js";
import { FIRST_COLOUR, GONE_MILLISECONDS, PARTY_GO_MILLISECONDS, PARTY_MESSAGES_MOST, PARTY_SILENT_MILLISECONDS, PARTY_WHO_MILLISECONDS, SEATS } from "./limits.js";
import { mapById } from "./places.js";

const TICK_MILLISECONDS = 1000;
// How often a guest says "still here", so that the host notices a silent one.
const ME_MILLISECONDS = 4000;
// A guest whose host has them wrong says so again, once in this time at most.
const REPAIR_MILLISECONDS = 1000;
// A guest who hears nothing from the host for this long is on their own.
export const HOST_LOST_MILLISECONDS = 20000;
// An orb that says it is still counts as moved from this far on.
const MOVED_DISTANCE = 0.3;

function copyPlace(place) {
  return { x: place.x, y: place.y, z: place.z };
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);
}

// options:
//   isHost, me       whether this device hosts, and this player's party id
//   mapId            where they start
//   send(data)       host: to every guest; guest: to the host. Returns false
//                    when it could not be sent
//   getParty()       host: { players: [{ pid, name }], left: [pid] }. left is
//                    null once the party is over
//   onPeople(people, mapId)   (optional) who is on the map, or the map, changed
// testParts (tests only) can replace now() and repeat(callback, milliseconds),
// which returns a function that stops it.
//
// People are { pid, name, colour, liveId, place, area, pathNumber, seat, isMe },
// this player among them when they are there. Returns:
//   isHost, mapId(), people(), hasChat(), isOver()
//   attach({ onPeople(people), onMove(pid, spot), onSay(pid, name, text),
//        onMap(mapId) })   the map view listens from now on (null: no more). A
//        spot is { place, area, isMoving }
//   setHere(isHere)        this player stepped onto the map, or left it
//   setLiveId(id)          their id among the strangers, or ""
//   setColour(index)
//   move(spot)             every frame: { place, area, isMoving }
//   say(text)              "sent", "alone" or "offline"
//   setMap(mapId)          host: takes everybody to another map
//   onHostMessage(data), onGuestMessage(pid, data)   a message came in
//   sayAll()               tells everybody again (somebody came back)
//   endParty()             this player is out of the party
//   stop()
export function createPartyWalk(options, testParts) {
  let parts = {
    now() {
      return performance.now();
    },
    repeat: repeatSteadily,
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  const { isHost, me } = options;
  let mapId = options.mapId;
  // Counts the maps, so that moves from the last one can be told apart. A
  // guest doesn't know it (-1) until the host has said it.
  let mapCounter = -1;
  if (isHost) {
    mapCounter = 0;
  }
  let isStopped = false;
  let isOver = false;
  let listener = null;
  // This player.
  let isHere = false;
  let liveId = "";
  let colour = FIRST_COLOUR;
  let spot = null;
  // What was last told of this player's moves, when, and its number.
  let toldSpot = null;
  let toldAt = -Infinity;
  let pathNumber = 0;
  // Everybody on the map. A guest has it from the host.
  let people = [];
  let heardHostAt = parts.now();
  let meAt = -Infinity;
  let meCounter = -1;
  let whoAt = -Infinity;
  // Host: everybody in the party by pid: { pid, name, isHere, colour, liveId,
  // place, area, pathNumber, seat, isMoving, isChanged, missingSince, heardAt,
  // recent }.
  const members = new Map();
  const chatLimiter = createChatLimiter();

  // Tells the page how things are now.
  function report() {
    if (typeof options.onPeople === "function") {
      options.onPeople(people, mapId);
    }
    if (listener !== null) {
      listener.onPeople(people);
    }
  }

  // Tells the map view that somebody moved.
  function tellMove(pid, newSpot) {
    if (pid !== me && listener !== null) {
      listener.onMove(pid, newSpot);
    }
  }

  // Where somebody with this seat arrives.
  function startOf(seat) {
    const start = mapById(mapId).starts[seat];
    return { place: { x: start.at[0], y: start.at[1], z: start.at[2] }, area: start.area };
  }

  // Whether this player's orb has to be told again.
  function hasMoved() {
    if (spot === null) {
      return false;
    }
    if (toldSpot === null || spot.isMoving || toldSpot.isMoving || spot.area !== toldSpot.area) {
      return true;
    }
    return distanceBetween(spot.place, toldSpot.place) > MOVED_DISTANCE;
  }

  /* Host ------------------------------------------------------------- */

  function findPlayer(pid) {
    return options.getParty().players.find((player) => {
      return player.pid === pid;
    });
  }

  // Finds or makes the entry of somebody in the party. When all seats are
  // taken, whoever has been missing longest loses theirs. Returns null when
  // nobody is missing.
  function memberFor(pid, name) {
    const known = members.get(pid);
    if (known !== undefined) {
      return known;
    }
    const taken = new Set();
    for (const member of members.values()) {
      taken.add(member.seat);
    }
    let seat = 0;
    while (taken.has(seat)) {
      seat += 1;
    }
    if (seat >= SEATS) {
      const missing = [...members.values()].filter((member) => {
        return member.missingSince !== null;
      }).sort((first, second) => {
        return first.missingSince - second.missingSince;
      });
      if (missing.length === 0) {
        return null;
      }
      seat = missing[0].seat;
      members.delete(missing[0].pid);
    }
    const member = {
      pid, name, isHere: false, colour: FIRST_COLOUR, liveId: "", ...startOf(seat), pathNumber: 0, seat, isMoving: false, isChanged: false, missingSince: null,
      heardAt: parts.now(), recent: [],
    };
    members.set(pid, member);
    return member;
  }

  function isSilent(member) {
    return member.pid !== me && parts.now() - member.heardAt > PARTY_SILENT_MILLISECONDS;
  }

  function peopleHere() {
    const here = [];
    for (const member of members.values()) {
      if (member.isHere && member.missingSince === null && !isSilent(member)) {
        here.push({
          pid: member.pid, name: member.name, colour: member.colour, liveId: member.liveId, place: copyPlace(member.place), area: member.area,
          pathNumber: member.pathNumber, seat: member.seat, isMe: member.pid === me,
        });
      }
    }
    return here.sort((first, second) => {
      return first.seat - second.seat;
    });
  }

  // Passes on where everybody went since the last time, in one message.
  function passMoves() {
    const moves = [];
    for (const member of members.values()) {
      if (member.isChanged && member.isHere) {
        moves.push({ pid: member.pid, spot: member });
      }
      member.isChanged = false;
    }
    if (moves.length > 0 && members.size > 1) {
      options.send(writePartyAll(mapCounter, moves));
    }
  }

  // Tells every guest who is there. The moves go first: the list has the newest
  // places too, so a move that came after it would be taken for an old one.
  function sayWho() {
    passMoves();
    whoAt = parts.now();
    people = peopleHere();
    options.send(writePartyWho(mapId, mapCounter, people));
  }

  // Somebody came, left or changed: everybody is told.
  function changed() {
    sayWho();
    report();
  }

  // Passes on what somebody said.
  function passChat(pid, name, text) {
    options.send(writePartyChat(text, { pid, name }));
    if (pid !== me && listener !== null) {
      listener.onSay(pid, name, text);
    }
  }

  // Follows the party: names, who has gone, and who has gone quiet.
  function followParty() {
    const { players, left } = options.getParty();
    const names = new Map(players.map((player) => {
      return [player.pid, player.name];
    }));
    for (const player of players) {
      memberFor(player.pid, player.name);
    }
    for (const member of [...members.values()]) {
      if (names.has(member.pid)) {
        member.missingSince = null;
        member.name = names.get(member.pid);
        continue;
      }
      if (member.pid === me) {
        continue;
      }
      if (member.missingSince === null) {
        member.missingSince = parts.now();
      }
      if (left === null || left.includes(member.pid) || parts.now() - member.missingSince > GONE_MILLISECONDS) {
        members.delete(member.pid);
      }
    }
    const before = JSON.stringify(people.map(outline));
    if (JSON.stringify(peopleHere().map(outline)) !== before) {
      changed();
    }
  }

  // What the guests have to be told about somebody at once: not where they are.
  function outline(person) {
    return [person.pid, person.name, person.colour, person.liveId, person.seat];
  }

  function hearGuestMe(member, about) {
    member.heardAt = parts.now();
    const isNowHere = about.isHere && about.mapCounter === mapCounter;
    const isFresh = about.mapCounter !== mapCounter;
    if (isFresh || (isNowHere && !member.isHere)) {
      // They start at their seat, and count from the start again.
      Object.assign(member, startOf(member.seat), { pathNumber: 0, isMoving: false, isChanged: false });
    }
    member.isHere = isNowHere;
    member.liveId = about.liveId;
    member.colour = about.colour;
    if (isFresh) {
      // They don't know which map we are on.
      changed();
      return;
    }
    followParty();
  }

  function hearGuestGo(member, move) {
    if (!member.isHere || move.mapCounter !== mapCounter || move.spot.pathNumber <= member.pathNumber) {
      return;
    }
    const wasSilent = isSilent(member);
    member.heardAt = parts.now();
    Object.assign(member, move.spot, { isChanged: true });
    if (wasSilent) {
      followParty();
    }
    tellMove(member.pid, { place: copyPlace(member.place), area: member.area, isMoving: member.isMoving });
  }

  function hearGuest(pid, data) {
    const player = findPlayer(pid);
    if (player === undefined || pid === me) {
      return;
    }
    const member = memberFor(pid, player.name);
    if (member === null || isFlooding(member.recent, parts.now(), PARTY_MESSAGES_MOST)) {
      return;
    }
    if (data.kind === PARTY_KINDS.chat) {
      if (!chatLimiter.allow(pid, parts.now())) {
        return;
      }
      const chat = readPartyChat(data);
      if (chat !== null) {
        passChat(pid, player.name, chat.text);
      }
      return;
    }
    const about = readPartyMe(data);
    if (about !== null) {
      hearGuestMe(member, about);
      return;
    }
    const move = readPartyGo(data);
    if (move !== null) {
      hearGuestGo(member, move);
    }
  }

  // Five times a second: everybody who moved, in one message.
  function sendMoves() {
    const mine = members.get(me);
    if (isHere && hasMoved()) {
      pathNumber += 1;
      Object.assign(mine, { place: copyPlace(spot.place), area: spot.area, isMoving: spot.isMoving, pathNumber, isChanged: true });
      toldSpot = { place: copyPlace(spot.place), area: spot.area, isMoving: spot.isMoving };
    }
    passMoves();
  }

  /* Guest ------------------------------------------------------------ */

  function sayMe() {
    meAt = parts.now();
    meCounter = mapCounter;
    options.send(writePartyMe({ isHere, liveId, colour, mapCounter }));
  }

  // Sends this player's place when it changed, five times a second at most.
  function sendMine() {
    if (!isHere || isOver || mapCounter === -1 || parts.now() - toldAt < PARTY_GO_MILLISECONDS || !hasMoved()) {
      return;
    }
    toldAt = parts.now();
    pathNumber += 1;
    toldSpot = { place: copyPlace(spot.place), area: spot.area, isMoving: spot.isMoving };
    options.send(writePartyGo(mapCounter, { ...toldSpot, pathNumber }));
  }

  // The host says who is there, and on which map.
  function hearWho(who) {
    const hasNewMap = who.mapId !== mapId;
    const isNewCounter = who.mapCounter !== mapCounter;
    const before = people;
    mapId = who.mapId;
    mapCounter = who.mapCounter;
    if (isNewCounter) {
      toldSpot = null;
    }
    if (hasNewMap) {
      // This player isn't there before they have stepped in.
      isHere = false;
      spot = null;
    }
    people = who.people.map((person) => {
      return { ...person, isMe: person.pid === me };
    });
    const mine = people.find((person) => {
      return person.isMe;
    });
    // The host has us wrong: a message got lost, or was about the last map.
    const isWrong = (mine !== undefined) !== isHere || (mine !== undefined && (mine.liveId !== liveId || mine.colour !== colour));
    if (isWrong && (meCounter !== mapCounter || parts.now() - meAt >= REPAIR_MILLISECONDS)) {
      sayMe();
    }
    if (hasNewMap && listener !== null) {
      listener.onMap(mapId);
    }
    if (isNewCounter || JSON.stringify(before.map(outline)) !== JSON.stringify(people.map(outline))) {
      report();
      return;
    }
    // Nobody new: only put right who isn't where we have them.
    for (const person of people) {
      const known = before.find((candidate) => {
        return candidate.pid === person.pid;
      });
      if (person.pathNumber > known.pathNumber) {
        tellMove(person.pid, { place: copyPlace(person.place), area: person.area, isMoving: false });
      }
    }
  }

  function hearAll(all) {
    if (all.mapCounter !== mapCounter) {
      return;
    }
    for (const { pid, spot: newSpot } of all.moves) {
      const person = people.find((candidate) => {
        return candidate.pid === pid;
      });
      if (person !== undefined && newSpot.pathNumber > person.pathNumber) {
        person.place = newSpot.place;
        person.area = newSpot.area;
        person.pathNumber = newSpot.pathNumber;
        tellMove(pid, { place: copyPlace(newSpot.place), area: newSpot.area, isMoving: newSpot.isMoving });
      }
    }
  }

  function hearHost(data) {
    const who = readPartyWho(data);
    if (who !== null) {
      heardHostAt = parts.now();
      hearWho(who);
      return;
    }
    const all = readPartyAll(data);
    if (all !== null) {
      heardHostAt = parts.now();
      hearAll(all);
      return;
    }
    const chat = readPartyChat(data);
    if (chat !== null && chat.pid !== "" && chat.pid !== me && listener !== null) {
      listener.onSay(chat.pid, chat.name, chat.text);
    }
  }

  /* Both ------------------------------------------------------------- */

  function tick() {
    if (isHost) {
      followParty();
      if (parts.now() - whoAt >= PARTY_WHO_MILLISECONDS) {
        sayWho();
      }
      return;
    }
    if (isOver) {
      return;
    }
    sendMine();
    if (isHere && parts.now() - meAt >= ME_MILLISECONDS) {
      sayMe();
    }
    if (people.length > 0 && parts.now() - heardHostAt > HOST_LOST_MILLISECONDS) {
      people = [];
      report();
    }
  }

  // Tells the others about a change to this player.
  function tellAboutMe() {
    if (isStopped || isOver) {
      return;
    }
    if (!isHost) {
      sayMe();
      return;
    }
    Object.assign(members.get(me), { isHere, liveId, colour });
    changed();
  }

  let stopMoves = null;
  if (isHost) {
    const player = findPlayer(me);
    let name = "Host";
    if (player !== undefined) {
      name = player.name;
    }
    memberFor(me, name);
    followParty();
    sayWho();
    stopMoves = parts.repeat(sendMoves, PARTY_GO_MILLISECONDS);
  }
  const stopTicking = parts.repeat(tick, TICK_MILLISECONDS);

  return {
    isHost,
    mapId() {
      return mapId;
    },
    people() {
      return people;
    },
    // Whether this player is out of the party by now.
    isOver() {
      return isOver;
    },
    // Whether party chat works now: for a guest once the host has answered.
    hasChat() {
      return !isStopped && !isOver && mapCounter !== -1;
    },
    attach(newListener) {
      listener = newListener;
      if (listener !== null) {
        listener.onPeople(people);
      }
    },
    setHere(nowHere) {
      if (nowHere === isHere) {
        return;
      }
      isHere = nowHere;
      spot = null;
      toldSpot = null;
      if (isHost) {
        const mine = members.get(me);
        Object.assign(mine, startOf(mine.seat), { isMoving: false, isChanged: false });
      }
      tellAboutMe();
    },
    setLiveId(newLiveId) {
      if (newLiveId !== liveId) {
        liveId = newLiveId;
        if (isHere) {
          tellAboutMe();
        }
      }
    },
    setColour(newColour) {
      if (newColour !== colour) {
        colour = newColour;
        if (isHere) {
          tellAboutMe();
        }
      }
    },
    move(newSpot) {
      if (isStopped || !isHere) {
        return;
      }
      spot = { place: copyPlace(newSpot.place), area: newSpot.area, isMoving: newSpot.isMoving };
      if (!isHost) {
        sendMine();
      }
    },
    say(text) {
      if (isStopped || isOver || readChatText(text) === null) {
        return "offline";
      }
      if (!isHost) {
        if (options.send(writePartyChat(text)) === false) {
          return "offline";
        }
        return "sent";
      }
      if (options.getParty().players.length < 2) {
        return "alone";
      }
      passChat(me, members.get(me).name, text);
      return "sent";
    },
    setMap(newMapId) {
      if (!isHost || isStopped || newMapId === mapId || !isOpenMap(newMapId)) {
        return;
      }
      mapId = newMapId;
      mapCounter += 1;
      isHere = false;
      spot = null;
      toldSpot = null;
      // Nobody is there before they have stepped in.
      for (const member of members.values()) {
        Object.assign(member, startOf(member.seat), { isHere: false, isMoving: false, isChanged: false, pathNumber: 0 });
      }
      sayWho();
      if (listener !== null) {
        listener.onMap(mapId);
      }
      report();
    },
    onGuestMessage(pid, data) {
      if (isHost && !isStopped && data !== null && typeof data === "object") {
        hearGuest(pid, data);
      }
    },
    onHostMessage(data) {
      if (!isHost && !isStopped && !isOver) {
        hearHost(data);
      }
    },
    sayAll() {
      if (isStopped || isOver) {
        return;
      }
      if (isHost) {
        sayWho();
      } else {
        sayMe();
      }
    },
    endParty() {
      if (isHost) {
        followParty();
        return;
      }
      isOver = true;
      people = [];
      report();
    },
    stop() {
      isStopped = true;
      stopTicking();
      if (stopMoves !== null) {
        stopMoves();
      }
      listener = null;
    },
  };
}
