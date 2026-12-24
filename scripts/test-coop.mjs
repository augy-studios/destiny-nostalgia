// Checks co-op party play (main-site/js/play/coop-core.js) with a tiny throwaway
// co-op game that lives only in this file, and, when the Verity game exists,
// with the real one too. Run: node scripts/test-coop.mjs
// Covers guardian order, cleaning what a guest sends, a host with 2 and with 6
// fake guests over fake links (each guest gets only its own views, the real
// seed is never sent), a guest who leaves being replaced by a bot, the clock,
// repeated views and results, and a guest ignoring bad messages.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { newSeed, randomInteger } from "../main-site/js/engine/seed.js";
import { GameSession } from "../main-site/js/engine/session.js";
import {
  CLOCK_INTERVAL_MILLISECONDS,
  MAX_INTENTS_PER_SECOND,
  RETURN_GRACE_MILLISECONDS,
  VIEW_REFRESH_MILLISECONDS,
  cleanIntent,
  createCoopGuest,
  createCoopHost,
  guardianOrder,
  stampIntent,
  viewKey,
} from "../main-site/js/play/coop-core.js";

let passed = 0;

// Runs one named check. A thrown error prints FAIL with its stack and makes
// the whole run exit with a failure code; otherwise it prints "ok" and counts.
async function check(name, checkFunction) {
  try {
    await checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// The fake game: six guardians, each with a hidden four digit number that only
// that guardian's view shows. Every human "says" their own number, bots say
// theirs through autoAction, and then anyone adds them all up ("sum").
//   say  { k, d, t, g }  guardian g tells everybody their number d
//   sum  { k, v, t, g }  the team's answer; right ends the game
//   ping { k, t, g }     does nothing but count (to test the rate limit)
//   bot  { k, h, t, g }  guardian h left: a bot plays h from now (g is the host)
//   w    { k, t, g }     time passes
const FAKE = {
  id: "test-coop",
  code: "TC",
  title: "Test Co-op",
  rulesVersion: 1,
  turnTargetMilliseconds: 60000,
  setup(seed, context, random) {
    let humanCount = context.h;
    if (humanCount === undefined) {
      humanCount = 1;
    }
    const secrets = [];
    for (let guardian = 0; guardian < 6; guardian += 1) {
      secrets.push(1000 + randomInteger(random, 9000));
    }
    const humans = [];
    for (let guardian = 0; guardian < humanCount; guardian += 1) {
      humans.push(guardian);
    }
    return { secrets, humans, said: [null, null, null, null, null, null], pings: 0, isDone: false, t: 0 };
  },
  turnCount() {
    return 1;
  },
  currentTurn(state) {
    if (state.isDone) {
      return 1;
    }
    return 0;
  },
  isOver(state) {
    return state.isDone;
  },
  canUndo() {
    return false;
  },
  turnOutcome() {
    return { base: 1000 };
  },
  validAction(state, action) {
    if (!Number.isInteger(action.t) || action.t < state.t || !Number.isInteger(action.g) || action.g < 0 || action.g > 5) {
      return false;
    }
    const isHuman = state.humans.includes(action.g);
    if (action.k === "w" || action.k === "ping") {
      return isHuman;
    }
    if (action.k === "say") {
      if (state.said[action.g] !== null || !Number.isInteger(action.d)) {
        return false;
      }
      return isHuman || action.d === state.secrets[action.g];
    }
    if (action.k === "sum") {
      return isHuman && Number.isInteger(action.v);
    }
    if (action.k === "bot") {
      return action.g === state.humans[0] && state.humans.includes(action.h) && action.h !== state.humans[0];
    }
    return false;
  },
  apply(state, action) {
    const next = { ...state, said: [...state.said], humans: [...state.humans], t: action.t };
    if (action.k === "say") {
      next.said[action.g] = action.d;
    } else if (action.k === "ping") {
      next.pings += 1;
    } else if (action.k === "sum") {
      let total = 0;
      for (const secret of state.secrets) {
        total += secret;
      }
      if (action.v === total) {
        next.isDone = true;
      }
    } else if (action.k === "bot") {
      next.humans = next.humans.filter((guardian) => {
        return guardian !== action.h;
      });
    }
    return next;
  },
  // A bot that has not said its number yet says it.
  autoAction(state, time) {
    for (let guardian = 0; guardian < 6; guardian += 1) {
      if (!state.humans.includes(guardian) && state.said[guardian] === null) {
        return { k: "say", d: state.secrets[guardian], t: time, g: guardian };
      }
    }
    return null;
  },
  coop: {
    maxPlayers: 6,
    guardianCount: 6,
    contextFor(names) {
      return { h: names.length, n: names };
    },
    leaveAction(guardian) {
      return { k: "bot", h: guardian };
    },
    // Only this guardian's own number, plus what everyone has said out loud.
    viewFor(state, guardian, time) {
      let result = null;
      if (state.isDone) {
        result = { score: 1000 };
      }
      return { v: 1, you: guardian, t: time, secret: state.secrets[guardian], said: state.said, pings: state.pings, isDone: state.isDone, result };
    },
  },
};

// A fake room: a clock the test drives, a session, a host and some guests
// joined over fake links that copy every message through JSON (like the wire)
// and keep a record of what each device was sent.
function makeRoom(guestCount, { humanCount = guestCount + 1 } = {}) {
  let time = 0;
  const clock = () => {
    return time;
  };
  const realSeed = newSeed(FAKE.code);
  const tag = newSeed(FAKE.code);
  const players = [{ pid: "host", name: "Host", host: true }];
  for (let index = 0; index < guestCount; index += 1) {
    players.push({ pid: `guest-${index + 1}`, name: `Guest ${index + 1}`, host: false });
  }
  const names = players.slice(0, humanCount).map((player) => {
    return player.name;
  });
  const session = new GameSession(FAKE, realSeed, FAKE.coop.contextFor(names), { clock });
  const received = new Map();
  const guests = new Map();
  let hostCore = null;
  const broadcastLog = [];
  const sentToHost = [];

  // Guests that are out of the party for now: nothing reaches them.
  const away = new Set();
  // Sends one message to one guest (through JSON, as the wire would).
  function toGuest(pid, message) {
    if (away.has(pid)) {
      return;
    }
    const copy = JSON.parse(JSON.stringify(message));
    received.get(pid).push(copy);
    guests.get(pid).onMessage(copy);
  }
  hostCore = createCoopHost({
    definition: FAKE,
    session,
    players,
    me: "host",
    tag: tag.text,
    now: clock,
    sendToPlayer(pid, message) {
      toGuest(pid, message);
    },
    broadcast(message) {
      broadcastLog.push(message);
      for (const pid of guests.keys()) {
        toGuest(pid, message);
      }
    },
  });
  for (const player of players) {
    if (player.host) {
      continue;
    }
    received.set(player.pid, []);
    guests.set(
      player.pid,
      createCoopGuest({
        tag: tag.text,
        now: clock,
        sendToHost(message) {
          sentToHost.push({ pid: player.pid, message });
          hostCore.onMessage(player.pid, JSON.parse(JSON.stringify(message)));
        },
      }),
    );
  }
  return {
    session,
    host: hostCore,
    guests,
    received,
    players,
    tag,
    realSeed,
    broadcastLog,
    sentToHost,
    // Sets who is in the party (the others get nothing) and tells the host,
    // with the pids that left on purpose.
    roster(presentIds, leftIds) {
      away.clear();
      for (const pid of guests.keys()) {
        if (!presentIds.includes(pid)) {
          away.add(pid);
        }
      }
      hostCore.updateRoster(presentIds, leftIds);
    },
    // Moves the clock on and runs the host's heartbeat.
    advance(milliseconds) {
      time += milliseconds;
      hostCore.tick();
    },
    now: clock,
  };
}

// Every guest says its own number from its own view, then one guest adds up
// what was said out loud, and the team's answer is sent. Bots say theirs
// through the host's heartbeat.
function playToTheEnd(room) {
  const hostView = room.host.latestView();
  assert.ok(hostView, "host has a view");
  room.host.localIntent({ k: "say", d: hostView.secret });
  for (const [pid, guest] of room.guests) {
    if (room.session.state.humans.includes(room.host.guardianOf(pid))) {
      guest.sendIntent({ k: "say", d: guest.latestView().secret });
    }
  }
  // Let the bots speak: one per heartbeat.
  for (let beat = 0; beat < 8; beat += 1) {
    room.advance(300);
  }
  const firstGuest = [...room.guests.values()][0];
  const said = firstGuest.latestView().said;
  let total = 0;
  for (const value of said) {
    assert.ok(value !== null, "everyone has said their number");
    total += value;
  }
  firstGuest.sendIntent({ k: "sum", v: total });
}

await check("guardian order: host first, then the others in order, no repeats", () => {
  const players = [
    { pid: "guest-b", name: "B", host: false },
    { pid: "host", name: "H", host: true },
    { pid: "guest-c", name: "C", host: false },
    { pid: "guest-b", name: "B again", host: false },
  ];
  assert.deepEqual(guardianOrder(players), ["host", "guest-b", "guest-c"]);
  assert.deepEqual(guardianOrder(null), []);
  assert.deepEqual(guardianOrder([null, 5, { pid: 3 }]), []);
});

await check("cleanIntent keeps a small flat move and strips t and g", () => {
  assert.deepEqual(cleanIntent({ k: "say", d: 12, t: 99, g: 4 }), { k: "say", d: 12 });
  assert.deepEqual(cleanIntent({ k: "key", c: "CST" }), { k: "key", c: "CST" });
  assert.deepEqual(cleanIntent({ k: "go", yes: true }), { k: "go", yes: true });
  assert.deepEqual(cleanIntent(JSON.parse('{"k":"x","n":-3}')), { k: "x", n: -3 });
});

await check("cleanIntent refuses big, nested or odd values", () => {
  const bad = [
    null,
    undefined,
    "text",
    42,
    [],
    [{ k: "a" }],
    {},
    { n: 1 },
    { k: 5 },
    { k: "" },
    { k: "a", n: 1.5 },
    { k: "a", n: 10000001 },
    { k: "a", n: NaN },
    { k: "a", n: Infinity },
    { k: "a", list: [1, 2] },
    { k: "a", inner: { n: 1 } },
    { k: "a", note: "x".repeat(17) },
    { k: "a", note: "<script>" },
    { k: "a", nothing: null },
    { k: "a", Upper: 1 },
    { k: "a", way_too_long_key: 1 },
    { k: "a", one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11 },
    JSON.parse('{"k":"a","__proto__":1}'),
    JSON.parse('{"k":"a","constructor":1}'),
    new Date(),
    new (class Thing {
      constructor() {
        this.k = "a";
      }
    })(),
  ];
  for (const value of bad) {
    assert.equal(cleanIntent(value), null, `refused: ${JSON.stringify(value)}`);
  }
  // A cleaned move is a brand new plain object.
  const original = { k: "a", n: 1 };
  assert.notEqual(cleanIntent(original), original);
});

await check("stampIntent and viewKey", () => {
  assert.deepEqual(stampIntent({ k: "say", d: 3 }, 2, 1500), { k: "say", d: 3, t: 1500, g: 2 });
  assert.equal(viewKey({ v: 1, t: 5, a: 1 }), viewKey({ v: 1, t: 99, a: 1 }));
  assert.notEqual(viewKey({ v: 1, t: 5, a: 1 }), viewKey({ v: 1, t: 5, a: 2 }));
});

await check("a host with 2 guests and 3 bots plays to the end through intents only", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(300);
  playToTheEnd(room);
  assert.ok(room.session.over, "the session is over");
  assert.equal(room.session.localResult().score > 0, true);
  for (const guest of room.guests.values()) {
    assert.ok(guest.result(), "every guest got the team result");
    assert.equal(guest.result().score, room.session.localResult().score);
    assert.ok(guest.result().breakdown);
    assert.equal(guest.latestView().isDone, true);
  }
  assert.ok(room.host.result());
  // The log holds the guests' moves stamped by the host with their guardians.
  const guardians = new Set();
  for (const entry of room.session.log) {
    if (entry[1] === "a" && entry[2].k === "say") {
      guardians.add(entry[2].g);
    }
  }
  assert.deepEqual([...guardians].sort(), [0, 1, 2, 3, 4, 5]);
});

await check("a host with 5 guests (6 humans, no bots) plays to the end", () => {
  const room = makeRoom(5, { humanCount: 6 });
  room.advance(300);
  playToTheEnd(room);
  assert.ok(room.session.over);
  assert.equal(room.guests.size, 5);
});

await check("each guest only ever gets views for its own guardian, with no one else's hidden number", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(300);
  playToTheEnd(room);
  const secrets = room.session.state.secrets;
  const said = room.session.state.said;
  for (const [pid, messages] of room.received) {
    const guardian = room.host.guardianOf(pid);
    assert.ok(messages.some((message) => {
      return message.kind === "view";
    }));
    for (const message of messages) {
      if (message.kind !== "view") {
        continue;
      }
      assert.equal(message.view.you, guardian, "the view is for this guest");
      // Before anyone says a number out loud, no other number is in the view.
      const text = JSON.stringify(message.view);
      for (let other = 0; other < 6; other += 1) {
        if (other === guardian) {
          continue;
        }
        const wasSaid = message.view.said[other] !== null;
        const appears = new RegExp(`\\b${secrets[other]}\\b`).test(text);
        assert.equal(appears, wasSaid, `guardian ${other}'s number only appears once said`);
      }
    }
    assert.ok(said.length === 6);
  }
});

