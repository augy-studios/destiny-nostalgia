// Checks js/fishing/live-pond.js with a pretend Realtime service: places on the
// shore, rooms, who sees whom, and messages that are not what they should be.
// Run: node scripts/test-live-pond.mjs
import assert from "node:assert/strict";
import { mock } from "node:test";
import { createLivePond, GONE_MILLISECONDS, HERE_MILLISECONDS, LISTEN_MILLISECONDS, PLACES, readLiveMessage, writeLiveMessage } from "../main-site/js/fishing/live-pond.js";

mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
let now = 0;
// Moves the clock and every timer on together, in small steps.
function pass(milliseconds) {
  for (let done = 0; done < milliseconds; done += 50) {
    now += 50;
    mock.timers.tick(50);
  }
}

// The pretend service: passes each broadcast on to the others in the channel.
const sockets = new Set();
let isServiceUp = true;
let sentCount = 0;
class FakeSocket {
  constructor(address) {
    assert.match(address, /^wss:\/\/[a-z]+\.supabase\.co\/realtime\/v1\/websocket\?apikey=/);
    this.readyState = 0;
    this.topic = null;
    sockets.add(this);
    setTimeout(() => {
      if (this.owner.isStopped) {
        return;
      }
      if (!isServiceUp) {
        this.readyState = 3;
        sockets.delete(this);
        this.onclose();
        return;
      }
      this.readyState = 1;
      this.onopen();
    }, 50);
  }
  send(text) {
    const message = JSON.parse(text);
    sentCount += 1;
    if (message.event === "phx_join") {
      this.topic = message.topic;
      this.onmessage({ data: JSON.stringify({ topic: this.topic, event: "phx_reply", ref: message.ref, payload: { status: "ok", response: {} } }) });
    }
    if (message.event === "heartbeat" && !this.isDead) {
      this.onmessage({ data: JSON.stringify({ topic: "phoenix", event: "phx_reply", ref: message.ref, payload: { status: "ok", response: {} } }) });
    }
    if (message.event === "broadcast" && !this.isDead) {
      for (const socket of [...sockets]) {
        if (socket !== this && socket.topic === message.topic && !socket.isDead) {
          socket.onmessage({ data: JSON.stringify({ topic: message.topic, event: "broadcast", ref: null, payload: message.payload }) });
        }
      }
    }
  }
  close() {
    this.readyState = 3;
    sockets.delete(this);
  }
}

let idCount = 0;
// One player at a pond, and all that player is told.
function newPlayer() {
  const player = { place: null, others: [], moments: [], said: [], id: null };
  player.live = createLivePond(
    {
      onPlace: (place) => { player.place = place; },
      onOthers: (others) => { player.others = others; },
      onMoment: (id, message) => { player.moments.push(message); },
      onSay: (id, name, text) => { player.said.push([id, name, text]); },
    },
    {
      createSocket: (address) => { const socket = new FakeSocket(address); socket.owner = player; return socket; },
      now: () => { return now; },
      makeId: () => { idCount += 1; player.id = `id${String(idCount).padStart(10, "0")}`; return player.id; },
    },
  );
  return player;
}
// The places a player sees taken, in order.
function placesSeen(player) {
  return player.others.map((other) => { return other.place; }).sort();
}

// Alone: the middle, and nobody is told anything.
const first = newPlayer();
first.live.join("edz");
pass(LISTEN_MILLISECONDS + 200);
assert.equal(first.place, 0);
sentCount = 0;
first.live.tell("cast", { x: 0.5, z: -9.5 });
assert.equal(sentCount, 0, "nothing is sent while nobody is there to see it");

// Somebody comes: next place along, and sees the line that is out already.
const second = newPlayer();
second.live.join("edz");
pass(LISTEN_MILLISECONDS + 200);
assert.equal(second.place, 1);
assert.deepEqual(second.others, [{ id: first.id, name: null, place: 0, bobber: { x: 0.5, z: -9.5 }, hasJustCome: true }]);
assert.deepEqual(placesSeen(first), [1]);

// What one does, the other is told, as it happens.
second.live.tell("charge");
second.live.tell("cast", { x: 1.234, z: -10.006 });
second.live.tell("bite");
second.live.tell("hook", { isPerfect: true });
second.live.tell("land", { fishId: "hadrian-koi", weightKilograms: 12.5, isPerfect: true });
second.live.tell("pickup");
assert.deepEqual(first.moments.map((message) => { return message.kind; }), ["charge", "cast", "bite", "hook", "land", "pickup"]);
assert.equal(first.moments[1].x, 1.23);
assert.equal(first.moments[3].isPerfect, true);
assert.equal(first.moments[4].fishId, "hadrian-koi");
assert.equal(second.moments.length, 0, "nobody hears themselves");

// Chat: censored, and with the name they gave when they came.
assert.equal(second.live.say("nice shit"), 1, "one person there to read it");
assert.deepEqual(first.said, [[second.id, null, "nice s***"]]);
assert.equal(second.said.length, 0, "nobody hears themselves");

// Two at the very same moment never keep one place.
const twins = [newPlayer(), newPlayer()];
for (const twin of twins) {
  twin.live.join("edz");
}
pass(LISTEN_MILLISECONDS + 2500);
assert.deepEqual(twins.map((twin) => { return twin.place; }).sort(), [2, 3]);
assert.deepEqual(placesSeen(first), [1, 2, 3]);
assert.equal(first.place, 0, "whoever was there stays where they are");

