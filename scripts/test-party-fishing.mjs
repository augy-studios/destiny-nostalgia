// Checks a party fishing together without a browser: the messages
// (js/fishing/party-wire.js), the host's side and the guests' (party-shore.js),
// the bots (fishing-bot.js), how the party and strangers are put together
// (pond-company.js) and the names strangers send (js/display-names.js).
// Run: node scripts/test-party-fishing.mjs
import assert from "node:assert/strict";
import { mock } from "node:test";
import { readDisplayName } from "../main-site/js/display-names.js";
import { cleanName } from "../main-site/api/_lib/names.js";
import { fishById } from "../main-site/js/fishing/fish-data.js";
import { startFishingBot } from "../main-site/js/fishing/fishing-bot.js";
import { poukaVisitAt } from "../main-site/js/fishing/pouka-visits.js";
import { isActivePond } from "../main-site/js/fishing/activity.js";
import { readLiveMessage, writeLiveMessage } from "../main-site/js/fishing/live-pond.js";
import { createPartyShore, HOST_LOST_MILLISECONDS, RETURN_MILLISECONDS } from "../main-site/js/fishing/party-shore.js";
import { readAction, readChat, readMe, readWho, writeAction, writeChat, writeMe, writeWho } from "../main-site/js/fishing/party-wire.js";
import { createPondCompany } from "../main-site/js/fishing/pond-company.js";
import { placeX, SHORE_PLACES } from "../main-site/js/fishing/shore-places.js";

mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
let now = 0;
function pass(milliseconds) {
  for (let done = 0; done < milliseconds; done += 100) {
    now += 100;
    mock.timers.tick(100);
  }
}
const LIVE_ID = "abcdefghijkl";

/* The messages ------------------------------------------------------- */

assert.deepEqual(readMe(writeMe({ isHere: true, liveId: LIVE_ID })), { isHere: true, liveId: LIVE_ID });
assert.deepEqual(readMe({ kind: "fishing-me", h: 0, i: "<b>" }), { isHere: false, liveId: "" });
assert.equal(readMe({ kind: "fishing-do" }), null);
assert.deepEqual(readAction(writeAction({ kind: "cast", x: 1.234, z: -9 }, "host")), { pid: "host", action: { kind: "cast", id: "party0000000", x: 1.23, z: -9 } });
for (const bad of [null, {}, { kind: "fishing-do" }, writeAction({ kind: "bye" }), writeAction({ kind: "want" }), writeAction({ kind: "cast", x: 99, z: -9 })]) {
  assert.equal(readAction(bad), null);
}
assert.deepEqual(readChat(writeChat("hello", { pid: "host", name: "Augy" })), { pid: "host", name: "Augy", text: "hello" });
assert.deepEqual(readChat(writeChat("hi", { pid: "p", name: "Shit\u200bhead" })), { pid: "p", name: "S*******", text: "hi" });
assert.equal(readWho({ kind: "fishing-who", p: "edz", w: [] }).hasChat, false, "an older host");
assert.deepEqual(readChat(writeChat("sh1t!")), { pid: "", name: "Player", text: "s***!" });
for (const bad of [null, {}, writeChat(""), writeChat(" \u200b "), writeChat(7), writeMe({ isHere: true, liveId: "" })]) {
  assert.equal(readChat(bad), null);
}
const person = { pid: "host", name: "Augy", isBot: false, place: 7, bobber: { x: 1, z: -9 }, liveId: LIVE_ID };
assert.deepEqual(readWho(writeWho("edz", [person])), { pondId: "edz", hasChat: true, people: [person] });
assert.equal(readWho(writeWho("moon", [person])), null);
assert.equal(readWho(writeWho("edz", [person, { ...person, pid: "x" }])).people.length, 1, "one to a place");
assert.equal(readWho(writeWho("edz", [person, { ...person, place: 2 }])).people.length, 1, "and one place each");
assert.equal(readWho(writeWho("edz", [{ ...person, place: 8 }])).people.length, 0);
assert.equal(readWho({ kind: "fishing-who", p: "edz", w: [null, 4, { pid: "a", s: 1, n: 5 }] }).people[0].name, "Player");

/* Names ------------------------------------------------------------- */