await check("the real seed never appears in any message a guest receives", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(300);
  playToTheEnd(room);
  room.advance(5000);
  const everything = JSON.stringify([...room.received.values()]) + JSON.stringify(room.broadcastLog);
  assert.ok(!everything.includes(room.realSeed.text), "no real seed text");
  assert.ok(!everything.includes(String(room.realSeed.number)), "no real seed number");
  assert.ok(everything.includes(room.tag.text), "the tag is what is sent");
  assert.ok(!everything.includes('"secrets"'), "no state dumps");
});

await check("a guest's t and g are replaced: it cannot play as someone else", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(300);
  const firstGuest = room.guests.get("guest-1");
  // It tries to say a number as guardian 0 (the host) at time 0.
  firstGuest.sendIntent({ k: "say", d: 4242, g: 0, t: 0 });
  assert.equal(room.session.state.said[0], null, "the host's seat did not speak");
  assert.equal(room.session.state.said[1], 4242, "it spoke for its own seat");
  const entry = room.session.log.find((logged) => {
    return logged[2].k === "say" && logged[2].d === 4242;
  });
  assert.equal(entry[2].g, 1);
  assert.equal(entry[2].t, 300);
});

await check("intents from strangers, wrong tags and bad shapes are dropped", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  assert.equal(room.host.onMessage("stranger", { kind: "intent", seed: room.tag.text, action: { k: "ping" } }), false);
  assert.equal(room.host.onMessage("guest-1", { kind: "intent", seed: "TC-WRONG", action: { k: "ping" } }), false);
  assert.equal(room.host.onMessage("guest-1", { kind: "intent", seed: room.tag.text, action: { k: "ping", list: [1] } }), false);
  assert.equal(room.host.onMessage("guest-1", { kind: "view", seed: room.tag.text, action: { k: "ping" } }), false);
  assert.equal(room.host.onMessage("guest-1", null), false);
  assert.equal(room.session.state.pings, 0);
  assert.equal(room.host.onMessage("guest-1", { kind: "intent", seed: room.tag.text, action: { k: "ping" } }), true);
  assert.equal(room.session.state.pings, 1);
});

