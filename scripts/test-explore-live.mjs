// Checks the company in Explore without a browser or a network: strangers
// (js/explore/live-map.js) over a pretend Realtime service, a party
// (party-walk.js) over pretend direct links, and the two together
// (company.js). It also counts messages, which are what this costs.
// Run: node scripts/test-explore-live.mjs
import assert from "node:assert/strict";
import { mock } from "node:test";
import { createCompany } from "../main-site/js/explore/company.js";
import { PARTY_KINDS, readExploreMessage, writeExploreMessage } from "../main-site/js/explore/explore-wire.js";
import { GONE_MILLISECONDS, HIDDEN_MINUTES, IDLE_MINUTES, JOIN_WAIT_MILLISECONDS, SEATS } from "../main-site/js/explore/limits.js";
import { createFollower } from "../main-site/js/explore/follow.js";
import { createLiveKey } from "../main-site/js/explore/live-key.js";
import { createLiveMap } from "../main-site/js/explore/live-map.js";
import { createPartyWalk, HOST_LOST_MILLISECONDS } from "../main-site/js/explore/party-walk.js";
import { openMaps } from "../main-site/js/explore/places.js";

mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
globalThis.WebSocket = class {
  constructor() {
    throw new Error("a test may never open a real connection");
  }
};

const FRAME = 50;
const [MAP, OTHER_MAP] = openMaps();
let now = 0;
const players = [];

// Moves the clock on in frames; everybody who has a flight is moved along it.
async function pass(milliseconds) {
  for (let done = 0; done < milliseconds; done += FRAME) {
    now += FRAME;
    mock.timers.tick(FRAME);
    for (const player of players) {
      if (player.isDrawing && player.isInside) {
        player.company.move(player.fly(now));
      }
    }
    // Lets promises through.
    await Promise.resolve();
  }
}

function repeat(callback, milliseconds) {
  const timer = setInterval(callback, milliseconds);
  return function stop() {
    clearInterval(timer);
  };
}

/* The pretend service ------------------------------------------------ */

const sockets = new Set();
let isServiceUp = true;
// Every broadcast: { at, topic, owner, kind, value, cost }, cost as Supabase
// counts it.
let sent = [];

class FakeSocket {
  constructor(address, owner) {
    assert.match(address, /^wss:/);
    this.readyState = 0;
    this.topic = null;
    this.owner = owner;
    this.isDead = false;
    sockets.add(this);
    setTimeout(() => {
      if (this.readyState === 3) {
        return;
      }
      if (!isServiceUp) {
        this.fail();
        return;
      }
      this.readyState = 1;
      this.onopen();
    }, 50);
  }
  fail() {
    this.readyState = 3;
    sockets.delete(this);
    this.onclose();
  }
  answer(message) {
    if (!this.isDead) {
      this.onmessage({ data: JSON.stringify({ topic: message.topic, event: "phx_reply", ref: message.ref, payload: { status: "ok", response: {} } }) });
    }
  }
  send(text) {
    const message = JSON.parse(text);
    if (message.event !== "broadcast") {
      if (message.event === "phx_join") {
        this.topic = message.topic;
      }
      this.answer(message);
      return;
    }
    assert.equal(message.payload.event, "explore");
    assert.notEqual(readExploreMessage(message.payload.payload), null, `our own messages are fine: ${text}`);
    this.pass(message.payload.payload);
  }
  // Hands a message to everybody else in the channel.
  pass(value) {
    if (this.isDead) {
      return;
    }
    const readers = [...sockets].filter((socket) => {
      return socket !== this && socket.topic === this.topic && !socket.isDead;
    });
    sent.push({ at: now, topic: this.topic, owner: this.owner, kind: value.t, value, cost: 1 + readers.length });
    const data = JSON.stringify({ topic: this.topic, event: "broadcast", ref: null, payload: { type: "broadcast", event: "explore", payload: value } });
    // Realtime's way round is longer than a party's direct link.
    if (this.owner !== null && this.owner.isLate) {
      setTimeout(() => {
        for (const reader of readers) {
          if (reader.readyState === 1) {
            reader.onmessage({ data });
          }
        }
      }, 300);
      return;
    }
    for (const reader of readers) {
      if (reader.readyState === 1) {
        reader.onmessage({ data });
      }
    }
  }
  close() {
    this.readyState = 3;
    sockets.delete(this);
  }
}

function sentOf(kind, owner) {
  return sent.filter((message) => {
    return (kind === null || message.kind === kind) && (owner === undefined || message.owner === owner);
  });
}

function costOf(messages) {
  return messages.reduce((sum, message) => {
    return sum + message.cost;
  }, 0);
}

/* Players ------------------------------------------------------------ */

// A message as the owner of `key` would send it.
function proven(key, value) {
  const { proofNumber, proof } = key.next();
  return { v: 1, ...value, id: key.id, u: proofNumber, k: proof };
}

// Somebody with a page of their own making, on the same copy as everybody.
async function newVillain() {
  const villain = new FakeSocket("wss://nowhere", null);
  villain.heard = [];
  villain.onopen = () => {};
  villain.onmessage = (event) => { villain.heard.push(JSON.parse(event.data).payload.payload); };
  await pass(100);
  villain.topic = `realtime:destinycorridors-explore-${MAP.id}-1`;
  return villain;
}

let keyCount = 0;
// A key with a secret that is the same in every run.
function newKey() {
  keyCount += 1;
  return createLiveKey(`test ${keyCount}`);
}
const HOVER = { x: 0, y: 2, z: 0, area: 0, isMoving: false };
function hover() {
  return HOVER;
}
// Round and round at cruising speed.
function circle(radius) {
  return function fly(time) {
    const angle = (time / 1000) * (5 / radius);
    return { x: Math.cos(angle) * radius, y: 3, z: Math.sin(angle) * radius, area: 0, isMoving: true };
  };
}