assert.deepEqual(readDisplayName("  Augy   S "), { name: "Augy S", problem: null });
for (const blank of ["\u3164", "\uffa0", "a\u115f", "a\u200bb"]) {
  assert.equal(readDisplayName(blank).problem, "bad_name", "nothing to see");
}
for (const rude of ["fu\u0323ck", "fu\u0441k", "f\u00fcck", "\u0455hit"]) {
  assert.notEqual(readDisplayName(rude).problem, null, rude);
}
for (const fine of ["Zoë", "Дмитрий", "தமிழ்", "สมชาย", "하늘", "李小龍", "Γιώργος", "José-7"]) {
  assert.equal(readDisplayName(fine).problem, null, fine);
  assert.equal(readDisplayName(fine).name, fine.normalize("NFKC"));
}
assert.equal(readDisplayName("<img src=x>").problem, "bad_name");
assert.equal(readDisplayName("sh1t").problem, "rude_name");
assert.equal(readDisplayName(undefined).problem, "empty_name");
assert.equal(cleanName(" Augy "), "Augy");
assert.throws(() => { cleanName("f u c k"); }, (error) => { return error.status === 400 && error.code === "rude_name"; });
const land = { kind: "land", id: LIVE_ID, fishId: "hadrian-koi", weightKilograms: 3.5, isPerfect: false };
assert.equal(readLiveMessage(writeLiveMessage({ ...land, name: "Augy" })).name, "Augy");
const here = { kind: "here", id: LIVE_ID, place: 1, ageSeconds: 0, bobber: null };
assert.deepEqual(readLiveMessage(writeLiveMessage({ ...here, name: "Augy" })), { ...here, name: "Augy" });
assert.equal(readLiveMessage(writeLiveMessage({ ...land, name: "sh1t" })).name, null, "a rude name isn't shown");
assert.equal(readLiveMessage(writeLiveMessage({ ...land, name: null })).name, null);

/* A bot --------------------------------------------------------------- */

{
  const actions = [];
  const bot = startFishingBot({ place: 5, pondId: "edz", getWeather: () => { return "storm"; }, getGuardianCount: () => { return 1; }, onAction: (action) => { actions.push({ ...action, at: now }); } });
  pass(600000);
  const kinds = actions.map((action) => { return action.kind; });
  assert.match(kinds.join(" ") + " ", /^(charge cast bite (hook land pickup|empty) )+(charge ?)?(cast ?)?(bite ?)?(hook ?)?(land ?)?$/);
  const catches = actions.filter((action) => { return action.kind === "land"; });
  assert.ok(catches.length > 10 && catches.length < 60, String(catches.length));
  for (const action of actions) {
    assert.notEqual(readAction(writeAction(action, "bot-1")), null, JSON.stringify(action));
    if (action.kind === "land") {
      assert.ok(fishById(action.fishId).ponds.includes("edz"));
    }
    if (action.kind === "cast") {
      assert.ok(Math.abs(action.x - placeX(5)) <= 1.1);
    }
  }
  bot.stop();
  actions.length = 0;
  pass(60000);
  assert.equal(actions.length, 0);
}

// A bot at the Pouka Pond gets the players' odds while a pouka is there.
{
  let visitTime = Date.UTC(2026, 11, 1);
  while (poukaVisitAt("neomuna-pouka-pond", visitTime) === null) {
    visitTime += 1000;
  }
  let quietTime = visitTime;
  while (poukaVisitAt("neomuna-pouka-pond", quietTime) !== null) {
    quietTime += 1000;
  }
  const rarities = [quietTime, visitTime].map((time) => {
    const caught = [];
    const bot = startFishingBot({ place: 1, pondId: "neomuna-pouka-pond", random: () => { return 0.54; }, wallClock: () => { return time; }, getWeather: () => { return "clear"; }, getGuardianCount: () => { return 1; }, onAction: (action) => { caught.push(action); } });
    pass(60000);
    bot.stop();
    return fishById(caught.find((action) => { return action.kind === "land"; }).fishId).rarity;
  });
  assert.equal(rarities[1], "rare", "with a pouka there the same dice give a rarer fish");
  if (!isActivePond("neomuna-pouka-pond", quietTime)) {
    assert.equal(rarities[0], "uncommon");
  }
}

/* A party ------------------------------------------------------------- */