// The shore fills up, and the seventh gets a stretch of their own.
const late = [newPlayer(), newPlayer(), newPlayer()];
for (const player of late) {
  player.live.join("edz");
  pass(LISTEN_MILLISECONDS * 2 + 500);
}
assert.deepEqual(late.map((player) => { return player.place; }), [4, 5, 0]);
assert.equal(first.others.length, PLACES - 1);
assert.equal(late[2].others.length, 0);

// Another pond is another shore.
const elsewhere = newPlayer();
elsewhere.live.join("nessus");
pass(LISTEN_MILLISECONDS + 200);
assert.equal(elsewhere.place, 0);
assert.equal(elsewhere.others.length, 0);

// Goodbye is told at once; somebody cut off is missed after a while.
twins[0].live.leave();
assert.equal(first.others.length, PLACES - 2);
for (const socket of [...sockets]) {
  if (socket.topic === "realtime:destinycorridors-pond-edz-1") {
    sockets.delete(socket);
  }
}
pass(HERE_MILLISECONDS * 2 + 1000);
assert.equal(first.others.length, PLACES - 2, "the ones still here stay in view");

// The connection drops for a while: alone meanwhile, then back together.
isServiceUp = false;
for (const socket of [...sockets]) {
  sockets.delete(socket);
  socket.readyState = 3;
  socket.onclose();
}
assert.equal(first.others.length, 0);
pass(5000);
isServiceUp = true;
pass(60000);
assert.equal(first.others.length, PLACES - 2);
const everyone = [first, second, twins[1], late[0], late[1]];
assert.equal(new Set(everyone.map((player) => { return player.place; })).size, everyone.length, "still one place each");

// Somebody whose device just stopped is forgotten.
const gone = [...sockets].find((socket) => { return socket.topic === "realtime:destinycorridors-pond-edz-0"; });
sockets.delete(gone);
gone.owner.isStopped = true;
gone.readyState = 3;
pass(GONE_MILLISECONDS + HERE_MILLISECONDS + 1000);
const stillHere = everyone.filter((player) => { return player.others.length > 0; });
assert.equal(stillHere.length, 4);
for (const player of stillHere) {
  assert.equal(player.others.length, 3);
}

// A phone in a pocket: the connection dies without a word. The others keep
// seeing the rod, and the player gets the same place back on returning.
const pocket = stillHere[0];
const friend = stillHere[1];
const placeBefore = pocket.place;
const idBefore = pocket.live.getId();
const heldSocket = [...sockets].find((socket) => { return socket.topic === "realtime:destinycorridors-pond-edz-0" && socket.owner === pocket; });
heldSocket.isDead = true;
now += 100000;
assert.equal(friend.others.length, 3);
pocket.live.wake();
pass(4000 + LISTEN_MILLISECONDS + 500);
assert.equal(pocket.place, placeBefore);
assert.equal(pocket.live.getId(), idBefore);
assert.equal(pocket.others.length, 3);
assert.equal(friend.others.length, 3);
// Without a wake the heartbeat finds out by itself, and a quick look away changes nothing.
const socketNow = [...sockets].find((socket) => { return socket.owner === pocket; });
pocket.live.wake();
pass(5000);
assert.equal([...sockets].find((socket) => { return socket.owner === pocket; }), socketNow);
socketNow.isDead = true;
pass(60000);
assert.notEqual([...sockets].find((socket) => { return socket.owner === pocket; }), socketNow);
assert.equal(pocket.place, placeBefore);

// Only what a player could really send is read.
const id = "abcdefghijkl";
const good = { v: 1, t: "here", id, s: 2, a: 10, o: [1, -9] };
assert.deepEqual(readLiveMessage(good), { kind: "here", id, place: 2, ageSeconds: 10, bobber: { x: 1, z: -9 }, name: null });
for (const bad of [
  null, 5, "here", {}, { ...good, v: 2 }, { ...good, id: "<b>hello</b>" }, { ...good, id: "short" }, { ...good, s: PLACES }, { ...good, s: 1.5 },
  { ...good, a: -1 }, { ...good, a: "10" }, { ...good, t: "shout" }, { v: 1, t: "cast", id, x: 900, z: -9 }, { v: 1, t: "cast", id, x: 0, z: 5 },
  { v: 1, t: "cast", id, x: NaN, z: -9 }, { v: 1, t: "land", id, f: "not-a-fish", k: 5 }, { v: 1, t: "land", id, f: "hadrian-koi", k: 4000 },
]) {
  assert.equal(readLiveMessage(bad), null, JSON.stringify(bad));
}
assert.equal(readLiveMessage({ ...good, o: ["x", 3] }).bobber, null);
assert.equal(readLiveMessage({ ...good, nick: "Somebody" }).nick, undefined, "nothing else gets through");
const written = writeLiveMessage({ kind: "land", id, fishId: "hadrian-koi", weightKilograms: 3.5, isPerfect: false });
assert.deepEqual(readLiveMessage(written), { kind: "land", id, fishId: "hadrian-koi", weightKilograms: 3.5, isPerfect: false, name: null });

// Somebody who sends far too much is only heard now and then.
const [loud, listener] = stillHere;
listener.moments.length = 0;
for (let count = 0; count < 500; count += 1) {
  loud.live.tell("bite");
}
assert.ok(listener.moments.length < 30, `heard ${listener.moments.length}`);

for (const player of [...everyone, late[2], elsewhere]) {
  player.live.dispose();
}
console.log("live pond: ok");
process.exit(0);
