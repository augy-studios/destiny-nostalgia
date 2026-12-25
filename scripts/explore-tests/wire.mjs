// Checks Explore's messages (js/explore/explore-wire.js): only what a player
// could really send is read, and what is written reads back the same.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  isFlooding, isJump, readExploreMessage, readPartyAll, readPartyChat, readPartyGo, readPartyMe, readPartyWho, roundPlace, writeExploreMessage, writePartyAll,
  writePartyChat, writePartyGo, writePartyMe, writePartyWho,
} from "../../main-site/js/explore/explore-wire.js";
import { createLiveKey, hashNumbers, isProven, KEY_LENGTH } from "../../main-site/js/explore/live-key.js";
import { simplifyPath } from "../../main-site/js/explore/path-teller.js";
import { openMaps } from "../../main-site/js/explore/places.js";

const ID = "abcdefghijkl";
const PROOF = { u: 7, k: "0123456789abcdef0123" };
const HERE = { v: 1, t: "here", id: ID, ...PROOF, s: 2, a: 10, n: "Ana", c: 3, p: [1, 2, 3], f: 0, q: 4 };
const GO = { v: 1, t: "go", id: ID, q: 5, w: [[0, 1, 2, 3], [500, 2, 2, 3]], f: 0, m: 1 };

function overTheWire(value) {
  return JSON.parse(JSON.stringify(value));
}

function testStrangers() {
  const here = { kind: "here", id: ID, seat: 2, ageSeconds: 10, name: "Ana", colour: 3, place: { x: 1.2, y: -0.2, z: 3 }, area: 1, pathNumber: 4, proofNumber: 7, proof: PROOF.k };
  assert.deepEqual(readExploreMessage(overTheWire(writeExploreMessage(here))), here);
  const go = { kind: "go", id: ID, pathNumber: 9, points: [{ milliseconds: 0, x: 0, y: 1, z: 2 }, { milliseconds: 900, x: 4.5, y: 1, z: 2 }], area: 0, isMoving: false };
  assert.deepEqual(readExploreMessage(overTheWire(writeExploreMessage(go))), go);
  const proof = { proofNumber: 7, proof: PROOF.k };
  assert.deepEqual(readExploreMessage(overTheWire(writeExploreMessage({ kind: "want", id: ID }))), { kind: "want", id: ID });
  assert.deepEqual(readExploreMessage(overTheWire(writeExploreMessage({ kind: "bye", id: ID, ...proof }))), { kind: "bye", id: ID, ...proof });
  assert.deepEqual(readExploreMessage(writeExploreMessage({ kind: "say", id: ID, text: "nice shit", ...proof })), { kind: "say", id: ID, text: "nice s***", ...proof });
  assert.equal(readExploreMessage(writeExploreMessage({ kind: "say", id: ID, text: "a".repeat(500), ...proof })).text.length, 160);

  const longPath = Array.from({ length: 9 }, (nothing, index) => { return [index * 10, 0, 0, 0]; });
  const bad = [
    null, 5, "here", [], {}, [HERE], { ...HERE, v: 2 }, { ...HERE, v: "1" }, { ...HERE, id: "short" }, { ...HERE, id: "<b>hello</b>" }, { ...HERE, id: ["abcdefghijkl"] },
    { ...HERE, t: "shout" }, { ...HERE, t: "constructor" }, { ...HERE, s: 8 }, { ...HERE, s: -1 }, { ...HERE, s: 1.5 }, { ...HERE, s: "2" }, { ...HERE, a: -1 },
    { ...HERE, a: "10" }, { ...HERE, a: Infinity }, { ...HERE, c: 7 }, { ...HERE, c: null }, { ...HERE, p: [1, 2] }, { ...HERE, p: [1, 2, 3, 4] }, { ...HERE, p: [1, NaN, 3] },
    { ...HERE, p: [100001, 0, 0] }, { ...HERE, p: { 0: 1, 1: 2, 2: 3, length: 3 } }, { ...HERE, f: 10 }, { ...HERE, q: -1 }, { ...HERE, q: 1e12 },
    { ...GO, w: [] }, { ...GO, w: longPath }, { ...GO, w: "0123" }, { ...GO, w: [[0, 1, 2]] }, { ...GO, w: [[0, 1, 2, 3, 4]] }, { ...GO, w: [[0, 1, 2, "3"]] },
    { ...GO, w: [[5, 1, 2, 3]] }, { ...GO, w: [[0, 1, 2, 3], [0, 1, 2, 3]] }, { ...GO, w: [[0, 1, 2, 3], [300, 1, 2, 3], [200, 1, 2, 3]] }, { ...GO, w: [[0, 1, 2, 3], [4001, 1, 2, 3]] },
    { ...GO, w: [[0, 1e300, 2, 3]] }, { ...GO, w: [null] }, { ...GO, m: 2 }, { ...GO, m: true }, { ...GO, f: "0" }, { ...GO, q: 1.5 }, { ...GO, q: undefined },
    { v: 1, t: "say", id: ID, ...PROOF, m: "" }, { v: 1, t: "say", id: ID, ...PROOF, m: " \u200b " }, { v: 1, t: "say", id: ID, ...PROOF, m: { length: 4 } },
    { v: 1, t: "say", id: ID, m: "hello" }, { v: 1, t: "bye", id: ID }, { ...HERE, u: 0 }, { ...HERE, u: 1501 }, { ...HERE, u: "7" }, { ...HERE, k: "0123" }, { ...HERE, k: "0123456789ABCDEF0123" }, { ...HERE, k: null }, JSON.parse(`{"__proto__":{"v":1,"t":"want","id":"${ID}"}}`),
  ];
  assert.ok(bad.length >= 40);
  for (const value of bad) {
    assert.equal(readExploreMessage(value), null, JSON.stringify(value));
  }

  // Nothing but the known parts gets through, and names are looked at.
  const extra = readExploreMessage(JSON.parse(`{"v":1,"t":"want","id":"${ID}","isParty":true,"__proto__":{"evil":1}}`));
  assert.deepEqual(Object.keys(extra), ["kind", "id"]);
  assert.equal(extra.evil, undefined);
  for (const name of ["<img src=x onerror=alert(1)>", "sh1t", "", 7, null, { a: 1 }]) {
    assert.equal(readExploreMessage({ ...HERE, n: name }).name, null);
  }
}