const party = { players: [{ pid: "host", name: "Hosty" }, { pid: "guest-aa", name: "Ana" }, { pid: "guest-bb", name: "Ben" }], left: [] };
const guests = new Map();
let host = null;
const startedBots = [];
let isLinkUp = true;
function newShore(options) {
  const player = { state: null, actions: [], said: [], people: [], pondChanges: 0 };
  player.shore = createPartyShore({ pondId: "edz", botCount: 0, getParty: () => { return party; }, onPeople: (people) => { player.people = people; }, ...options }, {
    now: () => { return now; },
    startBot: (botOptions) => {
      const bot = { ...botOptions, isStopped: false, stop() { bot.isStopped = true; } };
      startedBots.push(bot);
      return bot;
    },
  });
  player.shore.listen({ onChange: (state) => { player.state = state; }, onAction: (pid, action) => { player.actions.push(`${pid} ${action.kind}`); }, onSay: (pid, name, text) => { player.said.push(`${pid} ${name}: ${text}`); } });
  player.shore.onPondChange(() => { player.pondChanges += 1; });
  return player;
}
function newGuest(pid) {
  const guest = newShore({ isHost: false, me: pid, send: (data) => { if (isLinkUp) { host.shore.hear(pid, JSON.parse(JSON.stringify(data))); } } });
  guests.set(pid, guest);
  return guest;
}
host = newShore({ isHost: true, me: "host", botCount: 2, send: (data) => {
  for (const guest of guests.values()) {
    if (isLinkUp) {
      guest.shore.hear("host", JSON.parse(JSON.stringify(data)));
    }
  }
} });
const ana = newGuest("guest-aa");
const ben = newGuest("guest-bb");
assert.equal(host.state.place, null, "the host hasn't opened the pond yet");
host.shore.arrive("");
ana.shore.arrive(LIVE_ID);
ben.shore.arrive("");
assert.deepEqual([host.state.place, ana.state.place, ben.state.place], [0, 1, 2]);
assert.deepEqual(ana.state.others.map((other) => { return other.name; }), ["Hosty", "Ben", "Drifter (bot)", "Cayde-6 (bot)"]);
assert.deepEqual(ana.state.others.map((other) => { return other.isBot; }), [false, false, true, true]);
assert.equal(ben.state.others.find((other) => { return other.pid === "guest-aa"; }).liveId, LIVE_ID);
assert.equal(ana.state.others.find((other) => { return other.pid === "guest-bb"; }).hasJustCome, true);

// What each does goes to everybody else, once.
ana.shore.tell("cast", { x: 1, z: -9 });
startedBots[0].onAction({ kind: "charge" });
host.shore.tell("bite");
// Party chat goes to everybody but whoever said it, with the name the host knows.
{
  const guest = guests.values().next().value;
  const guestPid = guests.keys().next().value;
  assert.equal(guest.shore.say("nice shit"), "sent");
  assert.match(host.said.at(-1), new RegExp(`^${guestPid} .+: nice s\\*\\*\\*$`));
  assert.equal(guest.said.length, 0);
  assert.equal(host.shore.say("hello"), "sent");
  assert.match(guest.said.at(-1), /^host .+: hello$/);
  for (let count = 0; count < 9; count += 1) {
    guest.shore.say(`again ${count}`);
  }
  assert.equal(host.said.length, 5, "five in ten seconds");
}
assert.deepEqual(host.actions, ["guest-aa cast", "bot-1 charge"]);
assert.deepEqual(ben.actions, ["guest-aa cast", "bot-1 charge", "host bite"]);
assert.deepEqual(ana.actions, ["bot-1 charge", "host bite"]);

// Ana looks at the lobby: her rod goes, and her place waits for her.
ana.shore.leave();
assert.equal(host.state.others.some((other) => { return other.pid === "guest-aa"; }), false);
ana.shore.tell("cast", { x: 1, z: -9 });
assert.equal(host.actions.length, 2, "nothing is done from the lobby");
ana.shore.arrive("");
assert.equal(ana.state.place, 1);

// A message that got lost is put right within a few seconds.
isLinkUp = false;
ben.shore.leave();
isLinkUp = true;
assert.equal(host.state.others.length, 4);
pass(6000);
assert.equal(host.state.others.length, 3);
ben.shore.arrive("");

// Ben's phone is in a pocket for a minute: he's still there. Leaving is different.
party.players = party.players.slice(0, 2);
pass(60000);
assert.equal(host.state.others.length, 4);
party.players.push({ pid: "guest-bb", name: "Ben" });
pass(2000);
party.players.pop();
pass(RETURN_MILLISECONDS - 5000);
assert.equal(host.state.others.length, 4, "the wait starts afresh each time");
pass(10000);
assert.equal(host.state.others.length, 3);
party.left = ["guest-aa"];
party.players = party.players.slice(0, 1);
pass(1500);
assert.deepEqual(host.state.others.map((other) => { return other.pid; }), ["bot-1", "bot-2"]);

