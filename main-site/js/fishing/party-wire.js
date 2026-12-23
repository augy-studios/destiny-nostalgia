// The messages of a party fishing together, inside the lobby's "game" envelope
// (js/party.js). The host decides who stands where and passes on what each
// player does; party-shore.js uses these. The keys are a contract with devices
// that may run another version of the site: never rename them. Readers return
// null for anything odd.
//
//   guest -> host   { kind: "fishing-me", seed, h, i }
//        h: 1 while the player has the pond open, else 0. i: their id among
//        everybody at the pond (live-pond.js), or "" when they aren't there
//   guest -> host   { kind: "fishing-do", seed, m }
//        m: what they did, a message of live-pond.js
//   host -> all     { kind: "fishing-who", seed, p, c, w: [{ pid, n, b, s, o, i }] }
//        p: the pond. c: 1 when this host passes on party chat. For each one there: n name, b 1 for a bot, s place,
//        o where the bobber is ([x, z] or 0), i as above
//   host -> all     { kind: "fishing-do", seed, pid, m }
//   guest -> host   { kind: "fishing-chat", seed, t }
//   host -> all     { kind: "fishing-chat", seed, pid, n, t }
//        party chat. t: the message. n: who said it

import { readChatText } from "./chat.js";
import { pondById } from "./fish-data.js";
import { isBobberPlace, readLiveMessage, round, writeLiveMessage } from "./live-pond.js";
import { SHORE_PLACES } from "./shore-places.js";

export const FISHING_KINDS = { me: "fishing-me", action: "fishing-do", who: "fishing-who", chat: "fishing-chat" };

const LONGEST_NAME = 24;
// live-pond.js messages say who they are from. Here that is known already, so
// they all carry this.
const NO_ID = "party0000000";
// What a player can do (the rest of live-pond.js's kinds are about its rooms).
const ACTIONS = ["charge", "uncharge", "cast", "bite", "hook", "empty", "reel", "land", "pickup"];

// Whether a value is a plain object.
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// An id among everybody at the pond, or "" for anything else.
function readPondId(value) {
  if (typeof value === "string" && /^[a-z0-9]{12}$/.test(value)) {
    return value;
  }
  return "";
}

// A name from the host, cleaned and censored like chat, and cut to size.
function readName(value) {
  const name = readChatText(value);
  if (name === null) {
    return "Player";
  }
  return Array.from(name).slice(0, LONGEST_NAME).join("");
}

export function writeMe({ isHere, liveId }) {
  let here = 0;
  if (isHere) {
    here = 1;
  }
  return { kind: FISHING_KINDS.me, h: here, i: liveId };
}

export function readMe(data) {
  if (!isObject(data) || data.kind !== FISHING_KINDS.me) {
    return null;
  }
  return { isHere: data.h === 1, liveId: readPondId(data.i) };
}

// action: { kind, ...details } as live-pond.js's tell takes it. pid is given by
// the host only.
export function writeAction(action, pid) {
  const data = { kind: FISHING_KINDS.action, m: writeLiveMessage({ ...action, id: NO_ID }) };
  if (pid !== undefined) {
    data.pid = pid;
  }
  return data;
}

// Returns { pid, action }; pid is "" when there is none.
export function readAction(data) {
  if (!isObject(data) || data.kind !== FISHING_KINDS.action) {
    return null;
  }
  const action = readLiveMessage(data.m);
  if (action === null || !ACTIONS.includes(action.kind)) {
    return null;
  }
  let pid = "";
  if (typeof data.pid === "string") {
    pid = data.pid;
  }
  return { pid, action };
}

// person is { pid, name }, given by the host only.
export function writeChat(text, person) {
  const data = { kind: FISHING_KINDS.chat, t: text };
  if (person !== undefined) {
    data.pid = person.pid;
    data.n = person.name;
  }
  return data;
}

// Returns { pid, name, text }, the text censored; pid is "" when there is none.
export function readChat(data) {
  if (!isObject(data) || data.kind !== FISHING_KINDS.chat) {
    return null;
  }
  const text = readChatText(data.t);
  if (text === null) {
    return null;
  }
  let pid = "";
  if (typeof data.pid === "string") {
    pid = data.pid.slice(0, 64);
  }
  return { pid, name: readName(data.n), text };
}

// people: [{ pid, name, isBot, place, bobber, liveId }].
export function writeWho(pondId, people) {
  return {
    kind: FISHING_KINDS.who,
    p: pondId,
    c: 1,
    w: people.map((person) => {
      let bot = 0;
      if (person.isBot) {
        bot = 1;
      }
      let bobber = 0;
      if (person.bobber !== null) {
        bobber = [round(person.bobber.x), round(person.bobber.z)];
      }
      return { pid: person.pid, n: person.name, b: bot, s: person.place, o: bobber, i: person.liveId };
    }),
  };
}

// Returns { pondId, hasChat, people }. Somebody who makes no sense is left out.
export function readWho(data) {
  if (!isObject(data) || data.kind !== FISHING_KINDS.who || pondById(data.p) === null || !Array.isArray(data.w)) {
    return null;
  }
  const people = [];
  const taken = new Set();
  const seen = new Set();
  for (const entry of data.w.slice(0, SHORE_PLACES)) {
    if (!isObject(entry) || typeof entry.pid !== "string" || entry.pid === "" || entry.pid.length > 64 || seen.has(entry.pid)) {
      continue;
    }
    if (!Number.isInteger(entry.s) || entry.s < 0 || entry.s >= SHORE_PLACES || taken.has(entry.s)) {
      continue;
    }
    let bobber = null;
    if (Array.isArray(entry.o) && isBobberPlace(entry.o[0], entry.o[1])) {
      bobber = { x: entry.o[0], z: entry.o[1] };
    }
    seen.add(entry.pid);
    taken.add(entry.s);
    people.push({ pid: entry.pid, name: readName(entry.n), isBot: entry.b === 1, place: entry.s, bobber, liveId: readPondId(entry.i) });
  }
  return { pondId: data.p, hasChat: data.c === 1, people };
}