function newPlayer(name, { party = null, company = "everyone", options } = {}) {
  const player = { name, colour: 2, others: [], moves: [], said: [], news: [], states: [], maps: [], fly: hover, isDrawing: true, isInside: false, id: "", live: null, seat: null };
  const testParts = {
    createSocket(address) {
      return new FakeSocket(address, player);
    },
    now() {
      return now;
    },
    makeKey() {
      player.key = newKey();
      player.id = player.key.id;
      return player.key;
    },
    repeat,
  };
  let choices = options;
  if (choices === undefined) {
    choices = { company };
  }
  player.company = createCompany({
    onOthers(list) { player.others = list; },
    onMove(id, message) {
      assert.ok(player.others.some((other) => { return other.id === id; }), "nobody moves who isn't in the list");
      player.moves.push({ id, ...message, at: now });
    },
    onSay(channel, id, who, text) { player.said.push([channel, id, who, text]); },
    onArrive(who, isParty) { player.news.push(["arrive", who, isParty]); },
    onLeave(who, isParty) { player.news.push(["leave", who, isParty]); },
    onMap(mapId) { player.maps.push(mapId); player.isInside = false; player.moves.length = 0; },
    onState(state) { player.states.push(state); },
  }, {
    party, options: choices, now: testParts.now, repeat,
    getName() { return player.name; },
    getColour() { return player.colour; },
    makeLive(callbacks) { player.live = createLiveMap(callbacks, testParts); return player.live; },
  });
  players.push(player);
  return player;
}

async function enter(player, map = MAP) {
  let answer = null;
  const startedAt = now;
  player.company.enter(map.id).then((result) => { answer = result; });
  while (answer === null) {
    await pass(FRAME);
    assert.ok(now - startedAt <= JOIN_WAIT_MILLISECONDS + FRAME, "enter answers in time");
  }
  player.isInside = true;
  player.seat = answer.seat;
  if (player.fly === hover && player.isAtStart) {
    const start = map.starts[answer.seat];
    player.fly = () => { return { x: start.at[0], y: start.at[1], z: start.at[2], area: start.area, isMoving: false }; };
  }
  await pass(FRAME);
  return answer.seat;
}

function leave(player) {
  player.isInside = false;
  player.company.leave();
}

function closeAll() {
  for (const player of players) {
    player.isInside = false;
    player.company.close();
  }
  players.length = 0;
  assert.equal(sockets.size, 0, "no connection stays open");
  sent = [];
}

function lastOf(list) {
  return list[list.length - 1];
}

/* Strangers ----------------------------------------------------------- */

// The start screen makes the company before a colour is picked on it: what is
// picked there has to reach strangers and party alike, on every way in.
async function testPickedColour() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  ana.colour = 5;
  bo.colour = 4;
  await enter(ana);
  await enter(bo);
  await pass(2500);
  assert.equal(ana.others[0].colour, 4);
  assert.equal(bo.others[0].colour, 5);
  // Back to the start screen, another colour, and in again.
  leave(ana);
  ana.colour = 0;
  await enter(ana);
  await pass(2500);
  assert.equal(bo.others[0].colour, 0);
  closeAll();

  const party = newParty(["Augy", "Bea", "Cy"]);
  const members = [newPlayer("Augy", { party: party.walks.get("host") }), newPlayer("Bea", { party: party.walks.get("p1") }), newPlayer("Cy", { party: party.walks.get("p2"), company: "party" })];
  await pass(500);
  for (let index = 0; index < members.length; index += 1) {
    members[index].colour = 3 + index;
    await enter(members[index]);
  }
  await pass(3000);
  for (const player of members) {
    const seen = new Map(player.others.map((other) => { return [other.name, other.colour]; }));
    for (const other of members) {
      if (other !== player) {
        assert.equal(seen.get(other.name), other.colour, `${player.name} sees ${other.name}'s colour`);
      }
    }
  }
  closeAll();
  stopParty(party);
}

