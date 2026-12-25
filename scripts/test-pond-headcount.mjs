// Checks js/fishing/pond-headcount.js with a pretend Realtime service: who is counted
// and where, coming and going, a lost connection, and entries that are not what they
// should be. Run: node scripts/test-pond-headcount.mjs
import assert from "node:assert/strict";
import { mock } from "node:test";
import { createHeadcount, headcountText, LINGER_MILLISECONDS } from "../main-site/js/fishing/pond-headcount.js";

mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
// Moves every timer on, in small steps so that one can set off the next.
function pass(milliseconds) {
  for (let done = 0; done < milliseconds; done += 50) {
    mock.timers.tick(50);
  }
}

// The pretend service: one channel that knows who is where, like Realtime's presence.
const sockets = new Set();
const present = new Map();
let isServiceUp = true;
// The only thing a player may tell the channel.
let toldField = "pond";
let referenceCount = 0;
function tellAll(joins, leaves) {
  for (const socket of [...sockets]) {
    if (socket.isJoined) {
      socket.receive("presence_diff", { joins, leaves });
    }
  }
}
class FakeSocket {
  constructor(address) {
    assert.match(address, /^wss:\/\/[a-z]+\.supabase\.co\/realtime\/v1\/websocket\?apikey=/);
    this.readyState = 0;
    this.isJoined = false;
    sockets.add(this);
    setTimeout(() => {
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
  receive(event, payload, topic = this.topic) {
    this.onmessage({ data: JSON.stringify({ topic, event, ref: null, payload }) });
  }
  send(text) {
    const message = JSON.parse(text);
    if (message.event === "phx_join") {
      this.topic = message.topic;
      this.key = message.payload.config.presence.key;
      this.receive("phx_reply", { status: "ok", response: {} });
      this.isJoined = true;
      this.receive("presence_state", Object.fromEntries(present));
    }
    if (message.event === "heartbeat" && !this.isDead) {
      this.receive("phx_reply", { status: "ok", response: {} }, "phoenix");
    }
    if (message.event === "presence") {
      const leaves = this.forget();
      const joins = {};
      if (message.payload.event === "track") {
        assert.deepEqual(Object.keys(message.payload.payload), [toldField], "nothing but the place is sent");
        referenceCount += 1;
        joins[this.key] = { metas: [{ phx_ref: `r${referenceCount}`, ...message.payload.payload }] };
        present.set(this.key, joins[this.key]);
      }
      tellAll(joins, leaves);
    }
  }
  forget() {
    const leaves = {};
    if (present.has(this.key)) {
      leaves[this.key] = present.get(this.key);
      present.delete(this.key);
    }
    return leaves;
  }
  close() {
    this.readyState = 3;
    sockets.delete(this);
    tellAll({}, this.forget());
  }
}

let idCount = 0;
function newPlayer(otherCount) {
  const player = { countAt: null, hasFailed: false };
  player.headcount = createHeadcount(
    { onCounts: (countAt, hasFailed) => { player.countAt = countAt; player.hasFailed = hasFailed; } },
    {
      createSocket: (address) => { return new FakeSocket(address); },
      makeId: () => { idCount += 1; return `person${idCount}`; },
      repeat: (callback, milliseconds) => { const timer = setInterval(callback, milliseconds); return () => { clearInterval(timer); }; },
    },
    otherCount,
  );
  return player;
}

// Somebody who only looks isn't counted.
const looker = newPlayer();
looker.headcount.watch();
assert.equal(looker.countAt, null, "nothing to show yet");
pass(100);
assert.equal(looker.countAt("edz"), 0);

// People at ponds are, whichever way they fish.
const players = [newPlayer(), newPlayer(), newPlayer()];
players[0].headcount.fishAt("edz");
players[1].headcount.fishAt("edz");
players[2].headcount.fishAt("nessus");
pass(100);
assert.equal(looker.countAt("edz"), 2);
assert.equal(looker.countAt("nessus"), 1);
assert.equal(players[0].countAt("edz"), 2, "a player sees themselves counted");

// Moving on counts them at the new pond only.
players[1].headcount.fishAt("nessus");
assert.equal(looker.countAt("edz"), 1);
assert.equal(looker.countAt("nessus"), 2);
players[1].headcount.leavePond();
assert.equal(looker.countAt("nessus"), 1);
players[1].headcount.watch();
pass(LINGER_MILLISECONDS * 2);
assert.equal(players[1].countAt("nessus"), 1, "from a pond to the picker on the same connection");
assert.equal(sockets.size, 4);

// Closing the page, or not needing it any more, lets go of the connection.
players[2].headcount.close();
assert.equal(looker.countAt("nessus"), 0);
players[1].headcount.unwatch();
pass(LINGER_MILLISECONDS - 100);
assert.equal(sockets.size, 3);
pass(200);
assert.equal(sockets.size, 2);
// Whoever kept the function from before may still ask, and gets no error.
assert.equal(players[1].countAt("nessus"), 0);

// Nonsense in the channel is left out, and one person counts once.
const lookerSocket = [...sockets][0];
lookerSocket.receive("presence_diff", {
  joins: {
    a: { metas: [{ phx_ref: "x1", pond: "nowhere" }] }, b: { metas: "no" }, c: null, d: { metas: [null, { pond: "edz" }, { phx_ref: 5, pond: "edz" }] },
    e: { metas: [{ phx_ref: "x2", pond: "nessus" }, { phx_ref: "x3", pond: "edz" }] },
  },
  leaves: null,
});
assert.equal(looker.countAt("edz"), 2);
assert.equal(looker.countAt("nessus"), 0);
lookerSocket.receive("presence_diff", { joins: {}, leaves: { e: { metas: [{ phx_ref: "x3", pond: "edz" }] }, f: {} } });
assert.equal(looker.countAt("nessus"), 1);
lookerSocket.onmessage({ data: "not json" });
lookerSocket.receive("presence_diff", { joins: { g: { metas: [{ phx_ref: "x4", pond: "edz" }] } }, leaves: {} }, "realtime:other");
assert.equal(looker.countAt("edz"), 1);

// A dead connection is noticed by its silence, and a new one starts again.
lookerSocket.isDead = true;
for (let waited = 0; waited < 25000 * 2 + 100 && looker.countAt !== null; waited += 50) {
  pass(50);
}
assert.equal(looker.countAt, null);
assert.equal(looker.hasFailed, true);
pass(3000);
assert.equal(looker.countAt("edz"), 1);

// No service at all: it keeps trying, more slowly each time, and comes back by itself.
isServiceUp = false;
for (const socket of [...sockets]) {
  socket.onclose();
  sockets.delete(socket);
  socket.forget();
}
pass(60000);
assert.equal(looker.countAt, null);
isServiceUp = true;
looker.headcount.wake();
pass(100);
assert.notEqual(looker.countAt, null, "looking at the page again tries at once");
pass(80000);
assert.equal(looker.countAt("edz"), 1, "the player at the pond is counted again");

assert.equal(headcountText(0), "0 Guardians fishing at this location");
assert.equal(headcountText(1), "1 Guardian fishing at this location");
assert.equal(headcountText(3), "3 Guardians fishing at this location");
looker.headcount.close();
players[0].headcount.close();
assert.equal(sockets.size, 0);

// Explore counts its maps the same way, on a channel of its own.
present.clear();
toldField = "map";
const exploreCount = {
  topic: "realtime:destinycorridors-explorers",
  field: "map",
  isPlace: (id) => { return id === "restricted" || id === "nessus"; },
  words: "exploring here",
};
const explorer = newPlayer(exploreCount);
const mapLooker = newPlayer(exploreCount);
mapLooker.headcount.watch();
explorer.headcount.fishAt("restricted");
pass(200);
for (const socket of sockets) {
  assert.equal(socket.topic, "realtime:destinycorridors-explorers");
}
assert.equal(mapLooker.countAt("restricted"), 1);
[...sockets][0].receive("presence_diff", { joins: { h: { metas: [{ phx_ref: "x5", pond: "nessus" }, { phx_ref: "x6", map: "edz" }] } }, leaves: {} });
assert.equal(mapLooker.countAt("nessus"), 0, "a pond is not a map, nor is a map nobody knows");
assert.equal(explorer.headcount.textOf(1), "1 Guardian exploring here");
assert.equal(explorer.headcount.textOf(3), "3 Guardians exploring here");
explorer.headcount.leavePond();
assert.equal(mapLooker.countAt("restricted"), 0);
explorer.headcount.close();
mapLooker.headcount.close();
console.log("ok   test-pond-headcount");