function testParty() {
  const mapId = openMaps()[0].id;
  const spot = { place: { x: 1.5, y: 2, z: -3 }, area: 0, pathNumber: 7, isMoving: true };
  assert.deepEqual(readPartyGo(overTheWire(writePartyGo(2, spot))), { mapCounter: 2, spot });
  assert.deepEqual(readPartyAll(overTheWire(writePartyAll(2, [{ pid: "host", spot }]))), { mapCounter: 2, moves: [{ pid: "host", spot }] });
  const me = { isHere: true, liveId: ID, colour: 2, mapCounter: -1 };
  assert.deepEqual(readPartyMe(overTheWire(writePartyMe(me))), me);
  assert.equal(readPartyMe({ ...writePartyMe(me), i: "<b>" }).liveId, "");
  const person = { pid: "host", name: "Augy", colour: 1, liveId: "", place: { x: 0, y: 1, z: 2 }, area: 0, pathNumber: 0, seat: 0 };
  assert.deepEqual(readPartyWho(overTheWire(writePartyWho(mapId, 3, [person]))), { mapId, mapCounter: 3, people: [person] });
  assert.deepEqual(readPartyChat(writePartyChat("hello", { pid: "host", name: "Shit\u200bhead" })), { pid: "host", name: "S*******", text: "hello" });
  assert.deepEqual(readPartyChat(writePartyChat("hi")), { pid: "", name: "Guardian", text: "hi" });

  for (const id of ["moon", "", null, "__proto__", ["nessus"]]) {
    assert.equal(readPartyWho(writePartyWho(id, 0, [person])), null, "only maps that are open");
  }
  assert.equal(readPartyWho({ kind: "explore-who", p: mapId, k: 0, w: [null, 4, [], { ...person }] }).people.length, 0);
  assert.equal(readPartyWho(writePartyWho(mapId, 0, [person, person, { ...person, pid: "x" }])).people.length, 1, "one to a seat, one seat each");
  assert.equal(readPartyWho(writePartyWho(mapId, 0, Array.from({ length: 50 }, (nothing, index) => { return { ...person, pid: `p${index}`, seat: index % 9 }; }))).people.length, 8);
  assert.equal(readPartyAll({ kind: "explore-all", k: 0, w: [["a", 1, 0, 0, 0, 0], ["a", 1, 0, "0", 0, 0, 1], ["", 1, 0, 0, 0, 0, 1], null] }).moves.length, 0);
  const badGo = writePartyGo(0, spot);
  for (const bad of [null, {}, { ...badGo, k: -1 }, { ...badGo, q: "1" }, { ...badGo, x: null }, { ...badGo, y: 1e9 }, { ...badGo, m: 3 }, { ...badGo, kind: "fishing-do" }]) {
    assert.equal(readPartyGo(bad), null, JSON.stringify(bad));
  }
  for (const bad of [null, {}, { ...writePartyMe(me), h: true }, { ...writePartyMe(me), c: 9 }, { ...writePartyMe(me), k: -2 }]) {
    assert.equal(readPartyMe(bad), null);
  }
}