await check("a rule-breaking move is quietly ignored and the game goes on", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  const guest = room.guests.get("guest-1");
  guest.sendIntent({ k: "say", d: 7 });
  guest.sendIntent({ k: "say", d: 8 });
  assert.equal(room.session.state.said[1], 7);
  guest.sendIntent({ k: "nonsense" });
  assert.equal(room.session.over, false);
});

await check("more than the rate limit in one second is dropped", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  const guest = room.guests.get("guest-1");
  for (let count = 0; count < MAX_INTENTS_PER_SECOND + 10; count += 1) {
    guest.sendIntent({ k: "ping" });
  }
  assert.equal(room.session.state.pings, MAX_INTENTS_PER_SECOND);
  room.advance(1100);
  guest.sendIntent({ k: "ping" });
  assert.equal(room.session.state.pings, MAX_INTENTS_PER_SECOND + 1);
});

await check("a guest who leaves is replaced by a bot and the round still ends", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(300);
  let replaced = null;
  assert.equal(room.host.playerLeft("guest-2"), 2);
  assert.equal(room.session.state.humans.includes(2), false, "guardian 2 is a bot now");
  // The one who left can no longer play, and gets no more views.
  const countViewsFor = (pid) => {
    return room.received.get(pid).filter((message) => {
      return message.kind === "view";
    }).length;
  };
  const leaverMessagesBefore = countViewsFor("guest-2");
  assert.equal(room.host.onMessage("guest-2", { kind: "intent", seed: room.tag.text, action: { k: "ping" } }), false);
  room.host.localIntent({ k: "say", d: room.host.latestView().secret });
  room.guests.get("guest-1").sendIntent({ k: "say", d: room.guests.get("guest-1").latestView().secret });
  for (let beat = 0; beat < 8; beat += 1) {
    room.advance(300);
  }
  const guest = room.guests.get("guest-1");
  let total = 0;
  for (const value of guest.latestView().said) {
    assert.ok(value !== null);
    total += value;
  }
  guest.sendIntent({ k: "sum", v: total });
  assert.ok(room.session.over);
  assert.equal(countViewsFor("guest-2"), leaverMessagesBefore, "no more views were sent to the one who left");
  // Leaving twice, leaving as the host and leaving unknown are all harmless.
  assert.equal(room.host.playerLeft("guest-2"), null);
  assert.equal(room.host.playerLeft("host"), null);
  assert.equal(room.host.playerLeft("nobody"), null);
  assert.equal(replaced, null);
});