// Alone nothing is sent; with company, a path of what was flown.
async function testMoving() {
  const ana = newPlayer("Ana");
  assert.equal(await enter(ana), 0);
  assert.equal(lastOf(ana.states), "alone");
  sent = [];
  ana.fly = circle(10);
  await pass(120000);
  assert.equal(sent.length, 0, "nothing is sent while alone");
  assert.equal(ana.company.say("local", "hello?"), "alone");

  const bo = newPlayer("Bo");
  assert.equal(await enter(bo), 1);
  assert.equal(lastOf(bo.states), "here");
  assert.equal(lastOf(ana.states), "here");
  assert.deepEqual(ana.news, [["arrive", "Bo", false]]);
  assert.deepEqual(bo.news, [], "whoever was there already hasn't just come");
  assert.deepEqual(bo.others, [{ id: ana.id, name: "Ana", colour: 2, isParty: false, isHere: true }]);
  // The first message carries on where the greeting had her, and nothing jumps.
  await pass(5000);
  assert.equal(ana.others.length, 1);
  assert.ok(bo.moves.length > 3);
  let previous = null;
  for (const move of bo.moves) {
    assert.equal(move.id, ana.id);
    assert.equal(move.isJump, false);
    assert.equal(move.isParty, false);
    assert.equal(move.gapSeconds, 1);
    if (previous !== null) {
      assert.ok(Math.hypot(move.points[0].x - previous.x, move.points[0].z - previous.z) < 0.1, "each path begins where the last one ended");
    }
    previous = lastOf(move.points);
    // Every point is on the circle, to within the rounding and one frame.
    for (const point of move.points) {
      assert.ok(Math.abs(Math.hypot(point.x, point.z) - 10) < 0.2);
    }
  }
  // Two people, both moving, an hour: 14,400 in the plan.
  bo.fly = circle(6);
  await pass(3000);
  sent = [];
  await pass(600000);
  assert.ok(costOf(sent) * 6 <= 14400, `${costOf(sent) * 6} messages an hour`);
  assert.ok(costOf(sent) * 6 > 12000, "and they do move");

  // Stopping is told once, then there is silence but for a sign of life.
  ana.fly = hover;
  bo.fly = hover;
  await pass(3000);
  assert.equal(lastOf(bo.moves).isMoving, false);
  assert.deepEqual(lastOf(lastOf(bo.moves).points).x, HOVER.x);
  sent = [];
  await pass(540000);
  assert.equal(sentOf("go").length, 0, "nothing while still");
  assert.ok(sentOf("here").length <= 22, String(sentOf("here").length));
  // The swell isn't moving.
  ana.fly = (time) => { return { ...HOVER, y: 2 + Math.sin(time / 700) * 0.3 }; };
  await pass(20000);
  assert.equal(sentOf("go").length, 0, "riding the swell counts as still");

  // Tapping a key as fast as can be: still one message a second at most.
  ana.fly = (time) => { return { x: (time % 100000) / 2000, y: 2, z: 0, area: 0, isMoving: Math.floor(time / 100) % 2 === 0 }; };
  sent = [];
  await pass(60000);
  const taps = sentOf("go", ana);
  assert.ok(taps.length > 20 && taps.length <= 61, String(taps.length));
  for (let index = 1; index < taps.length; index += 1) {
    assert.ok(taps[index].at - taps[index - 1].at >= 1000, "never less than a second apart");
  }

  // Put somewhere else without flying there: the others see it, once, as a jump.
  ana.fly = hover;
  // Bo hasn't moved for ten minutes: a key says he is still there.
  bo.company.wake();
  await pass(3000);
  bo.moves.length = 0;
  sent = [];
  ana.fly = () => { return { ...HOVER, x: 80 }; };
  await pass(5000);
  assert.equal(sentOf("go", ana).length, 1);
  assert.equal(bo.moves.length, 1);
  assert.equal(lastOf(bo.moves[0].points).x, 80);
  // Another hall is a jump, however near.
  ana.fly = () => { return { ...HOVER, x: 80, area: 3 }; };
  await pass(2000);
  assert.equal(lastOf(bo.moves).area, 3);
  assert.equal(lastOf(bo.moves).isJump, true);

  // Chat, a new name and a new colour.
  assert.equal(ana.company.say("local", "nice shit"), "sent");
  assert.deepEqual(bo.said, [["local", ana.id, "Ana", "nice s***"]]);
  ana.name = "Anna";
  ana.company.setName();
  ana.company.setColour(5);
  await pass(1200);
  assert.equal(bo.others[0].name, "Anna");
  assert.equal(bo.others[0].colour, 5);

  leave(ana);
  assert.deepEqual(bo.others, []);
  assert.deepEqual(lastOf(bo.news), ["leave", "Anna", false]);
  assert.equal(lastOf(bo.states), "alone");
  closeAll();
}

// What the other one sees in the end, through follow.js: the same circle, a
// little later, without jumps.
async function testSeenSmoothly() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  ana.fly = circle(10);
  await pass(1000);
  const follower = createFollower();
  let taken = 0;
  let previous = null;
  let farthestStep = 0;
  for (let time = 0; time < 60000; time += FRAME) {
    await pass(FRAME);
    for (; taken < bo.moves.length; taken += 1) {
      follower.take(bo.moves[taken].id, bo.moves[taken], now);
    }
    const spot = follower.at(ana.id, now);
    if (time < 6000 || spot === null) {
      continue;
    }
    assert.equal(spot.share, 1);
    assert.ok(Math.abs(Math.hypot(spot.x, spot.z) - 10) < 0.6, "on the path that was flown");
    if (previous !== null) {
      farthestStep = Math.max(farthestStep, Math.hypot(spot.x - previous.x, spot.z - previous.z));
    }
    previous = { x: spot.x, z: spot.z };
  }
  assert.notEqual(previous, null);
  // It really flies 0.25 m a frame. The follower may catch up a little, but
  // twice that would look like a jerk.
  assert.ok(farthestStep < 0.5, `a step of ${farthestStep} m`);
  closeAll();
}

// A whole copy: seats, the ninth, and what an hour costs.
async function testFullCopy() {
  const crowd = [];
  for (let count = 0; count < SEATS; count += 1) {
    crowd.push(newPlayer(`Orb ${count}`));
    crowd[count].isAtStart = true;
    sent = [];
    await enter(crowd[count]);
    await pass(1000);
    if (count === SEATS - 1) {
      assert.ok(costOf(sent) <= 72, `the eighth to arrive costs ${costOf(sent)}`);
    }
  }
  assert.deepEqual(crowd.map((player) => { return player.seat; }), [0, 1, 2, 3, 4, 5, 6, 7]);
  const ninth = newPlayer("Ninth");
  await enter(ninth);
  await pass(5000);
  assert.equal(ninth.others.length, 0);
  assert.equal(crowd[0].others.length, SEATS - 1);
  const topics = new Set([...sockets].map((socket) => { return socket.topic; }));
  assert.deepEqual([...topics], [`realtime:destinycorridors-explore-${MAP.id}-1`, `realtime:destinycorridors-explore-${MAP.id}-2`]);
  assert.equal(ninth.company.say("local", "anybody?"), "alone");
  assert.equal(crowd[0].said.length, 0);

  // Everybody flying, all the time: 92,160 an hour in the plan.
  crowd.forEach((player, index) => { player.fly = circle(5 + index); });
  await pass(5000);
  sent = [];
  crowd[0].moves.length = 0;
  await pass(300000);
  const perHour = costOf(sent) * 12;
  assert.ok(perHour <= 92160, `${perHour} messages an hour`);
  assert.equal(lastOf(crowd[0].moves).gapSeconds, 2.5);
  assert.ok(crowd[0].moves.every((move) => { return !move.isJump && move.points.length <= 8; }));
  assert.equal(new Set(crowd[0].moves.map((move) => { return move.id; })).size, SEATS - 1);
  assert.equal(sentOf("go", ninth).length, 0);

  // Nobody moving: 4,600.
  for (const player of crowd) {
    player.fly = hover;
  }
  await pass(5000);
  sent = [];
  await pass(300000);
  const stillPerHour = costOf(sent) * 12;
  assert.ok(stillPerHour <= 4650, `${stillPerHour} messages an hour while still`);

  // One leaves, and there is room again.
  leave(crowd[3]);
  assert.equal(crowd[0].others.length, SEATS - 2);
  await enter(crowd[3]);
  assert.equal(crowd[3].seat, 3);
  assert.equal(crowd[0].others.length, SEATS - 1);
  closeAll();

  // All eight at the very same moment: everybody gets a seat of their own.
  const rush = [];
  for (let count = 0; count < SEATS; count += 1) {
    const player = newPlayer(`Rush ${count}`);
    rush.push(player);
    player.company.enter(MAP.id).then(() => { player.isInside = true; });
  }
  await pass(900 + 5000);
  sent = [];
  await pass(55000);
  const seats = new Map(sentOf("here").map((message) => { return [message.owner, message.value.s]; }));
  assert.equal(new Set(seats.values()).size, SEATS, "no seat twice");
  for (const player of rush) {
    assert.equal(player.others.length, SEATS - 1);
  }
  closeAll();
}