// The party fills up: a bot makes room for the last one.
guests.clear();
party.left = [];
party.players = [{ pid: "host", name: "Hosty" }];
for (let index = 1; index <= 6; index += 1) {
  party.players.push({ pid: `friend-${index}`, name: `Friend ${index}` });
  newGuest(`friend-${index}`).shore.arrive("");
}
assert.equal(host.state.people.length, SHORE_PLACES);
assert.deepEqual(host.state.people.filter((other) => { return other.isBot; }).map((other) => { return other.pid; }), ["bot-1"]);
assert.equal(startedBots[1].isStopped, true);
assert.equal(new Set(host.state.people.map((other) => { return other.place; })).size, SHORE_PLACES);

// Nobody has gone, so there is room for no ninth. When one loses their
// connection, whoever takes their seat in the lobby gets their place here too.
party.players = party.players.filter((player) => { return player.pid !== "friend-6"; });
party.players.push({ pid: "friend-7", name: "Friend 7" }, { pid: "friend-8", name: "Friend 8" });
newGuest("friend-7").shore.arrive("");
assert.equal(host.state.people.some((other) => { return other.isBot; }), false);
newGuest("friend-8").shore.arrive("");
assert.deepEqual(host.state.people.map((other) => { return other.pid; }).filter((pid) => { return ["friend-6", "friend-7", "friend-8"].includes(pid); }).sort(), ["friend-7", "friend-8"]);
guests.get("friend-8").shore.endParty();
assert.deepEqual(guests.get("friend-8").people, []);

// Another pond: everybody comes along, and nobody but the host can do it.
const friend = guests.get("friend-1");
friend.shore.changePond("nessus");
assert.equal(host.state.pondId, "edz");
host.shore.changePond("nessus");
assert.equal(friend.state.pondId, "nessus");
assert.deepEqual([host.pondChanges, friend.pondChanges], [1, 1]);

// Strangers to the party, floods and nonsense get nowhere.
host.actions.length = 0;
host.shore.hear("nobody-00", writeAction({ kind: "bite" }));
host.shore.hear("friend-1", { kind: "fishing-who", p: "edz", w: [] });
friend.shore.hear("friend-2", writeWho("edz", []));
assert.equal(host.actions.length, 0);
assert.equal(friend.state.pondId, "nessus");
for (let count = 0; count < 500; count += 1) {
  friend.shore.tell("bite");
}
assert.ok(host.actions.length < 30);

// The host is gone: after a while a guest is alone.
isLinkUp = false;
pass(HOST_LOST_MILLISECONDS - 6000);
assert.equal(friend.state.others.length, SHORE_PLACES - 1);
pass(8000);
assert.equal(friend.state.others.length, 0);
isLinkUp = true;
pass(6000);
assert.equal(friend.state.others.length, SHORE_PLACES - 1, "and back when the host is");
// The host ends the party.
party.players = [];
party.left = null;
pass(1500);
assert.deepEqual(host.state.people.map((other) => { return other.pid; }), ["host"]);
for (const guest of guests.values()) {
  guest.shore.stop();
}
host.shore.stop();
assert.ok(startedBots.every((bot) => { return bot.isStopped; }));

/* The party and strangers together ------------------------------------ */