await check("onReplaced hears about the bot that took over", () => {
  let time = 0;
  const realSeed = newSeed(FAKE.code);
  const players = [
    { pid: "host", name: "Host", host: true },
    { pid: "guest-1", name: "One", host: false },
  ];
  const session = new GameSession(FAKE, realSeed, { h: 2, n: ["Host", "One"] }, { clock: () => { return time; } });
  const heard = [];
  const host = createCoopHost({
    definition: FAKE,
    session,
    players,
    me: "host",
    tag: "TC-TAG",
    now: () => { return time; },
    sendToPlayer() {},
    broadcast() {},
    onReplaced(pid, guardian) {
      heard.push([pid, guardian]);
    },
  });
  time = 50;
  host.playerLeft("guest-1");
  assert.deepEqual(heard, [["guest-1", 1]]);
  host.destroy();
  host.destroy();
});

// Counts the views one guest of a room was sent.
function viewsSentTo(room, pid) {
  return room.received.get(pid).filter((message) => {
    return message.kind === "view";
  }).length;
}

await check("a guest who drops for a moment keeps their seat and gets their view again", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(100);
  const everyone = ["host", "guest-1", "guest-2"];
  const withoutTwo = ["host", "guest-1"];
  room.roster(withoutTwo, []);
  room.advance(RETURN_GRACE_MILLISECONDS - 1000);
  room.roster(withoutTwo, []);
  assert.equal(room.session.state.humans.includes(2), true, "still a person inside the grace time");
  const viewsBefore = viewsSentTo(room, "guest-2");
  room.roster(everyone, []);
  assert.equal(viewsSentTo(room, "guest-2"), viewsBefore + 1, "the view is sent again as soon as they are back");
  room.guests.get("guest-2").sendIntent({ k: "say", d: room.guests.get("guest-2").latestView().secret });
  assert.notEqual(room.session.state.said[2], null, "their moves still count");
  // Away again, this time for too long: a bot takes over.
  room.roster(withoutTwo, []);
  room.advance(RETURN_GRACE_MILLISECONDS);
  room.roster(withoutTwo, []);
  assert.equal(room.session.state.humans.includes(2), false, "a bot has the seat after the grace time");
});