// What a stranger with bad intentions can do.
async function testHostile() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(3000);
  const villain = new FakeSocket("wss://nowhere", null);
  villain.onopen = () => {};
  villain.onmessage = () => {};
  await pass(100);
  villain.topic = `realtime:destinycorridors-explore-${MAP.id}-1`;
  function id(number) {
    return `x${String(number).padStart(11, "0")}`;
  }

  // Asking a hundred times is one answer from each, and asking for ever isn't
  // many either.
  await pass(1000);
  sent = [];
  for (let count = 0; count < 100; count += 1) {
    villain.pass({ v: 1, t: "want", id: id(count) });
  }
  await pass(900);
  assert.equal(sentOf("here", ana).length, 1);
  assert.equal(sentOf("here", bo).length, 1);
  await pass(60000);
  sent = [];
  for (let count = 0; count < 600; count += 1) {
    villain.pass({ v: 1, t: "want", id: id(count) });
    await pass(100);
  }
  assert.ok(sentOf("here", ana).length <= 13, String(sentOf("here", ana).length));
  // Ids nobody knows, moving: one question every 15 seconds.
  await pass(60000);
  sent = [];
  for (let count = 0; count < 600; count += 1) {
    villain.pass({ v: 1, t: "go", id: id(count), q: 1, w: [[0, 0, 0, 0]], f: 0, m: 1 });
    await pass(100);
  }
  assert.ok(sentOf("want", ana).length <= 4, String(sentOf("want", ana).length));
  assert.equal(ana.others.length, 1);

  // Rubbish does nothing at all.
  await pass(10000);
  const before = JSON.stringify([ana.others, ana.said]);
  const raw = [...sockets].find((socket) => { return socket.owner === ana; });
  for (const text of ["", "{", "null", "7", "[]", '{"topic":null}', JSON.stringify({ topic: raw.topic, event: "broadcast", payload: null }), JSON.stringify({ topic: raw.topic, event: "broadcast", payload: { event: "explore", payload: null } }), "x".repeat(100000)]) {
    raw.onmessage({ data: text });
  }
  raw.onmessage({ data: new Uint8Array(4) });
  assert.equal(JSON.stringify([ana.others, ana.said]), before);

  // More orbs than there are seats don't fit.
  for (let count = 0; count < 40; count += 1) {
    villain.pass(proven(newKey(), { t: "here", s: count % 8, a: 0, n: "Spam", c: 0, p: [0, 0, 0], f: 0, q: 0 }));
  }
  assert.ok(ana.others.length <= SEATS - 1);
  assert.ok(ana.news.filter((news) => { return news[1] === "Spam"; }).length <= 4);
  await pass(GONE_MILLISECONDS + 60000);
  assert.deepEqual(ana.others.map((other) => { return other.name; }), ["Bo"], "and they go when they fall silent");

  // Somebody known who sends far too much is only heard now and then, and an
  // old path is dropped.
  await pass(10000);
  ana.moves.length = 0;
  for (let count = 0; count < 500; count += 1) {
    villain.pass({ v: 1, t: "go", id: bo.id, q: 1000 + count, w: [[0, 0, 2, 0]], f: 0, m: 0 });
  }
  assert.ok(ana.moves.length <= 12);
  await pass(6000);
  // Bo has heard his own id, and said where he really is.
  assert.equal(lastOf(lastOf(ana.moves).points).x, HOVER.x);
  ana.moves.length = 0;
  villain.pass({ v: 1, t: "go", id: bo.id, q: 0, w: [[0, 9, 2, 0]], f: 0, m: 0 });
  assert.equal(ana.moves.length, 0);
  // From one end of the map to the other in no time: faded, not dashed.
  villain.pass({ v: 1, t: "go", id: bo.id, q: 5000, w: [[0, 0, 2, 0], [10, 90, 2, 0]], f: 0, m: 0 });
  assert.equal(lastOf(ana.moves).isJump, true);
  villain.close();
  closeAll();
}

