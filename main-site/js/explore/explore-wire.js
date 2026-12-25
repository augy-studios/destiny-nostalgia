// The messages of Explore: the ones to everybody on a map (live-map.js) and the
// ones inside a party (party-walk.js). Anybody can send anything, so every
// reader here checks each value, copies the parts it knows by name into a new
// object under full names, and returns null for anything odd. The short keys
// are a contract with devices that may run another version of the site: never
// rename them.
//
// To everybody on the map, all with v (version), t (kind) and id (who):
//   want                       who is here?
//   here { s, a, n, c, p, f, q }   I am: my seat, seconds I have had it, my
//                              name or null, colour, place ([x, y, z]), area
//                              and the number of my last path
//   go { q, w, f, m }          my path since the last one: its number (counts
//                              up), 1 to 8 points [milliseconds, x, y, z],
//                              area, and 1 while still moving or 0 when I
//                              stopped at the last point
//   say { m }                  chat
//   bye                        I am leaving
// here, say and bye also carry u and k, the number and the code that prove they
// come from the owner of the id (live-key.js).
//
// In a party, inside the lobby's "game" envelope, which adds the seed:
//   guest -> host   explore-me { h, i, c, k }   here (1) or not (0), my id
//                   among the strangers or "", colour, map counter (-1 unknown)
//   guest -> host   explore-go { k, q, x, y, z, f, m }
//   host -> all     explore-who { p, k, w: [{ pid, n, c, i, x, y, z, f, q, s }] }
//                   the map, its counter, and everybody there; s is the seat
//   host -> all     explore-all { k, w: [[pid, q, x, y, z, f, m], ...] }
//                   only the ones who moved
//   both ways       explore-chat { pid, n, m }  pid and n only from the host

import { readDisplayName } from "../display-names.js";
import { readChatText } from "../fishing/chat.js";
import {
  AREA_COUNT, CHAT_LENGTH_MOST, COLOUR_COUNT, gapTo, JUMP_LEAST, MESSAGE_WINDOW_MILLISECONDS, PATH_MILLISECONDS_MOST,
  PATH_POINTS_MOST, PLACE_MOST, SEATS, topSpeedAt,
} from "./limits.js";
import { KEY_LENGTH } from "./live-key.js";
import { mapById } from "./places.js";

const VERSION = 1;
const LARGEST_NUMBER = 1000000000;
const LONGEST_PID = 64;
const LONGEST_PARTY_NAME = 24;
// Standing still for a long time gives nobody the right to appear anywhere, so
// no more than this counts when a jump is judged.
const JUMP_SECONDS_MOST = 4;

export const PARTY_KINDS = { me: "explore-me", go: "explore-go", who: "explore-who", all: "explore-all", chat: "explore-chat" };

/* ------------------------------------------------------------------ */
/* Single values                                                        */
/* ------------------------------------------------------------------ */

// Whether a value is a plain object.
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Whether a value is a whole number from low to high.
function isWhole(value, low, high) {
  return Number.isInteger(value) && value >= low && value <= high;
}

// Whether three values are somewhere an orb can be.
function isPlace(x, y, z) {
  return [x, y, z].every((value) => {
    return Number.isFinite(value) && Math.abs(value) <= PLACE_MOST;
  });
}

// Whether a value is an id among the strangers.
function isLiveId(value) {
  return typeof value === "string" && /^[a-z0-9]{12}$/.test(value);
}

// Whether a message carries a proof that could be one.
function hasProof(value) {
  return isWhole(value.u, 1, KEY_LENGTH) && typeof value.k === "string" && /^[0-9a-f]{20}$/.test(value.k);
}

// Whether a value can be somebody's id in the party.
function isPid(value) {
  return typeof value === "string" && value !== "" && value.length <= LONGEST_PID;
}

// A stranger's name, or null when there is none fit to show.
function readName(value) {
  const { name, problem } = readDisplayName(value);
  if (problem !== null) {
    return null;
  }
  return name;
}