await check("a guest who left on purpose gets a bot at once", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(100);
  room.roster(["host", "guest-1"], ["guest-2"]);
  assert.equal(room.session.state.humans.includes(2), false);
  assert.equal(room.session.state.humans.includes(1), true);
});

await check("someone a bot replaced who comes back is told, can watch, and their moves are ignored", () => {
  const room = makeRoom(2, { humanCount: 3 });
  room.advance(100);
  room.roster(["host", "guest-1"], ["guest-2"]);
  const returning = room.guests.get("guest-2");
  let toldCount = 0;
  returning.onReplaced(() => {
    toldCount += 1;
  });
  const viewsWhileAway = viewsSentTo(room, "guest-2");
  room.advance(300);
  assert.equal(viewsSentTo(room, "guest-2"), viewsWhileAway, "no views while away");
  room.roster(["host", "guest-1", "guest-2"], []);
  room.roster(["host", "guest-1", "guest-2"], []);
  assert.equal(toldCount, 1, "told once");
  assert.equal(returning.isReplaced(), true);
  assert.equal(viewsSentTo(room, "guest-2"), viewsWhileAway + 1, "watching: their old seat's view again");
  assert.equal(returning.latestView().you, 2);
  assert.equal(room.host.onMessage("guest-2", { kind: "intent", seed: room.tag.text, action: { k: "ping" } }), false);
  // The rest of the team finishes and the watcher gets the result too.
  room.host.localIntent({ k: "say", d: room.host.latestView().secret });
  room.guests.get("guest-1").sendIntent({ k: "say", d: room.guests.get("guest-1").latestView().secret });
  for (let beat = 0; beat < 8; beat += 1) {
    room.advance(300);
  }
  let total = 0;
  for (const value of room.guests.get("guest-1").latestView().said) {
    total += value;
  }
  room.guests.get("guest-1").sendIntent({ k: "sum", v: total });
  room.advance(300);
  assert.ok(room.session.over);
  assert.notEqual(returning.result(), null, "the watcher has the team's result");
});