// Broken connections, and people who are away.
async function testAway() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(5000);

  // A lost message leaves nobody in the wrong place for long.
  const socket = [...sockets].find((candidate) => { return candidate.owner === bo; });
  socket.isDead = true;
  ana.fly = () => { return { ...HOVER, x: 20 }; };
  await pass(2000);
  socket.isDead = false;
  bo.moves.length = 0;
  await pass(60000);
  assert.equal(lastOf(lastOf(bo.moves).points).x, 20);
  ana.fly = hover;
  await pass(3000);

  // The service goes away and comes back.
  isServiceUp = false;
  for (const candidate of [...sockets]) {
    candidate.fail();
  }
  assert.equal(ana.others.length, 0);
  assert.equal(lastOf(ana.states), "offline");
  assert.equal(ana.company.say("local", "hello"), "offline");
  ana.news.length = 0;
  await pass(8000);
  isServiceUp = true;
  await pass(70000);
  assert.equal(ana.others.length, 1);
  assert.deepEqual(ana.news, [], "coming back within a minute or so isn't arriving");

  // A dead connection is noticed by the heartbeat.
  const dead = [...sockets].find((candidate) => { return candidate.owner === ana; });
  dead.isDead = true;
  await pass(70000);
  assert.ok(!sockets.has(dead));
  assert.equal(ana.others.length, 1);

  // Ten minutes without doing anything: Ana rests, which costs nothing.
  bo.fly = circle(8);
  await pass(IDLE_MINUTES * 60000);
  assert.equal(lastOf(ana.states), "resting");
  assert.equal(ana.others.length, 0);
  assert.equal(bo.others.length, 0);
  assert.equal([...sockets].filter((candidate) => { return candidate.owner === ana; }).length, 0);
  sent = [];
  await pass(60000);
  assert.equal(sent.length, 0);
  // Any key brings her back.
  ana.company.wake();
  await pass(2000);
  assert.equal(lastOf(ana.states), "here");
  assert.equal(ana.others.length, 1);
  // Looking round without flying counts, as long as the page says so.
  for (let minute = 0; minute < IDLE_MINUTES + 5; minute += 1) {
    ana.company.wake();
    await pass(60000);
  }
  assert.equal(ana.others.length, 1);

  // A hidden page draws nothing and rests sooner. Moving wakes it, too.
  bo.isDrawing = false;
  await pass(HIDDEN_MINUTES * 60000 + 31000);
  assert.equal(lastOf(bo.states), "resting");
  bo.isDrawing = true;
  await pass(3000);
  assert.equal(lastOf(bo.states), "here");

  // Only the party, or everybody: the choice works at once.
  sent = [];
  ana.company.setCompany("party");
  assert.deepEqual(ana.others, []);
  assert.deepEqual(ana.company.channels(), []);
  assert.equal(ana.company.say("local", "hello"), "offline");
  assert.deepEqual(bo.others, []);
  ana.company.setCompany("everyone");
  await pass(2000);
  assert.equal(ana.others.length, 1);
  closeAll();

  // Without any connection there is still a seat, in time.
  isServiceUp = false;
  const alone = newPlayer("Alone");
  const seat = await enter(alone);
  assert.ok(Number.isInteger(seat) && seat >= 0 && seat < SEATS);
  isServiceUp = true;
  closeAll();
  const private_ = newPlayer("Private", { options: { get() { return { company: "party" }; } } });
  assert.equal(await enter(private_), 0);
  assert.equal(sockets.size, 0, "who wants nobody has no connection");
  closeAll();
}

/* The party ------------------------------------------------------------ */

// A host and guests with direct links that take 50 ms. delivered counts them.
function newParty(names) {
  const party = { players: names.map((name, index) => { return { pid: ["host", "p1", "p2", "p3", "p4", "p5", "p6", "p7"][index], name }; }), left: [], isUp: true, walks: new Map(), delivered: [] };
  function deliver(to, from, data) {
    const text = JSON.stringify({ ...data, seed: "EXPL-1" });
    setTimeout(() => {
      const walk = party.walks.get(to);
      if (walk === undefined || !party.isUp || party.cut === to || party.cut === from) {
        return;
      }
      party.delivered.push({ to, from, kind: data.kind, at: now, length: text.length });
      if (to === "host") {
        walk.onGuestMessage(from, JSON.parse(text));
      } else {
        walk.onHostMessage(JSON.parse(text));
      }
    }, 50);
  }
  for (const { pid } of party.players) {
    const isHost = pid === "host";
    party.walks.set(pid, createPartyWalk({
      isHost, me: pid, mapId: MAP.id,
      send(data) {
        if (!party.isUp) {
          return false;
        }
        if (!isHost) {
          deliver("host", pid, data);
          return true;
        }
        for (const guest of party.players.slice(1)) {
          deliver(guest.pid, pid, data);
        }
        return true;
      },
      getParty() {
        if (!isHost) {
          return { players: [], left: null };
        }
        return { players: party.players, left: party.left };
      },
    }, { now() { return now; }, repeat }));
  }
  return party;
}

function stopParty(party) {
  for (const walk of party.walks.values()) {
    walk.stop();
  }
}