// A name from the party's host, who has cleaned it already: still cleaned and
// censored here, and never empty.
function readPartyName(value) {
  const name = readChatText(value);
  if (name === null) {
    return "Guardian";
  }
  return Array.from(name).slice(0, LONGEST_PARTY_NAME).join("");
}

// 1 or 0 for the wire.
function flag(value) {
  if (value) {
    return 1;
  }
  return 0;
}

// Metres as they go over the wire: one decimal, and never past the limit, or
// the others would drop the whole message.
export function roundPlace(value) {
  const held = Math.max(-PLACE_MOST, Math.min(PLACE_MOST, value));
  // Adding 0 turns -0 into 0.
  return Math.round(held * 10) / 10 + 0;
}

// Whether somebody sends more than `most` messages within the time. recent is
// the list of when they last did (kept up to date here).
export function isFlooding(recent, now, most) {
  while (recent.length > 0 && now - recent[0] >= MESSAGE_WINDOW_MILLISECONDS) {
    recent.shift();
  }
  if (recent.length >= most) {
    return true;
  }
  recent.push(now);
  return false;
}

// Whether nobody could have flown from one place to the other in this many
// seconds. Such a move is shown as fading out and in, not as a dash.
export function isJump(map, from, to, seconds) {
  const gap = Math.max(gapTo(map, from.x, from.y, from.z), gapTo(map, to.x, to.y, to.z));
  const farthest = Math.max(JUMP_LEAST, 2 * topSpeedAt(gap) * Math.min(seconds, JUMP_SECONDS_MOST));
  return Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) > farthest;
}

/* ------------------------------------------------------------------ */
/* Everybody on the map                                                 */
/* ------------------------------------------------------------------ */

// A path's points as { milliseconds, x, y, z }, or null when any is odd.
function readPath(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > PATH_POINTS_MOST) {
    return null;
  }
  const points = [];
  let previous = -1;
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== 4) {
      return null;
    }
    const [milliseconds, x, y, z] = row;
    if (!isWhole(milliseconds, 0, PATH_MILLISECONDS_MOST) || milliseconds <= previous || !isPlace(x, y, z)) {
      return null;
    }
    previous = milliseconds;
    points.push({ milliseconds, x, y, z });
  }
  if (points[0].milliseconds !== 0) {
    return null;
  }
  return points;
}

function readHere(value) {
  const isSeatFine = isWhole(value.s, 0, SEATS - 1) && Number.isFinite(value.a) && value.a >= 0 && value.a <= 1000000;
  const isPlaceFine = Array.isArray(value.p) && value.p.length === 3 && isPlace(value.p[0], value.p[1], value.p[2]);
  if (!isSeatFine || !isPlaceFine || !isWhole(value.c, 0, COLOUR_COUNT - 1) || !isWhole(value.f, 0, AREA_COUNT - 1) || !isWhole(value.q, 0, LARGEST_NUMBER)) {
    return null;
  }
  return {
    kind: "here",
    id: value.id,
    seat: value.s,
    ageSeconds: value.a,
    name: readName(value.n),
    colour: value.c,
    place: { x: value.p[0], y: value.p[1], z: value.p[2] },
    area: value.f,
    pathNumber: value.q,
    proofNumber: value.u,
    proof: value.k,
  };
}

function readGo(value) {
  const points = readPath(value.w);
  if (points === null || !isWhole(value.q, 0, LARGEST_NUMBER) || !isWhole(value.f, 0, AREA_COUNT - 1) || !isWhole(value.m, 0, 1)) {
    return null;
  }
  return { kind: "go", id: value.id, pathNumber: value.q, points, area: value.f, isMoving: value.m === 1 };
}