await check("a watcher who arrives after the end still gets the result", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  room.roster(["host"], ["guest-1"]);
  room.host.localIntent({ k: "say", d: room.host.latestView().secret });
  for (let beat = 0; beat < 8; beat += 1) {
    room.advance(300);
  }
  let total = 0;
  for (const value of room.host.latestView().said) {
    total += value;
  }
  room.host.localIntent({ k: "sum", v: total });
  for (let beat = 0; beat < 20; beat += 1) {
    room.advance(VIEW_REFRESH_MILLISECONDS);
  }
  const returning = room.guests.get("guest-1");
  assert.equal(returning.result(), null, "nothing reached them while away");
  room.roster(["host", "guest-1"], []);
  assert.notEqual(returning.result(), null);
});

await check("views are sent only when they change, plus a slow refresh", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  // Let the bots say their numbers first, so the view settles.
  for (let beat = 0; beat < 8; beat += 1) {
    room.advance(300);
  }
  const messages = room.received.get("guest-1");
  const countViews = () => {
    return messages.filter((message) => {
      return message.kind === "view";
    }).length;
  };
  const first = countViews();
  assert.ok(first >= 1);
  room.advance(300);
  room.advance(300);
  assert.equal(countViews(), first, "nothing changed, nothing sent");
  room.host.localIntent({ k: "say", d: room.host.latestView().secret });
  assert.equal(countViews(), first + 1, "a public change (the host said its number) is sent");
  room.advance(VIEW_REFRESH_MILLISECONDS);
  assert.equal(countViews(), first + 2, "the slow refresh resends an unchanged view");
});

await check("the clock goes out every couple of seconds and the guest follows it", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  const guest = room.guests.get("guest-1");
  const clocksBefore = room.broadcastLog.filter((message) => {
    return message.kind === "clock";
  }).length;
  room.advance(CLOCK_INTERVAL_MILLISECONDS);
  room.advance(CLOCK_INTERVAL_MILLISECONDS);
  const clocksAfter = room.broadcastLog.filter((message) => {
    return message.kind === "clock";
  }).length;
  assert.ok(clocksAfter >= clocksBefore + 2);
  const lastClock = room.broadcastLog.filter((message) => {
    return message.kind === "clock";
  }).pop();
  assert.equal(lastClock.t, room.session.elapsed());
  assert.equal(guest.elapsed(), room.session.elapsed());
});