{
  let live = null;
  const strangerId = "strangerstra";
  let partyListener = null;
  const told = [];
  const fakeParty = { listen(listener) { partyListener = listener; }, arrive(liveId) { told.push(`arrive ${liveId}`); }, leave() { told.push("leave"); }, tell(kind, details) { told.push([kind, details]); }, say() { return "sent"; }, hasChat() { return true; } };
  const seen = { place: null, others: [], moments: [], arrivals: [] };
  const liveTold = [];
  const said = [];
  let channels = [];
  const company = createPondCompany({
    onPlace: (place) => { seen.place = place; },
    onOthers: (others) => { seen.others = others; },
    onArrival: (name) => { seen.arrivals.push(name); },
    onMoment: (id, message, name) => { seen.moments.push([id, message.kind, name, message.x]); },
    onSay: (...parts) => { said.push(parts); },
    onChannels: (newChannels) => { channels = newChannels; },
  }, {
    party: fakeParty,
    company: "everyone",
    getName: () => { return "Augy"; },
    now: () => { return now; },
    makeLive: (callbacks) => {
      live = { callbacks, pondId: null, join(pondId) { live.pondId = pondId; }, leave() { live.pondId = null; }, wake() {}, getId() { return LIVE_ID; }, tell(kind, details) { liveTold.push([kind, details]); }, say() { return 0; }, dispose() {} };
      return live;
    },
  });
  company.arrive("edz");
  assert.equal(live.pondId, "edz");
  assert.deepEqual(told, [`arrive ${LIVE_ID}`]);
  const mate = { pid: "guest-aa", name: "Ana", isBot: false, place: 1, bobber: null, liveId: "matematemate", isMe: false, hasJustCome: false };
  partyListener.onChange({ pondId: "edz", place: 0, people: [], others: [mate] });
  live.callbacks.onPlace(3);
  live.callbacks.onOthers([
    { id: "matematemate", place: 0, bobber: null, hasJustCome: false },
    { id: strangerId, place: 1, bobber: { x: 1.2, z: -9 }, hasJustCome: false },
  ]);
  assert.equal(seen.place, 0, "the party's place counts");
  assert.deepEqual(seen.others.map((other) => { return [other.id, other.place]; }), [["party:guest-aa", 1], [strangerId, 2]], "Ana is there once, the stranger moves up");
  assert.ok(Math.abs(seen.others[1].bobber.x - placeX(2)) < 0.001, "with their line");
  live.callbacks.onMoment(strangerId, { kind: "cast", x: 1.2, z: -9 });
  live.callbacks.onMoment("matematemate", { kind: "bite" });
  partyListener.onAction("guest-aa", { kind: "bite" });
  live.callbacks.onMoment(strangerId, { kind: "land", name: "Zed" });
  assert.deepEqual(seen.moments.map((moment) => { return moment.slice(0, 3); }), [[strangerId, "cast", null], ["party:guest-aa", "bite", "Ana"], [strangerId, "land", "Zed"]]);
  assert.ok(Math.abs(seen.moments[0][3] - placeX(2)) < 0.001);
  // Strangers see this player's line from their own side.
  company.tell("cast", { x: 0.5, z: -9 });
  assert.deepEqual(told.at(-1), ["cast", { x: 0.5, z: -9 }]);
  assert.ok(Math.abs(liveTold.at(-1)[1].x - (0.5 + placeX(3))) < 0.001);
  company.tell("land", { fishId: "hadrian-koi", weightKilograms: 3, isPerfect: false });
  assert.equal(liveTold.at(-1)[1].name, "Augy");
  // Who is new is said once, by name if they have one.
  const newcomer = { id: "newcomernewc", name: "Kim", place: 4, bobber: null, hasJustCome: true };
  const nameless = { id: "namelessname", name: null, place: 5, bobber: null, hasJustCome: true };
  assert.deepEqual(seen.arrivals, [], "nobody who was here before");
  live.callbacks.onOthers([newcomer]);
  live.callbacks.onOthers([newcomer, nameless]);
  assert.deepEqual(seen.arrivals, ["Kim", null]);
  now += 300000;
  live.callbacks.onOthers([]);
  live.callbacks.onOthers([newcomer]);
  assert.equal(seen.arrivals.length, 2, "a moment away is no arrival");
  live.callbacks.onOthers([]);
  now += 300000;
  live.callbacks.onOthers([newcomer]);
  assert.equal(seen.arrivals.length, 3);
  partyListener.onChange({ pondId: "edz", place: 0, people: [], others: [mate, { ...mate, pid: "guest-bb", name: "Ben", place: 2, liveId: "", hasJustCome: true }] });
  assert.equal(seen.arrivals.at(-1), "Ben");
  // A full party leaves no room for strangers.
  const many = [];
  for (let place = 1; place < SHORE_PLACES; place += 1) {
    many.push({ ...mate, pid: `p${place}`, liveId: "", place });
  }
  partyListener.onChange({ pondId: "edz", place: 0, people: [], others: many });
  assert.equal(seen.others.some((other) => { return other.id === strangerId; }), false);
  // Both channels, and what each one gives.
  assert.deepEqual(channels, ["party", "local"]);
  assert.equal(company.say("party", "hi"), "sent");
  assert.equal(company.say("local", "hi"), "alone", "nobody outside the party");
  live.callbacks.onSay(strangerId, null, "hello");
  partyListener.onSay("guest-aa", "Ana", "hey");
  assert.deepEqual(said, [["local", strangerId, null, "hello"], ["party", "party:guest-aa", "Ana", "hey"]]);
  // Only the party.
  company.setCompany("party");
  assert.deepEqual(channels, ["party"]);
  assert.equal(live.pondId, null);
  assert.equal(told.at(-1), "arrive ");
  liveTold.length = 0;
  company.tell("bite");
  assert.equal(liveTold.length, 0, "strangers hear nothing");
  company.leave();
  assert.equal(told.at(-1), "leave");
  assert.deepEqual(seen.others, []);
}

console.log("party fishing: ok");
process.exit(0);