async function testParty() {
  const party = newParty(["Augy", "Bea", "Cy"]);
  const host = newPlayer("Augy", { party: party.walks.get("host") });
  const bea = newPlayer("Bea", { party: party.walks.get("p1") });
  const cy = newPlayer("Cy", { party: party.walks.get("p2"), company: "party" });
  await pass(500);
  assert.equal(await enter(host), 0);
  assert.equal(await enter(cy), 2, "the seat is the place in the party's list");
  assert.equal(await enter(bea), 1);
  await pass(3000);
  // Seen once each, as party, also those who are in the same copy.
  for (const player of [host, bea, cy]) {
    assert.equal(player.others.length, 2);
    assert.ok(player.others.every((other) => { return other.isParty && other.id.startsWith("party:"); }));
  }
  assert.deepEqual(host.news, [["arrive", "Cy", true], ["arrive", "Bea", true]]);
  assert.deepEqual(bea.news, []);
  assert.deepEqual(bea.company.channels(), ["party", "local"]);
  assert.deepEqual(cy.company.channels(), ["party"]);

  // Moves go by the party alone; nothing to the strangers' channel.
  sent = [];
  party.delivered.length = 0;
  cy.moves.length = 0;
  host.moves.length = 0;
  bea.fly = circle(10);
  await pass(10000);
  assert.equal(sentOf("go").length, 0, "everybody else in the copy is in the party");
  const own = party.delivered.filter((message) => { return message.kind === PARTY_KINDS.go; });
  assert.ok(own.length > 40 && own.length <= 51, String(own.length));
  const bundles = party.delivered.filter((message) => { return message.kind === PARTY_KINDS.all && message.to === "p2"; });
  assert.ok(bundles.length > 40 && bundles.length <= 51, String(bundles.length));
  for (const player of [host, cy]) {
    assert.ok(player.moves.length > 40);
    assert.ok(player.moves.every((move) => { return move.id === "party:p1" && move.isParty && move.points.length === 1 && !move.isJump; }));
  }
  bea.fly = hover;
  await pass(1000);
  assert.equal(lastOf(cy.moves).isMoving, false);
  cy.moves.length = 0;
  party.delivered.length = 0;
  await pass(10000);
  assert.equal(cy.moves.length, 0);
  assert.ok(!party.delivered.some((message) => { return [PARTY_KINDS.go, PARTY_KINDS.all].includes(message.kind); }), "nothing while still");

  // A stranger comes: now moves go there as well. One who copies a party id
  // moves nobody and makes nobody leave.
  const stranger = newPlayer("Stray");
  await enter(stranger);
  await pass(1000);
  assert.equal(host.others.length, 3);
  assert.equal(stranger.others.length, 2, "Cy only wants the party");
  bea.fly = circle(10);
  await pass(5000);
  assert.ok(sentOf("go", bea).length >= 3);
  assert.ok(stranger.moves.some((move) => { return move.id === bea.id; }));
  bea.fly = hover;
  await pass(3000);
  host.moves.length = 0;
  const socket = [...sockets].find((candidate) => { return candidate.owner === stranger; });
  const forged = { id: bea.id, area: 0 };
  socket.pass(writeExploreMessage({ ...forged, kind: "go", pathNumber: 90000, points: [{ milliseconds: 0, x: 50, y: 50, z: 50 }], isMoving: false }));
  socket.pass(writeExploreMessage({ ...forged, kind: "here", seat: 5, ageSeconds: 1, name: "Fake", colour: 0, place: { x: 9, y: 9, z: 9 }, pathNumber: 90001 }));
  socket.pass(writeExploreMessage({ ...forged, kind: "bye" }));
  await pass(500);
  assert.equal(host.moves.length, 0);
  assert.ok(host.others.some((other) => { return other.id === "party:p1" && other.name === "Bea"; }));
  assert.ok(!host.news.some((news) => { return news[0] === "leave"; }));
  leave(stranger);

  // Party chat, both ways, named by the host.
  assert.equal(bea.company.say("party", "hi all"), "sent");
  assert.equal(host.company.say("party", "sh1t!"), "sent");
  await pass(300);
  assert.deepEqual(cy.said, [["party", "party:host", "Augy", "s***!"], ["party", "party:p1", "Bea", "hi all"]]);
  assert.deepEqual(host.said, [["party", "party:p1", "Bea", "hi all"]]);

  // Colours.
  cy.company.setColour(4);
  await pass(300);
  assert.equal(bea.others.find((other) => { return other.id === "party:p2"; }).colour, 4);

  // The host takes everybody to another map while Bea is flying: none of her
  // moves from the old map turn up on the new one.
  bea.fly = (time) => { return { x: 70 + (time % 1000) / 1000, y: 40, z: 70, area: 0, isMoving: true }; };
  await pass(1000);
  host.company.leave();
  party.walks.get("host").setMap("moon");
  party.walks.get("host").setMap(OTHER_MAP.id);
  assert.deepEqual(host.maps, [OTHER_MAP.id]);
  await enter(host, OTHER_MAP);
  await pass(500);
  assert.deepEqual(bea.maps, [OTHER_MAP.id]);
  assert.deepEqual(cy.maps, [OTHER_MAP.id]);
  assert.equal(host.others.length, 0, "nobody is there before they step in");
  await enter(cy, OTHER_MAP);
  bea.fly = hover;
  await enter(bea, OTHER_MAP);
  await pass(1000);
  assert.equal(host.others.length, 2);
  for (const move of [...host.moves, ...cy.moves]) {
    assert.ok(move.points[0].y < 30, "no place from the old map");
  }

  // A silent guest's orb goes, and comes back.
  // (Her other connection still works, so she stays in view as a stranger.)
  party.cut = "p1";
  host.news.length = 0;
  await pass(12000);
  assert.deepEqual(host.others.map((other) => { return other.id; }), ["party:p2", bea.id]);
  assert.deepEqual(host.news, []);
  assert.deepEqual(cy.others.map((other) => { return other.id; }), ["party:host"]);
  party.cut = null;
  await pass(6000);
  assert.equal(host.others.length, 2);
  assert.equal(cy.others.length, 2);

  // A guest who floods: the host passes on what is allowed and no more.
  cy.moves.length = 0;
  for (let count = 0; count < 500; count += 1) {
    party.walks.get("host").onGuestMessage("p1", { kind: PARTY_KINDS.go, k: 1, q: 100000 + count, x: 1, y: 2, z: 3, f: 0, m: 1 });
  }
  await pass(1000);
  assert.ok(cy.moves.length <= 3);
  for (const bad of [null, 5, {}, { kind: PARTY_KINDS.who, p: MAP.id, k: 9, w: [] }]) {
    party.walks.get("host").onGuestMessage("p1", bad);
  }
  for (const bad of [null, 5, {}, { kind: PARTY_KINDS.who, p: "moon", k: 9, w: [] }]) {
    party.walks.get("p1").onHostMessage(bad);
  }
  party.walks.get("host").onGuestMessage("nobody", { kind: PARTY_KINDS.me, h: 1, i: "", c: 0, k: 1 });
  assert.equal(host.others.length, 2);

  // Leaving on purpose is seen at once.
  party.players.pop();
  party.left.push("p2");
  await pass(1100);
  assert.deepEqual(host.others.map((other) => { return other.name; }), ["Bea"]);
  assert.deepEqual(lastOf(host.news), ["leave", "Cy", true]);

  // The host is gone: Bea stays on the map without the party.
  party.isUp = false;
  await pass(HOST_LOST_MILLISECONDS + 2000);
  assert.ok(bea.others.every((other) => { return !other.isParty; }));
  assert.equal(party.walks.get("p1").isOver(), false);
  party.walks.get("p1").endParty();
  assert.equal(party.walks.get("p1").isOver(), true);
  assert.deepEqual(bea.company.channels(), ["local"]);
  assert.equal(bea.company.say("party", "hello?"), "offline");
  assert.equal(bea.isInside, true);
  closeAll();
  stopParty(party);
}