await check("a guest ignores wrong tags, old or repeated views, other seats and nonsense", () => {
  const tag = "TC-TAG";
  const guest = createCoopGuest({ tag, sendToHost() {} });
  const view = { v: 1, you: 2, t: 100, secret: 5 };
  assert.equal(guest.onMessage({ kind: "view", seed: "other", seq: 1, view }), false);
  assert.equal(guest.guardian(), null);
  assert.equal(guest.elapsed(), null);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1, view: "text" }), false);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 0, view }), false);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1.5, view }), false);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1, view: { ...view, you: 9 } }), false);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1, view: { ...view, t: "late" } }), false);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1, view }), true);
  assert.equal(guest.guardian(), 2);
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 1, view }), false, "same sequence twice");
  assert.equal(guest.onMessage({ kind: "view", seed: tag, seq: 2, view: { ...view, you: 3 } }), false, "another seat");
  assert.equal(guest.onMessage({ kind: "clock", seed: tag, t: -4 }), false);
  assert.equal(guest.onMessage({ kind: "coop-over", seed: tag, result: { score: -1 } }), false);
  assert.equal(guest.onMessage({ kind: "coop-over", seed: tag, result: { score: 10.5 } }), false);
  assert.equal(guest.onMessage({ kind: "coop-over", seed: tag, result: null }), false);
  assert.equal(guest.onMessage({ kind: "mystery", seed: tag }), false);
  assert.equal(guest.onMessage(null), false);
  assert.equal(guest.result(), null);
  assert.equal(guest.onMessage({ kind: "coop-over", seed: tag, result: { score: 1234, breakdown: { turns: [] } } }), true);
  assert.deepEqual(guest.result(), { score: 1234, breakdown: { turns: [] } });
  // A second, different result does not overwrite the first.
  guest.onMessage({ kind: "coop-over", seed: tag, result: { score: 1, breakdown: null } });
  assert.equal(guest.result().score, 1234);
});

await check("a listener added late gets the latest view and the result straight away", () => {
  const tag = "TC-TAG";
  const guest = createCoopGuest({ tag, sendToHost() {} });
  guest.onMessage({ kind: "view", seed: tag, seq: 1, view: { v: 1, you: 1, t: 10 } });
  guest.onMessage({ kind: "coop-over", seed: tag, result: { score: 7, breakdown: null } });
  const seenViews = [];
  const seenResults = [];
  const stopView = guest.onView((view) => {
    seenViews.push(view.you);
  });
  guest.onOver((result) => {
    seenResults.push(result.score);
  });
  assert.deepEqual(seenViews, [1]);
  assert.deepEqual(seenResults, [7]);
  stopView();
  guest.onMessage({ kind: "view", seed: tag, seq: 2, view: { v: 1, you: 1, t: 20, extra: 1 } });
  assert.deepEqual(seenViews, [1], "stopped listening");
  guest.destroy();
  assert.equal(guest.sendIntent({ k: "ping" }), false, "a destroyed guest sends nothing");
});

await check("the result is sent again a few times after the end, then stops", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  playToTheEnd(room);
  assert.ok(room.session.over);
  const countOvers = () => {
    return room.broadcastLog.filter((message) => {
      return message.kind === "coop-over";
    }).length;
  };
  const first = countOvers();
  assert.ok(first >= 1);
  room.advance(VIEW_REFRESH_MILLISECONDS);
  assert.equal(countOvers(), first + 1);
  for (let round = 0; round < 40; round += 1) {
    room.advance(VIEW_REFRESH_MILLISECONDS);
  }
  const last = countOvers();
  room.advance(VIEW_REFRESH_MILLISECONDS * 3);
  assert.equal(countOvers(), last, "it stops repeating");
});

