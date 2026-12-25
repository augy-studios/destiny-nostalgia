// Checks the pictures shared scores and fishing trips show (api/_lib/score-cards.js,
// api/_lib/score-picture.js and api/score/picture.js) with small made-up games
// and a stand-in for the database. Run: node scripts/test-score-picture.mjs
// The drawing library is not needed: without it, the endpoint must send the
// reader on to the game's usual picture, and that is checked here.

import assert from "node:assert/strict";
import { scoreCard, tripCard } from "../main-site/api/_lib/score-cards.js";
import { pictureSvg } from "../main-site/api/_lib/score-picture.js";
import { readTrip } from "../main-site/js/fishing/trip.js";
import { PONDS } from "../main-site/js/fishing/fish-data.js";
import { getGame, listGames } from "../main-site/js/games/index.js";
import soundtrack from "../main-site/js/games/soundtrack.js";
import { newSeed } from "../main-site/js/engine/seed.js";
import { setupState } from "../main-site/js/engine/rules.js";

let passed = 0;

async function check(name, work) {
  try {
    await work();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// Two tracks, in the shape games had before the song title was asked.
const context = {
  g: true,
  p: 1,
  v: 1,
  q: [
    { c: "destiny-2-15@39", i: "destiny-2-15", m: ["moav", "lewin", "salvatori", "johnson"], r: ["destiny-2", "the-witch-queen", "destiny", "rise-of-iron"], t: "What We Fight For", y: [2017, 2022, 2014, 2016] },
    { c: "beyond-light-01@148", i: "beyond-light-01", m: ["lewin", "salvatori"], r: ["beyond-light", "curse-of-osiris", "destiny", "rise-of-iron"], t: "Beyond Light", y: [2020, 2018, 2014, 2016] },
  ],
};

// The end of that game: everything right on the first track but two of the
// composers, nothing right on the second.
function endState() {
  const state = setupState(soundtrack, newSeed("ST"), context);
  const [first] = state.questions;
  const right = { song: null, composers: ["lewin", "moav"] };
  for (const part of ["game", "release", "year"]) {
    right[part] = first[part].k;
  }
  const nothing = { song: null, game: null, release: null, year: null, composers: ["odonnell"] };
  return { ...state, answers: [right, nothing] };
}

const summary = {
  score: 16651,
  breakdown: { durationMs: 321262, turns: [{ base: 850 }, { base: 0 }] },
};

// Whether an SVG has a number or a word that was never worked out.
function assertWholeSvg(svg) {
  assert.doesNotMatch(svg, /NaN|undefined|null|Infinity/);
  assert.doesNotMatch(svg, /(width|height|r)="-/, "nothing has a negative size");
}

await check("Soundtrack: the score, time and points are the kept ones, and the answers are counted", () => {
  const card = scoreCard(soundtrack, summary, { state: endState() });
  assert.equal(card.title, "Soundtrack");
  assert.equal(card.big, "16,651");
  assert.equal(card.line, "points, 2 tracks in 5:21");
  assert.deepEqual(card.chart, { kind: "bars", bases: [850, 0] });
  assert.deepEqual(card.boxes, [
    { label: "Game", value: "1", of: 2 },
    { label: "Album", value: "1", of: 2 },
    { label: "Year", value: "1", of: 2 },
    { label: "Composers", value: "2", of: 6 },
  ]);
  const svg = pictureSvg(card, "data:image/png;base64,");
  assertWholeSvg(svg);
  assert.doesNotMatch(svg, /What We Fight For|Beyond Light|Witch Queen|Salvatori|Lewin/i, "no answer is on it");
});

await check("Close Up: where each picture was found, without the weapon's name", () => {
  const state = {
    questions: [{ answer: "Gjallarhorn" }, { answer: "Thorn" }],
    results: [{ solved: true, gaveUp: false, guesses: ["Gjallarhorn"] }, { solved: false, gaveUp: true, guesses: ["Hawkmoon", "Vex"] }],
  };
  const card = scoreCard(getGame("close-up-exotic"), summary, { state });
  assert.equal(card.title, "Close Up: Exotic");
  assert.deepEqual(card.chart.found, [0, null]);
  assert.equal(card.boxes[0].value, "1");
  assert.equal(card.boxes[2].value, "3");
  const svg = pictureSvg(card, "");
  assertWholeSvg(svg);
  assert.doesNotMatch(svg, /Gjallarhorn|Thorn|Hawkmoon/);
});

await check("Timeline: early is left, late is right, and spot on is the middle", () => {
  const question = { line: "release", answer: 18000, name: "Forsaken" };
  const state = { questions: [question, question, question], results: [{ day: 18000 }, { day: 17800 }, { day: 20700 }] };
  const card = scoreCard(getGame("timeline"), { ...summary, breakdown: { durationMs: 60000, turns: [{ base: 1000 }, { base: 700 }, { base: 0 }] } }, { state });
  const [spotOn, early, late] = card.chart.guesses;
  assert.equal(Math.abs(spotOn.offset), 0);
  assert.ok(early.offset < 0 && early.offset > -1);
  assert.equal(late.offset, 1);
  assert.equal(card.boxes[1].value, "Exactly right");
  const svg = pictureSvg(card, "");
  assertWholeSvg(svg);
  assert.doesNotMatch(svg, /Forsaken/);
});

await check("Oracles and Verity: a run that ended early shows how far it got", () => {
  const oraclesState = { cleared: [true, true, false, false, false], wave: 2, hits: 3, mode: "ranked", marks: 1 };
  const oraclesCard = scoreCard(getGame("oracles"), summary, { state: oraclesState, path: [], log: [] });
  assert.deepEqual(oraclesCard.chart.waves.map((wave) => { return wave.shot; }), [3, 4, 3, 0, 0]);
  assert.equal(oraclesCard.boxes[0].value, "2");
  assertWholeSvg(pictureSvg(oraclesCard, ""));

  const breakdown = { durationMs: 90000, turns: [{ base: 850, ms: 50000 }, { base: 0, ms: 40000 }, { base: 0, ms: 0 }] };
  const verityCard = scoreCard(getGame("verity"), { score: 900, breakdown }, { state: { results: [{ o: "won", b: 850 }, { o: "wipe", b: 0 }, null] } });
  assert.equal(verityCard.title, "Verity: Dissect");
  assert.deepEqual(verityCard.chart.rounds.map((round) => { return round.outcome; }), ["Cleared", "Team wiped", "Not played"]);
  assertWholeSvg(pictureSvg(verityCard, ""));
});

await check("Destinillion: a Daily's card reads only what its flight log shows everyone", () => {
  const turn = { isBonus: false, isRight: true, tier: "exotic", tierLabel: "Exotic", distance: 812, prompt: "SECRET", answer: "SECRET" };
  const missed = { isBonus: false, isRight: false, tier: null, tierLabel: null, distance: 0, prompt: "SECRET" };
  const card = scoreCard(getGame("destinillion"), { kind: "flight", mode: "d", day: "2026-12-22", checked: true, score: 812, turns: [turn, missed] }, null);
  assert.equal(card.line, "million km, Daily for 22 December 2026");
  const svg = pictureSvg(card, "");
  assertWholeSvg(svg);
  assert.doesNotMatch(JSON.stringify(card) + svg, /SECRET/);
});

await check("Fishing: the rarest fish come first, and a long list is cut short", () => {
  const card = tripCard(readTrip("1-1-8-2-0.3.2k-5.1.1o"));
  assert.equal(card.big, "4");
  assert.equal(card.line, "fish caught in 8 minutes");
  assert.equal(card.chart.kinds[0].name, "Agronatlantic Salmon");
  assert.deepEqual(card.boxes[3], { label: "Perfect Catches", value: "2", of: 4 });
  assertWholeSvg(pictureSvg(card, ""));
  const long = tripCard(readTrip(`1-7-1k-0-${[0, 1, 2, 3, 4, 5, 6, 7].map((index) => { return `${index}.1.1o`; }).join("-")}`));
  assert.equal(long.chart.kinds.length, 5);
  assert.equal(long.chart.hiddenCount, 3);
});

await check("Macrocosm: a wipe, a cleared round and one never played", () => {
  const results = [
    { outcome: "won", pairs: 2 }, { outcome: "wipe", pairs: 1 }, null,
  ];
  const turns = [{ base: 950, ms: 60000 }, { base: 300, ms: 130000 }, { base: 0, ms: 0 }];
  const card = scoreCard(getGame("macrocosm"), { score: 1250, breakdown: { turns, durationMs: 190000 } }, { state: { results } });
  assert.equal(card.title, "Macrocosm");
  assert.deepEqual(card.chart.rounds.map((round) => { return round.outcome; }), ["Cleared", "Wiped", "Not played"]);
  assert.deepEqual(card.boxes.map((box) => { return `${box.label}: ${box.value}`; }), ["Triangles put right: 6", "Planets lined up: 1", "Quickest round: 1:00"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Crypt Security: a cleared cycle, one the shields came back on, and a wipe", () => {
  const results = [{ o: "won", b: 1000, r: null, l: 8, w: 0 }, { o: "short", b: 500, r: null, l: 8, w: 0 }, { o: "wipe", b: 0, r: "cores", l: 8, w: 1 }];
  const turns = [{ base: 1000, ms: 70000 }, { base: 500, ms: 120000 }, { base: 0, ms: 130000 }];
  const card = scoreCard(getGame("crypt-security"), { score: 2000, breakdown: { turns, durationMs: 320000 } }, { state: { results } });
  assert.equal(card.title, "Crypt Security");
  assert.deepEqual(card.chart.rounds.map((round) => { return round.outcome; }), ["Cleared", "Shields came back", "Team wiped"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Solve the Riddle: right wheels, one beam out of time, and the slips", () => {
  const right = { outcome: "won", base: 1000, wrongs: 0, slips: 0 };
  const results = [right, { ...right, base: 725, wrongs: 1, slips: 1 }, { ...right, outcome: "lost", base: 0 }, right, right, right];
  const turns = results.map((result) => { return { base: result.base, ms: 40000 }; });
  const card = scoreCard(getGame("solve-the-riddle"), { score: 4725, breakdown: { turns, durationMs: 240000 } }, { state: { results } });
  assert.equal(card.title, "Solve the Riddle");
  assert.deepEqual(card.chart, { kind: "bars", bases: [1000, 725, 0, 1000, 1000, 1000] });
  assert.deepEqual(card.boxes.map((box) => { return box.value; }), ["5", "1", "1"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Hexahedron: lit sides, one that ran out of time, and the Centurions", () => {
  const lit = { outcome: "won", base: 1000, flips: 1, slips: 0, hits: 0, mostHits: 0 };
  const results = [lit, { ...lit, base: 925, slips: 1 }, { ...lit, outcome: "lost", base: 0, flips: 0 }, lit, lit, lit, { ...lit, outcome: "lost", base: 750, hits: 18, mostHits: 24 }];
  const turns = results.map((result) => { return { base: result.base, ms: 25000 }; });
  const card = scoreCard(getGame("hexahedron"), { score: 5675, breakdown: { turns, durationMs: 175000 } }, { state: { results } });
  assert.equal(card.title, "Hexahedron");
  assert.deepEqual(card.chart, { kind: "bars", bases: [1000, 925, 0, 1000, 1000, 1000, 750] });
  assert.deepEqual(card.boxes.map((box) => { return box.value; }), ["5", "18", "1"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Shuro Chi: a cleared floor, a wipe and one never played", () => {
  const results = [
    { outcome: "won", reason: null, base: 975, bars: 2, pictures: 3, slips: 1 }, { outcome: "wipe", reason: "song", base: 400, bars: 1, pictures: 1, slips: 0 }, null,
  ];
  const turns = [{ base: 975, ms: 120000 }, { base: 400, ms: 130000 }, { base: 0, ms: 0 }];
  const card = scoreCard(getGame("shuro-chi"), { score: 1375, breakdown: { turns, durationMs: 250000 } }, { state: { results, isFreed: false } });
  assert.equal(card.title, "Shuro Chi");
  assert.deepEqual(card.chart.rounds.map((round) => { return round.outcome; }), ["Cleared", "Wiped", "Not played"]);
  assert.deepEqual(card.boxes[0], { label: "Health bars", value: "3", of: 6 });
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Iatros: how every round went, the cubes, the missed fours and whether he fell", () => {
  const won = { outcome: "won", reason: null, base: 1500, cubes: 3, misses: 1 };
  const results = [won, { ...won, outcome: "lost", reason: "sand", base: 300, cubes: 1, misses: 4 }, won];
  const turns = results.map((result) => { return { base: result.base, ms: 90000 }; });
  const card = scoreCard(getGame("iatros"), { score: 3300, breakdown: { turns, durationMs: 270000 } }, { state: { results, health: 0 } });
  assert.equal(card.title, "Iatros [Epic]");
  assert.deepEqual(card.chart.rounds.map((round) => { return round.outcome; }), ["Opened up", "Out of time", "Opened up"]);
  assert.deepEqual(card.boxes.map((box) => { return box.value; }), ["Down", "7", "6"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("Reestablish Power: three circuits lit, one of them on two charges, and one out of time", () => {
  const lit = { outcome: "won", circuit: 0, base: 1000, secondsLeft: 20, isInOneGo: true, wrongs: 0, slips: 0 };
  const results = [lit, { ...lit, circuit: 2, base: 700, isInOneGo: false, wrongs: 2 }, { ...lit, circuit: 1 }, { ...lit, circuit: null, outcome: "lost", base: 0, isInOneGo: false }];
  const turns = results.map((result) => { return { base: result.base, ms: 60000 }; });
  const card = scoreCard(getGame("reestablish-power"), { score: 2700, breakdown: { turns, durationMs: 240000 } }, { state: { results } });
  assert.equal(card.title, "Reestablish Power");
  assert.deepEqual(card.chart, { kind: "bars", bases: [1000, 700, 1000, 0] });
  assert.deepEqual(card.boxes.map((box) => { return box.value; }), ["3", "2", "2"]);
  assertWholeSvg(pictureSvg(card, ""));
});

await check("every game that can be shared has a card of its own", () => {
  for (const definition of listGames()) {
    let family = definition.id;
    if (definition.variantOf) {
      family = definition.variantOf;
    }
    const known = ["flavour-text", "flavour-text-armour", "soundtrack", "close-up", "timeline", "destinillion", "destinillion-unlimited", "oracles", "verity", "macrocosm", "the-vault", "crypt-security", "solve-the-riddle", "hexahedron", "shuro-chi", "warpriest", "iatros", "reestablish-power"];
    assert.ok(known.includes(family), `${definition.id} needs a card in score-cards.js`);
  }
});

// The endpoint, over a stand-in for the database.
process.env.SUPABASE_URL = "https://database.invalid";
process.env.SUPABASE_SERVICE_KEY = "test-service-key";
let rows = [];
globalThis.fetch = async () => {
  return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
};
const handler = (await import("../main-site/api/score/picture.js")).default;

// Calls the endpoint and returns { status, headers, address }.
async function call(method, query) {
  const reply = { status: 0, headers: {}, address: null };
  const response = {
    setHeader(name, value) {
      reply.headers[name] = value;
    },
    status(code) {
      reply.status = code;
      return { json() {}, send() {} };
    },
    redirect(code, address) {
      reply.status = code;
      reply.address = address;
    },
  };
  await handler({ method, query, headers: {} }, response);
  return reply;
}

await check("a bad id, a missing score and another method are refused", async () => {
  assert.equal((await call("GET", { id: "no" })).status, 400);
  assert.equal((await call("GET", {})).status, 400);
  // A trip code that names one pond more than there are.
  const tooManyPonds = (2 ** PONDS.length).toString(36);
  assert.equal((await call("GET", { trip: `1-${tooManyPonds}-1-1-0.1.1o` })).status, 400);
  assert.equal((await call("GET", { id: "Sndtrck" })).status, 404);
  assert.equal((await call("POST", { id: "Sndtrck" })).status, 405);
});

await check("a picture that can't be drawn sends the reader to the game's usual one", async () => {
  rows = [{ game: "soundtrack", summary: { ...summary, seed: "nonsense", context, packed: "nonsense" } }];
  const quietError = console.error;
  console.error = () => {};
  const reply = await call("GET", { id: "Sndtrck" });
  console.error = quietError;
  assert.equal(reply.status, 302);
  assert.equal(reply.address, soundtrack.art);
  assert.equal(reply.headers["Cache-Control"], "public, s-maxage=300");
});

console.log(`\n${passed} checks passed.`);