// Somebody whose page crashed holds a seat in the others' eyes until they are
// forgotten. Whoever takes that seat is seen all the same.
async function testDeadSeat() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(20000);
  const crashed = [...sockets].find((candidate) => { return candidate.owner === bo; });
  bo.isInside = false;
  crashed.isDead = true;
  sockets.delete(crashed);
  const cy = newPlayer("Cy");
  assert.equal(await enter(cy), 1, "nobody answers for the seat");
  await pass(5000);
  assert.deepEqual(ana.others.map((other) => { return other.name; }), ["Cy"]);
  ana.moves.length = 0;
  cy.fly = circle(6);
  await pass(5000);
  assert.ok(ana.moves.length >= 4, "and moves are seen");

  // Somebody known who takes a dead one's seat: the dead one goes from the list.
  const dan = newPlayer("Dan");
  await enter(dan);
  await pass(3000);
  const silent = [...sockets].find((candidate) => { return candidate.owner === dan; });
  dan.isInside = false;
  silent.isDead = true;
  sockets.delete(silent);
  const socket = [...sockets].find((candidate) => { return candidate.owner === cy; });
  socket.pass(writeExploreMessage({ kind: "here", id: cy.id, seat: dan.seat, ageSeconds: 50, name: "Cy", colour: 2, place: { x: 0, y: 2, z: 0 }, area: 0, pathNumber: 500, ...cy.key.next() }));
  assert.deepEqual(ana.others.map((other) => { return other.name; }), ["Cy"]);

  // A living holder keeps the seat, however often somebody else claims it.
  await pass(3000);
  const villain = new FakeSocket("wss://nowhere", null);
  villain.onopen = () => {};
  villain.onmessage = () => {};
  await pass(100);
  villain.topic = `realtime:destinycorridors-explore-${MAP.id}-1`;
  const eve = newPlayer("Eve");
  await enter(eve);
  await pass(3000);
  const villainKey = newKey();
  for (let count = 0; count < 5; count += 1) {
    villain.pass(proven(villainKey, { t: "here", s: eve.seat, a: 0, n: "Villain", c: 0, p: [0, 0, 0], f: 0, q: 0 }));
    await pass(5000);
    assert.ok(ana.others.some((other) => { return other.name === "Eve"; }));
    assert.ok(!ana.others.some((other) => { return other.name === "Villain"; }));
  }
  villain.close();
  closeAll();
}

// Everybody sees every id. Copying one gives nobody the right to its name.
async function testCopiedId() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(3000);
  const villain = await newVillain();
  bo.company.say("local", "it is me");
  await pass(1000);
  const said = [["local", bo.id, "Bo", "it is me"]];
  assert.deepEqual(ana.said, said);
  const heard = lastOf(villain.heard.filter((value) => { return value.t === "say"; }));

  // Without a proof, with one already used, with a made-up one, and with one
  // from somebody else's key.
  const other = newKey();
  for (const proof of [{}, { u: heard.u, k: heard.k }, { u: heard.u + 1, k: heard.k }, { u: heard.u + 1, k: "0".repeat(20) }, { u: heard.u + 1, k: other.next().proof }, { u: 1500, k: heard.k }]) {
    villain.pass({ v: 1, t: "say", id: bo.id, m: "I am not Bo", ...proof });
    villain.pass({ v: 1, t: "here", id: bo.id, s: 1, a: 9, n: "Villain", c: 0, p: [50, 0, 0], f: 0, q: 0, ...proof });
    villain.pass({ v: 1, t: "bye", id: bo.id, ...proof });
  }
  assert.deepEqual(ana.said, said);
  assert.deepEqual(ana.others.map((person) => { return person.name; }), ["Bo"]);

  // However much noise is made with his id, Bo is still heard.
  for (let count = 0; count < 300; count += 1) {
    villain.pass({ v: 1, t: "say", id: bo.id, m: "noise", u: 1 + count * 4, k: heard.k });
    villain.pass({ v: 1, t: "go", id: bo.id, q: 100000 + count, w: [[0, 60, 2, 0]], f: 0, m: 1 });
  }
  bo.company.say("local", "still me");
  assert.deepEqual(lastOf(ana.said), ["local", bo.id, "Bo", "still me"]);
  assert.equal(ana.said.length, 2);
  // And a made-up path is put right by him.
  await pass(3000);
  assert.equal(lastOf(lastOf(ana.moves).points).x, HOVER.x);

  // Once he has left, his old messages don't bring him back.
  const old = villain.heard.filter((value) => { return value.id === bo.id && value.u !== undefined; });
  assert.ok(old.length >= 3);
  leave(bo);
  assert.deepEqual(ana.others, []);
  for (const value of old) {
    villain.pass({ ...value, n: "Villain" });
    villain.pass(value);
  }
  await pass(6000);
  assert.deepEqual(ana.others, []);
  assert.equal(ana.said.length, 2);
  villain.close();
  closeAll();
}

// An id has so many proofs. When they are used up, the player goes on under a
// new id, and the party hears of it.
async function testNewId() {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(3000);
  const before = bo.id;
  while (bo.key.left() > 3) {
    bo.key.next();
  }
  // Ana lost far more messages than usual, and still knows him.
  for (const text of ["one", "two", "three", "four"]) {
    bo.company.say("local", text);
    await pass(1100);
  }
  assert.notEqual(bo.id, before);
  assert.deepEqual(ana.said.map((row) => { return row[3]; }), ["one", "two", "three", "four"]);
  assert.deepEqual(ana.others.map((person) => { return [person.id, person.name]; }), [[bo.id, "Bo"]]);
  closeAll();
}