// Reads a message from the channel: { kind, id } and, by kind,
//   here   seat, ageSeconds, name (or null), colour, place, area, pathNumber
//   go     pathNumber, points, area, isMoving
//   say    text (censored)
// and for here, say and bye also proofNumber and proof, which are still to be
// tested (live-key.js); or null for anything that isn't one.
export function readExploreMessage(value) {
  if (!isObject(value) || value.v !== VERSION || !isLiveId(value.id)) {
    return null;
  }
  if (value.t === "want") {
    return { kind: "want", id: value.id };
  }
  if (value.t === "go") {
    return readGo(value);
  }
  if (!hasProof(value)) {
    return null;
  }
  if (value.t === "bye") {
    return { kind: "bye", id: value.id, proofNumber: value.u, proof: value.k };
  }
  if (value.t === "here") {
    return readHere(value);
  }
  if (value.t === "say") {
    const text = readChatText(value.m);
    if (text === null) {
      return null;
    }
    return { kind: "say", id: value.id, text, proofNumber: value.u, proof: value.k };
  }
  return null;
}

// Writes a message for the channel: the other way round from
// readExploreMessage.
export function writeExploreMessage(message) {
  const value = { v: VERSION, t: message.kind, id: message.id };
  if (message.kind === "here" || message.kind === "say" || message.kind === "bye") {
    value.u = message.proofNumber;
    value.k = message.proof;
  }
  if (message.kind === "here") {
    value.s = message.seat;
    value.a = Math.round(message.ageSeconds);
    value.n = message.name;
    value.c = message.colour;
    value.p = [roundPlace(message.place.x), roundPlace(message.place.y), roundPlace(message.place.z)];
    value.f = message.area;
    value.q = message.pathNumber;
  }
  if (message.kind === "go") {
    value.q = message.pathNumber;
    value.w = message.points.map((point) => {
      return [point.milliseconds, roundPlace(point.x), roundPlace(point.y), roundPlace(point.z)];
    });
    value.f = message.area;
    value.m = flag(message.isMoving);
  }
  if (message.kind === "say") {
    value.m = Array.from(message.text).slice(0, CHAT_LENGTH_MOST).join("");
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* The party                                                            */
/* ------------------------------------------------------------------ */

export function writePartyMe({ isHere, liveId, colour, mapCounter }) {
  return { kind: PARTY_KINDS.me, h: flag(isHere), i: liveId, c: colour, k: mapCounter };
}

// Returns { isHere, liveId, colour, mapCounter } or null.
export function readPartyMe(data) {
  if (!isObject(data) || data.kind !== PARTY_KINDS.me || !isWhole(data.h, 0, 1) || !isWhole(data.c, 0, COLOUR_COUNT - 1) || !isWhole(data.k, -1, LARGEST_NUMBER)) {
    return null;
  }
  let liveId = "";
  if (isLiveId(data.i)) {
    liveId = data.i;
  }
  return { isHere: data.h === 1, liveId, colour: data.c, mapCounter: data.k };
}

// spot is { place, area, pathNumber, isMoving }.
export function writePartyGo(mapCounter, spot) {
  return {
    kind: PARTY_KINDS.go,
    k: mapCounter,
    q: spot.pathNumber,
    x: roundPlace(spot.place.x),
    y: roundPlace(spot.place.y),
    z: roundPlace(spot.place.z),
    f: spot.area,
    m: flag(spot.isMoving),
  };
}

// Reads the parts every move has, or null.
function readSpot(pathNumber, x, y, z, area, isMoving) {
  if (!isWhole(pathNumber, 0, LARGEST_NUMBER) || !isPlace(x, y, z) || !isWhole(area, 0, AREA_COUNT - 1) || !isWhole(isMoving, 0, 1)) {
    return null;
  }
  return { place: { x, y, z }, area, pathNumber, isMoving: isMoving === 1 };
}

// Returns { mapCounter, spot } or null.
export function readPartyGo(data) {
  if (!isObject(data) || data.kind !== PARTY_KINDS.go || !isWhole(data.k, 0, LARGEST_NUMBER)) {
    return null;
  }
  const spot = readSpot(data.q, data.x, data.y, data.z, data.f, data.m);
  if (spot === null) {
    return null;
  }
  return { mapCounter: data.k, spot };
}

// moves is [{ pid, spot }].
export function writePartyAll(mapCounter, moves) {
  return {
    kind: PARTY_KINDS.all,
    k: mapCounter,
    w: moves.map(({ pid, spot }) => {
      return [pid, spot.pathNumber, roundPlace(spot.place.x), roundPlace(spot.place.y), roundPlace(spot.place.z), spot.area, flag(spot.isMoving)];
    }),
  };
}

// Returns { mapCounter, moves: [{ pid, spot }] } or null. A move that makes no
// sense is left out.
export function readPartyAll(data) {
  if (!isObject(data) || data.kind !== PARTY_KINDS.all || !isWhole(data.k, 0, LARGEST_NUMBER) || !Array.isArray(data.w)) {
    return null;
  }
  const moves = [];
  for (const row of data.w.slice(0, SEATS)) {
    if (!Array.isArray(row) || row.length !== 7 || !isPid(row[0])) {
      continue;
    }
    const [pid, pathNumber, x, y, z, area, isMoving] = row;
    const spot = readSpot(pathNumber, x, y, z, area, isMoving);
    if (spot !== null) {
      moves.push({ pid, spot });
    }
  }
  return { mapCounter: data.k, moves };
}

// people is [{ pid, name, colour, liveId, place, area, pathNumber, seat }].
export function writePartyWho(mapId, mapCounter, people) {
  return {
    kind: PARTY_KINDS.who,
    p: mapId,
    k: mapCounter,
    w: people.map((person) => {
      return {
        pid: person.pid,
        n: person.name,
        c: person.colour,
        i: person.liveId,
        x: roundPlace(person.place.x),
        y: roundPlace(person.place.y),
        z: roundPlace(person.place.z),
        f: person.area,
        q: person.pathNumber,
        s: person.seat,
      };
    }),
  };
}

// Returns { mapId, mapCounter, people } or null when the map isn't one that is
// open. Somebody who makes no sense is left out.
export function readPartyWho(data) {
  if (!isObject(data) || data.kind !== PARTY_KINDS.who || !isWhole(data.k, 0, LARGEST_NUMBER) || !Array.isArray(data.w) || !isOpenMap(data.p)) {
    return null;
  }
  const people = [];
  const seenPids = new Set();
  const seenSeats = new Set();
  for (const entry of data.w.slice(0, SEATS)) {
    if (!isObject(entry) || !isPid(entry.pid) || seenPids.has(entry.pid) || !isWhole(entry.s, 0, SEATS - 1) || seenSeats.has(entry.s) || !isWhole(entry.c, 0, COLOUR_COUNT - 1)) {
      continue;
    }
    const spot = readSpot(entry.q, entry.x, entry.y, entry.z, entry.f, 0);
    if (spot === null) {
      continue;
    }
    let liveId = "";
    if (isLiveId(entry.i)) {
      liveId = entry.i;
    }
    seenPids.add(entry.pid);
    seenSeats.add(entry.s);
    people.push({ pid: entry.pid, name: readPartyName(entry.n), colour: entry.c, liveId, place: spot.place, area: spot.area, pathNumber: spot.pathNumber, seat: entry.s });
  }
  return { mapId: data.p, mapCounter: data.k, people };
}

// person is { pid, name }, given by the host only.
export function writePartyChat(text, person) {
  const data = { kind: PARTY_KINDS.chat, m: Array.from(text).slice(0, CHAT_LENGTH_MOST).join("") };
  if (person !== undefined) {
    data.pid = person.pid;
    data.n = person.name;
  }
  return data;
}

// Returns { pid, name, text }, the text censored, or null. pid is "" when
// there is none.
export function readPartyChat(data) {
  if (!isObject(data) || data.kind !== PARTY_KINDS.chat) {
    return null;
  }
  const text = readChatText(data.m);
  if (text === null) {
    return null;
  }
  let pid = "";
  if (isPid(data.pid)) {
    pid = data.pid;
  }
  return { pid, name: readPartyName(data.n), text };
}

// Whether a value is the id of a map players can go to.
export function isOpenMap(value) {
  if (typeof value !== "string") {
    return false;
  }
  const map = mapById(value);
  return map !== null && map.isOpen;
}
