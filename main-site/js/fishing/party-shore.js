// A party's shore: who of the party is at the pond, where each one stands, and
// what they do, live. The host's device keeps it: guests tell the host what
// they do and the host passes it on to everybody, runs the bots, and says who
// is there whenever that changes (and every few seconds, for a message that got
// lost). The messages are in party-wire.js.

import { createChatLimiter } from "./chat.js";
import { pondById } from "./fish-data.js";
import { BOT_NAMES, startFishingBot } from "./fishing-bot.js";
import { isFlooding } from "./live-pond.js";
import { readAction, readChat, readMe, readWho, writeAction, writeChat, writeMe, writeWho } from "./party-wire.js";
import { lowestFreePlace, SHORE_PLACES } from "./shore-places.js";
import { sharedClock } from "./shared-clock.js";
import { makePondWeatherPlan, weatherAt } from "./weather.js";

const TICK_MILLISECONDS = 1000;
const REPEAT_MILLISECONDS = 5000;
// A guest who lost their connection (a phone in a pocket) keeps their place
// this long. One who left the party is gone at once.
export const RETURN_MILLISECONDS = 150000;
// A guest who hears nothing from the host for this long is on their own.
export const HOST_LOST_MILLISECONDS = 20000;

// options:
//   isHost, me       whether this device hosts, and this player's party id
//   pondId           where they start
//   botCount         host: how many bots the host asked for
//   send(data)       host: to every guest; guest: to the host. Returns false
//                    when it could not be sent
//   getParty()       host: { players: [{ pid, name }], left: [pid] }. left is
//                    null once the party is over
//   onPeople(people, pondId)   (optional) who is at the pond, or the pond, changed
// testParts (tests only) can replace now(), repeat(callback, milliseconds),
// which returns a function that stops it, and startBot(options).
// Returns an object with:
//   isHost, getPondId()
//   onPondChange(handler)     handler() is called when the party moves on
//   listen({ onChange(state), onAction(pid, action), onSay(pid, name, text) })
//        all are called from now on, onChange at once as well. state is { pondId, place, people,
//        others }: this player's place (null when not there yet), everybody at
//        the pond as { pid, name, isBot, place, bobber, liveId, isMe }, and
//        those without this player, with hasJustCome
//   arrive(liveId), leave()   this player opened or closed the pond. liveId is
//        their id among everybody at the pond, or ""
//   tell(kind, details)       this player did something
//   hasChat()                 whether party chat works now
//   say(text)                 party chat. Returns "sent", "alone" (nobody else
//        is in the party) or "offline"
//   changePond(pondId)        host: takes everybody to another pond
//   hear(from, data)          a message came in
//   sayAll()                  host: tells everybody again (somebody came back)
//   endParty()                guest: they are out of the party, so the rest go
//   stop()
export function createPartyShore(options, testParts) {
  let parts = {
    now() {
      return performance.now();
    },
    repeat(callback, milliseconds) {
      const timer = setInterval(callback, milliseconds);
      return function stopRepeating() {
        clearInterval(timer);
      };
    },
    startBot: startFishingBot,
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  const { isHost, me } = options;
  let pondId = options.pondId;
  let isStopped = false;
  let listener = null;
  let pondHandler = null;
  let toldPondId = options.pondId;
  // This player.
  let isHere = false;
  let liveId = "";
  // Whether the host passes on party chat.
  let hasChat = isHost;
  // Everybody at the pond, as listen's `people`. A guest has it from the host.
  let people = [];
  // Who was there the last time the listener was told, to know who is new.
  let toldPids = null;
  // Host: { pid, name, isBot, isHere, place, bobber, liveId, missingSince,
  // recent, bot } by pid. A guest's place stays theirs while they look away.
  const members = new Map();
  const chatLimiter = createChatLimiter();
  let saidAt = -Infinity;
  let heardHostAt = parts.now();
  let weatherPlan = null;

  // Tells the screen how things are now.
  function report() {
    if (typeof options.onPeople === "function") {
      options.onPeople(people, pondId);
    }
    if (listener === null) {
      return;
    }
    const others = [];
    let place = null;
    const pids = new Set();
    for (const person of people) {
      pids.add(person.pid);
      if (person.isMe) {
        place = person.place;
        continue;
      }
      others.push({ ...person, hasJustCome: toldPids !== null && !toldPids.has(person.pid) });
    }
    toldPids = pids;
    listener.onChange({ pondId, place, people: people.slice(), others });
    if (pondId !== toldPondId) {
      toldPondId = pondId;
      if (pondHandler !== null) {
        pondHandler();
      }
    }
  }

  // Where somebody's bobber is after what they just did.
  function followBobber(person, action) {
    if (action.kind === "cast") {
      person.bobber = { x: action.x, z: action.z };
    }
    if (["hook", "empty", "reel", "land"].includes(action.kind)) {
      person.bobber = null;
    }
  }

  /* Host ------------------------------------------------------------- */

  function peopleHere() {
    const here = [];
    for (const member of members.values()) {
      if (member.isHere) {
        here.push({ pid: member.pid, name: member.name, isBot: member.isBot, place: member.place, bobber: member.bobber, liveId: member.liveId, isMe: member.pid === me });
      }
    }
    return here.sort((first, second) => {
      return first.place - second.place;
    });
  }

  // Tells every guest who is there.
  function say() {
    saidAt = parts.now();
    options.send(writeWho(pondId, people));
  }

  // Somebody came, left or moved: everybody is told.
  function changed() {
    people = peopleHere();
    say();
    report();
  }

  // Passes on what somebody did.
  function pass(member, action) {
    followBobber(member, action);
    options.send(writeAction(action, member.pid));
    if (member.pid !== me && listener !== null) {
      listener.onAction(member.pid, action);
    }
  }

  // Passes on what somebody said.
  function passChat(pid, name, text) {
    options.send(writeChat(text, { pid, name }));
    if (pid !== me && listener !== null) {
      listener.onSay(pid, name, text);
    }
  }

  // The lowest place nobody has.
  function freePlace() {
    const taken = new Set();
    for (const member of members.values()) {
      taken.add(member.place);
    }
    return lowestFreePlace(taken, SHORE_PLACES);
  }

  // The pond's weather now, for what the bots catch.
  function catchWeather() {
    if (weatherPlan === null) {
      weatherPlan = makePondWeatherPlan(pondId);
    }
    return weatherAt(weatherPlan, sharedClock.now()).catchWeather;
  }

  // How many people of the party are at the pond, for what the bots catch.
  function guardianCount() {
    return [...members.values()].filter((member) => {
      return !member.isBot && member.isHere;
    }).length;
  }

  function startBot(member) {
    member.bot = parts.startBot({
      place: member.place,
      pondId,
      wallClock: sharedClock.now,
      getWeather: catchWeather,
      getGuardianCount: guardianCount,
      onAction(action) {
        pass(member, action);
      },
    });
  }

  function removeMember(member) {
    if (member.bot !== null) {
      member.bot.stop();
    }
    members.delete(member.pid);
  }

  // Finds or makes the entry of somebody in the party, giving them a place.
  // People go before bots: with no place left, the last bot makes room.
  function memberFor(pid, name) {
    const known = members.get(pid);
    if (known !== undefined) {
      return known;
    }
    if (freePlace() === null) {
      const all = [...members.values()];
      const bots = all.filter((member) => {
        return member.isBot;
      });
      // Then a place kept for somebody who lost their connection.
      const away = all.filter((member) => {
        return !member.isBot && member.pid !== me && nameOf(member.pid) === null;
      });
      const [leaving] = [...bots.reverse(), ...away];
      if (leaving === undefined) {
        return null;
      }
      removeMember(leaving);
    }
    const member = { pid, name, isBot: false, isHere: false, place: freePlace(), bobber: null, liveId: "", missingSince: null, recent: [], bot: null };
    members.set(pid, member);
    return member;
  }

  // The bots the host asked for, as far as there is room for them.
  function addBots() {
    const { players } = options.getParty();
    const count = Math.min(options.botCount, BOT_NAMES.length, SHORE_PLACES - players.length);
    for (let index = 0; index < count; index += 1) {
      const member = memberFor(`bot-${index + 1}`, `${BOT_NAMES[index]} (bot)`);
      member.isBot = true;
      member.isHere = true;
      startBot(member);
    }
  }

  // Follows the party: names, and who has gone.
  function followParty() {
    const { players, left } = options.getParty();
    const names = new Map(players.map((player) => {
      return [player.pid, player.name];
    }));
    let hasChanged = false;
    for (const member of [...members.values()]) {
      if (member.isBot || member.pid === me) {
        const name = names.get(member.pid);
        if (member.pid === me && name !== undefined && name !== member.name) {
          member.name = name;
          hasChanged = true;
        }
        continue;
      }
      if (names.has(member.pid)) {
        member.missingSince = null;
        if (member.name !== names.get(member.pid)) {
          member.name = names.get(member.pid);
          hasChanged = true;
        }
        continue;
      }
      if (member.missingSince === null) {
        member.missingSince = parts.now();
      }
      if (left === null || left.includes(member.pid) || parts.now() - member.missingSince > RETURN_MILLISECONDS) {
        hasChanged = hasChanged || member.isHere;
        removeMember(member);
      }
    }
    if (hasChanged) {
      changed();
    }
  }

  function nameOf(pid) {
    const player = options.getParty().players.find((candidate) => {
      return candidate.pid === pid;
    });
    if (player === undefined) {
      return null;
    }
    return player.name;
  }

  function hearGuest(from, data) {
    const name = nameOf(from);
    if (name === null) {
      return;
    }
    const chat = readChat(data);
    if (chat !== null) {
      if (chatLimiter.allow(from, parts.now())) {
        passChat(from, name, chat.text);
      }
      return;
    }
    const about = readMe(data);
    if (about !== null) {
      const member = memberFor(from, name);
      if (member === null) {
        return;
      }
      if (member.isHere !== about.isHere || member.liveId !== about.liveId) {
        member.isHere = about.isHere;
        member.liveId = about.liveId;
        if (!about.isHere) {
          member.bobber = null;
        }
        changed();
      } else {
        // They ask because they have missed something.
        say();
      }
      return;
    }
    const heard = readAction(data);
    const member = members.get(from);
    if (heard === null || member === undefined || !member.isHere || isFlooding(member.recent, parts.now())) {
      return;
    }
    pass(member, heard.action);
  }

  /* Guest ------------------------------------------------------------ */

  function sayMe() {
    options.send(writeMe({ isHere, liveId }));
  }

  function hearHost(data) {
    const who = readWho(data);
    if (who !== null) {
      heardHostAt = parts.now();
      const before = JSON.stringify([pondId, hasChat, people]);
      pondId = who.pondId;
      // An older version of the site on the host's side has no party chat.
      hasChat = who.hasChat;
      people = who.people.map((person) => {
        return { ...person, isMe: person.pid === me };
      });
      const mine = people.find((person) => {
        return person.isMe;
      });
      let toldId = "";
      if (mine !== undefined) {
        toldId = mine.liveId;
      }
      // The host has us wrong (a message got lost, or we were away).
      if ((mine !== undefined) !== isHere || (isHere && toldId !== liveId)) {
        sayMe();
      }
      if (JSON.stringify([pondId, hasChat, people]) !== before) {
        report();
      }
      return;
    }
    const chat = readChat(data);
    if (chat !== null) {
      if (chat.pid !== "" && chat.pid !== me && listener !== null) {
        listener.onSay(chat.pid, chat.name, chat.text);
      }
      return;
    }
    const heard = readAction(data);
    if (heard === null || heard.pid === me) {
      return;
    }
    const person = people.find((candidate) => {
      return candidate.pid === heard.pid;
    });
    if (person === undefined) {
      return;
    }
    heardHostAt = parts.now();
    followBobber(person, heard.action);
    if (listener !== null) {
      listener.onAction(heard.pid, heard.action);
    }
  }

  /* Both ------------------------------------------------------------- */

  function tick() {
    if (isHost) {
      followParty();
      if (parts.now() - saidAt >= REPEAT_MILLISECONDS) {
        people = peopleHere();
        say();
      }
      return;
    }
    if (people.length > 0 && parts.now() - heardHostAt > HOST_LOST_MILLISECONDS) {
      people = [];
      report();
    }
  }

  // This player opened or closed the pond.
  function setHere(nowHere, newLiveId) {
    if (isStopped || (isHere === nowHere && liveId === newLiveId)) {
      return;
    }
    isHere = nowHere;
    liveId = newLiveId;
    if (!isHost) {
      sayMe();
      return;
    }
    const member = members.get(me);
    member.isHere = isHere;
    member.liveId = liveId;
    if (!isHere) {
      member.bobber = null;
    }
    changed();
  }

  if (isHost) {
    let myName = nameOf(me);
    if (myName === null) {
      myName = "Host";
    }
    memberFor(me, myName);
    // People first, so they stand together and the bots further out.
    for (const player of options.getParty().players) {
      memberFor(player.pid, player.name);
    }
    addBots();
    changed();
  }
  const stopTicking = parts.repeat(tick, TICK_MILLISECONDS);

  return {
    isHost,
    getPondId() {
      return pondId;
    },
    onPondChange(handler) {
      pondHandler = handler;
    },
    listen(newListener) {
      listener = newListener;
      toldPids = null;
      report();
    },
    arrive(newLiveId) {
      setHere(true, newLiveId);
    },
    leave() {
      setHere(false, "");
    },
    tell(kind, details) {
      if (isStopped || !isHere) {
        return;
      }
      const action = { ...details, kind };
      if (isHost) {
        pass(members.get(me), action);
      } else {
        options.send(writeAction(action));
      }
    },
    hasChat() {
      return hasChat && !isStopped;
    },
    say(text) {
      if (!isHost) {
        if (options.send(writeChat(text)) === false) {
          return "offline";
        }
        return "sent";
      }
      if (options.getParty().players.length < 2) {
        return "alone";
      }
      passChat(me, nameOf(me), text);
      return "sent";
    },
    changePond(newPondId) {
      if (!isHost || isStopped || newPondId === pondId || pondById(newPondId) === null) {
        return;
      }
      pondId = newPondId;
      weatherPlan = null;
      for (const member of members.values()) {
        member.bobber = null;
        if (member.bot !== null) {
          member.bot.stop();
          startBot(member);
        }
      }
      changed();
    },
    hear(from, data) {
      if (isStopped) {
        return;
      }
      if (isHost && from !== me) {
        hearGuest(from, data);
      } else if (!isHost && from === "host") {
        hearHost(data);
      }
    },
    sayAll() {
      if (isHost && !isStopped) {
        say();
      } else if (!isStopped) {
        sayMe();
      }
    },
    endParty() {
      if (isHost) {
        return;
      }
      people = [];
      hasChat = false;
      report();
    },
    stop() {
      isStopped = true;
      stopTicking();
      listener = null;
      pondHandler = null;
      for (const member of members.values()) {
        if (member.bot !== null) {
          member.bot.stop();
        }
      }
    },
  };
}