// Somebody who makes up as many people as they like can't push out anybody who
// was there before, or take them off the others' screens.
async function testKeptSeats() {
  const crowd = [];
  for (let count = 0; count < 4; count += 1) {
    crowd.push(newPlayer(`Orb ${count}`));
    await enter(crowd[count]);
    await pass(500);
  }
  await pass(15000);
  const villain = await newVillain();
  const names = crowd.map((player) => { return player.name; });
  sent = [];
  // Two minutes of claims to every seat, by people who say they have been there
  // for days. The same ones come back, so that they become known, too.
  const keys = Array.from({ length: 24 }, () => { return newKey(); });
  for (let round = 0; round < 60; round += 1) {
    keys.forEach((key, index) => {
      if (index % 3 === round % 3) {
        villain.pass(proven(key, { t: "here", s: (index + round) % SEATS, a: 900000, n: "Spam", c: 0, p: [0, 0, 0], f: 0, q: round }));
      }
      villain.pass({ v: 1, t: "want", id: key.id });
    });
    await pass(2000);
    for (const player of crowd) {
      const seen = player.others.map((person) => { return person.name; });
      for (const name of names) {
        assert.ok(name === player.name || seen.includes(name), `${player.name} still sees ${name} in round ${round}`);
      }
      assert.ok(player.others.length <= SEATS - 1);
    }
  }
  for (const player of crowd) {
    const socket = [...sockets].find((candidate) => { return candidate.owner === player; });
    assert.equal(socket.topic, villain.topic, "nobody had to go to another copy");
    // One answer in three seconds at most, whatever is claimed.
    assert.ok(sentOf("here", player).length <= 60, String(sentOf("here", player).length));
  }
  assert.equal(crowd[0].company.say("local", "hello"), "sent");
  assert.equal(lastOf(crowd[3].said)[3], "hello");
  villain.close();
  closeAll();
}

// Small things in a party that must not look like somebody leaving, or stop
// somebody in the wrong place.
async function testPartyDetails() {
  const party = newParty(["Augy", "Bea", "Cy"]);
  const host = newPlayer("Augy", { party: party.walks.get("host") });
  const bea = newPlayer("Bea", { party: party.walks.get("p1") });
  const cy = newPlayer("Cy", { party: party.walks.get("p2") });
  await pass(500);
  for (const player of [host, bea, cy]) {
    await enter(player);
  }
  await pass(3000);

  // Somebody else changes just as Bea stops: she is still seen where she is.
  for (let round = 0; round < 8; round += 1) {
    bea.fly = circle(10);
    await pass(3000 + round * FRAME);
    const stop = { ...bea.fly(now), isMoving: false };
    bea.fly = () => { return stop; };
    for (let count = 0; count < 5; count += 1) {
      cy.company.setColour((round + count) % 7);
      await pass(FRAME);
    }
    await pass(1500);
    const seen = lastOf(cy.moves.filter((move) => { return move.id === "party:p1"; }));
    assert.ok(Math.hypot(seen.points[0].x - stop.x, seen.points[0].z - stop.z) < 0.2, "she is where she stopped");
    assert.equal(seen.isMoving, false);
  }
  // Nor does the regular list make her stop for a moment while she flies.
  bea.fly = circle(10);
  await pass(1000);
  cy.moves.length = 0;
  await pass(60000);
  assert.ok(cy.moves.filter((move) => { return move.id === "party:p1"; }).every((move) => { return move.isMoving; }));
  bea.fly = hover;
  await pass(1000);

  // Bea only wants her party from now on: she hasn't left, and there is no
  // second orb of her for a moment.
  let mostOrbs = 0;
  for (const player of [host, cy]) {
    player.news.length = 0;
  }
  async function watch(milliseconds) {
    for (let time = 0; time < milliseconds; time += FRAME) {
      await pass(FRAME);
      mostOrbs = Math.max(mostOrbs, host.others.length, cy.others.length);
    }
  }
  bea.isLate = true;
  bea.company.setCompany("party");
  await watch(2000);
  assert.deepEqual([host.news, cy.news], [[], []]);
  assert.equal(mostOrbs, 2);
  bea.company.setCompany("everyone");
  await watch(3000);
  assert.equal(mostOrbs, 2);
  // When she does leave, that is said once.
  leave(bea);
  await watch(2000);
  assert.deepEqual(host.news, [["leave", "Bea", true]]);
  assert.deepEqual(cy.news, [["leave", "Bea", true]]);
  assert.equal(mostOrbs, 2);
  closeAll();
  stopParty(party);

  // Seven guests, one of whom lost the line: whoever takes their place in the
  // party gets their place on the map too.
  const full = newParty(["Host", "B", "C", "D", "E", "F", "G", "H"]);
  await pass(1500);
  full.players.pop();
  await pass(1500);
  full.players.push({ pid: "p8", name: "New" });
  await pass(1500);
  full.walks.get("host").onGuestMessage("p8", { kind: PARTY_KINDS.me, h: 1, i: "", c: 0, k: 0 });
  assert.deepEqual(full.walks.get("host").people().map((person) => { return person.name; }), ["New"]);
  stopParty(full);
}

// Eight in a party, all flying: how much the host's line has to carry.
async function testBigParty() {
  const names = ["Host", "B", "C", "D", "E", "F", "G", "H"];
  const party = newParty(names);
  const crowd = names.map((name, index) => { return newPlayer(name, { party: party.walks.get(party.players[index].pid), company: "party" }); });
  await pass(500);
  for (const player of crowd) {
    await enter(player);
  }
  crowd.forEach((player, index) => { player.fly = circle(6 + index); });
  assert.deepEqual(crowd.map((player) => { return player.seat; }), [0, 1, 2, 3, 4, 5, 6, 7]);
  await pass(2000);
  party.delivered.length = 0;
  await pass(10000);
  const fromHost = party.delivered.filter((message) => { return message.from === "host"; });
  assert.ok(fromHost.length <= 7 * 53, `${fromHost.length} messages`);
  const bytes = fromHost.reduce((sum, message) => { return sum + message.length; }, 0);
  assert.ok(bytes / 10 < 20000, `${bytes / 10} letters a second`);
  assert.equal(sent.length, 0, "a party by itself costs nothing");
  assert.equal(crowd[7].others.length, 7);
  closeAll();
  stopParty(party);
}

for (const test of [testPickedColour, testMoving, testSeenSmoothly, testFullCopy, testHostile, testAway, testDeadSeat, testCopiedId, testNewId, testKeptSeats, testParty, testPartyDetails, testBigParty]) {
  await test();
  console.log(`ok  ${test.name}`);
}
console.log("explore live: ok");
process.exit(0);
