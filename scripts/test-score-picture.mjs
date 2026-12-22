// Checks the picture a shared Soundtrack score shows (api/_lib/score-picture.js
// and api/score/picture.js) with a small made-up game and a stand-in for the
// database. Run: node scripts/test-score-picture.mjs
// The drawing library is not needed: without it, the endpoint must send the
// reader on to the game's usual picture, and that is checked here.

import assert from "node:assert/strict";
import { pictureFacts, pictureSvg } from "../main-site/api/_lib/score-picture.js";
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

await check("the score, time and points are the kept ones, and the answers are counted", () => {
  assert.deepEqual(pictureFacts(summary, endState()), {
    score: 16651,
    durationMilliseconds: 321262,
    bases: [850, 0],
    parts: [
      { label: "Game", right: 1, total: 2 },
      { label: "Release", right: 1, total: 2 },
      { label: "Year", right: 1, total: 2 },
      { label: "Composers", right: 2, total: 6 },
    ],
  });
});

await check("the picture shows the score and never names a song, a release or a composer", () => {
  const svg = pictureSvg(pictureFacts(summary, endState()), "data:image/png;base64,");
  assert.ok(svg.includes(">16,651<"));
  assert.ok(svg.includes("2 tracks in 5:21"));
  assert.doesNotMatch(svg, /What We Fight For|Beyond Light|Witch Queen|Salvatori|Lewin|NaN|undefined/i);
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
  assert.equal((await call("GET", { id: "Sndtrck" })).status, 404);
  assert.equal((await call("POST", { id: "Sndtrck" })).status, 405);
});

await check("a picture that can't be drawn sends the reader to the game's usual one", async () => {
  rows = [{ summary: { ...summary, seed: "nonsense", context, packed: "nonsense" } }];
  const quietError = console.error;
  console.error = () => {};
  const reply = await call("GET", { id: "Sndtrck" });
  console.error = quietError;
  assert.equal(reply.status, 302);
  assert.equal(reply.address, soundtrack.art);
  assert.equal(reply.headers["Cache-Control"], "public, s-maxage=300");
});

console.log(`\n${passed} checks passed.`);