function testHelpers() {
  assert.equal(roundPlace(-0.04), 0);
  assert.equal(Object.is(roundPlace(-0.04), 0), true);
  assert.equal(roundPlace(5e6), 100000);
  const map = openMaps()[0];
  const [x, y, z] = map.centre;
  assert.equal(isJump(map, { x, y, z }, { x: x + 7, y, z }, 0.01), false);
  assert.equal(isJump(map, { x, y, z }, { x: x + 9, y, z }, 0.01), true);
  assert.equal(isJump(map, { x, y, z }, { x: x + 60, y, z }, 1), false);
  assert.equal(isJump(map, { x, y, z }, { x: x + 5000, y, z }, 100000), false, "far out everything is fast");
  assert.equal(isJump(map, { x, y, z }, { x: x + map.reach, y, z }, 0.5), true);
  const recent = [];
  let heard = 0;
  for (let count = 0; count < 100; count += 1) {
    if (!isFlooding(recent, count, 12)) {
      heard += 1;
    }
  }
  assert.equal(heard, 12);
  assert.equal(isFlooding(recent, 6000, 12), false);

  // A straight stretch is two points, however many were taken; a wild path is
  // never more than eight and keeps both ends.
  const straight = Array.from({ length: 25 }, (nothing, index) => { return { at: index * 100, place: { x: index * 0.5, y: 0, z: 0 } }; });
  assert.equal(simplifyPath(straight, 0.15).length, 2);
  const wild = Array.from({ length: 40 }, (nothing, index) => { return { at: index * 100, place: { x: Math.sin(index) * 9, y: Math.cos(index * 2) * 9, z: index } }; });
  const kept = simplifyPath(wild, 0.15);
  assert.ok(kept.length <= 8);
  assert.equal(kept[0], wild[0]);
  assert.equal(kept[kept.length - 1], wild[39]);
}

// The proofs of an id (js/explore/live-key.js), with the site's own SHA-256.
function testProofs() {
  for (const text of ["", "abc", "explore-code:0123456789abcdef0123", "a".repeat(55)]) {
    const digest = hashNumbers(text).map((number) => { return number.toString(16).padStart(8, "0"); }).join("");
    assert.equal(digest, createHash("sha256").update(text).digest("hex"));
  }
  const key = createLiveKey();
  assert.match(key.id, /^[a-z0-9]{12}$/);
  assert.notEqual(createLiveKey().id, key.id);
  assert.equal(key.left(), KEY_LENGTH);
  const first = { id: key.id, ...key.next() };
  const second = { id: key.id, ...key.next() };
  assert.ok(isProven(first, null) && isProven(second, null) && isProven(second, first));
  assert.ok(!isProven(first, first) && !isProven(first, second), "each proof counts once");
  assert.ok(!isProven({ ...second, proofNumber: 3 }, first));
  assert.ok(!isProven({ ...first, id: "abcdefghijkl" }, null));
  let last = second;
  while (key.left() > 0) {
    last = { id: key.id, ...key.next() };
  }
  assert.equal(last.proofNumber, KEY_LENGTH);
  assert.ok(isProven(last, null) && isProven(last, second));
}

/** Runs every check of the messages. */
export function testWire() {
  testStrangers();
  testParty();
  testHelpers();
  testProofs();
}