await check("the host's own view comes from the same views and moves go through the same checks", () => {
  const room = makeRoom(1, { humanCount: 2 });
  room.advance(100);
  const seen = [];
  const stop = room.host.onView((view) => {
    seen.push(view);
  });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].you, 0);
  assert.equal(room.host.localIntent({ k: "say", d: seen[0].secret, g: 3, t: 0 }), true);
  assert.equal(room.session.state.said[0], seen[0].secret, "host spoke for guardian 0 whatever g it sent");
  assert.ok(seen.length >= 2, "its view updated");
  stop();
  room.host.destroy();
  assert.equal(room.host.localIntent({ k: "ping" }), false, "a destroyed host takes nothing");
});

// The real Verity game, when it has been built: a smoke run of its co-op side.
const verityPath = new URL("../main-site/js/games/verity.js", import.meta.url);
if (existsSync(verityPath)) {
  const verity = await import(verityPath.href);
  for (const [name, definition, humans] of [
    ["Inside", verity.verityInside, 2],
    ["Ghosts", verity.verityGhosts, 2],
    ["Ghosts with 6 players", verity.verityGhosts, 6],
  ]) {
    await check(`real Verity ${name} co-op: views per guardian, no seed, a leaver becomes a bot`, () => {
      assert.ok(definition.coop, "has a co-op side");
      assert.ok(humans <= definition.coop.maxPlayers);
      let time = 0;
      const clock = () => {
        return time;
      };
      const realSeed = newSeed(definition.code);
      const tag = newSeed(definition.code);
      const players = [{ pid: "host", name: "Host", host: true }];
      for (let index = 1; index < humans; index += 1) {
        players.push({ pid: `guest-${index}`, name: `Guest ${index}`, host: false });
      }
      const names = players.map((player) => {
        return player.name;
      });
      const session = new GameSession(definition, realSeed, definition.coop.contextFor(names), { clock });
      const log = new Map();
      const core = createCoopHost({
        definition,
        session,
        players,
        me: "host",
        tag: tag.text,
        now: clock,
        autoAction: verity.autoAction,
        sendToPlayer(pid, message) {
          if (!log.has(pid)) {
            log.set(pid, []);
          }
          log.get(pid).push(JSON.parse(JSON.stringify(message)));
        },
        broadcast() {},
      });
      core.localIntent({ k: "go" });
      for (let beat = 0; beat < 20; beat += 1) {
        time += 500;
        core.tick();
      }
      for (const [pid, messages] of log) {
        const guardian = core.guardianOf(pid);
        assert.ok(messages.length > 0);
        for (const message of messages) {
          assert.equal(message.view.you, guardian);
          const text = JSON.stringify(message);
          assert.ok(!text.includes(realSeed.text));
          assert.ok(text.length < 16000);
        }
      }
      if (humans > 1) {
        const leaver = players[1].pid;
        const guardian = core.playerLeft(leaver);
        assert.equal(guardian, 1);
        assert.equal(session.state.humans.includes(1), false);
      }
      core.destroy();
    });
  }
  // Every game played together: a guest who leaves in the same moment as the host's own move.
  const { GAMES } = await import("../main-site/js/games/index.js");
  for (const definition of GAMES) {
    if (!definition.coop || typeof definition.coop.leaveAction !== "function") {
      continue;
    }
    await check(`${definition.id}: a leaver becomes a bot right after a move of the host`, () => {
      let time = 0;
      const clock = () => {
        return time;
      };
      const session = new GameSession(definition, newSeed(definition.code), definition.coop.contextFor(["Host", "Guest"]), { clock });
      const players = [{ pid: "host", name: "Host", host: true }, { pid: "guest", name: "Guest", host: false }];
      const core = createCoopHost({
        definition, session, players, me: "host", tag: "tag", now: clock, autoAction: definition.autoAction, sendToPlayer() {}, broadcast() {},
      });
      core.localIntent({ k: "go" });
      assert.equal(session.state.humans.includes(1), true);
      time += 5;
      assert.equal(core.playerLeft("guest"), 1);
      assert.equal(session.state.humans.includes(1), false);
      core.destroy();
    });
  }
} else {
  console.log("note Verity is not built yet: the real-game co-op checks were skipped");
}

console.log(`\n${passed} checks passed`);
if (process.exitCode) {
  console.log("Some checks FAILED");
}
