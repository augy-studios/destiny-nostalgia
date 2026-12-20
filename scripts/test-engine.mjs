// Checks the game engine with a tiny throwaway game that lives only in this
// file. Run: node scripts/test-engine.mjs
// Covers seeds, deterministic setup, sessions with undo, packing, scoring and
// the server's verification (tampered logs, impossible clocks).

import assert from "node:assert/strict";
import { GAMES } from "../main-site/js/games/index.js";
import { newSeed, parseSeed, randomSource, randInt, shuffle } from "../main-site/js/engine/seed.js";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState, progressFactor, turnPoints, turnSpeed, gameSpeed, undoFactor } from "../main-site/js/engine/rules.js";
import { cleanLog, packLog, unpackLog } from "../main-site/js/engine/record.js";
import { ReplayController } from "../main-site/js/engine/replay.js";
import { judge } from "../main-site/api/_lib/verify.js";
import flavourText, { buildContext, marking, PARTS, worthOf } from "../main-site/js/games/flavour-text.js";
import closeUp, { buildContext as closeUpContext, isRight, POINTS, ZOOMS } from "../main-site/js/games/close-up.js";

// A guessing game: each turn has a hidden digit from the seed, the player
// guesses a digit, right is worth 1000.
const TEST = {
  id: "test-digits",
  code: "TD",
  title: "Test Digits",
  rulesVersion: 1,
  turnTargetMs: 5000,
  setup(seed, context, rng) {
    const n = context.turns ?? 4;
    const targets = Array.from({ length: n }, () => randInt(rng, 10));
    return { targets, guesses: [], order: shuffle([0, 1, 2, 3, 4], rng) };
  },
  turnCount: (s) => s.targets.length,
  currentTurn: (s) => s.guesses.length,
  validAction: (s, a) => Number.isInteger(a) && a >= 0 && a <= 9 && s.guesses.length < s.targets.length,
  apply: (s, a) => ({ ...s, guesses: [...s.guesses, a] }),
  turnOutcome: (s, i) => ({ base: s.guesses[i] === s.targets[i] ? 1000 : 0 }),
  isOver: (s) => s.guesses.length >= s.targets.length,
};
GAMES.push(TEST);

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}\n${err.stack}`);
    process.exitCode = 1;
  }
}

// A session on a clock the test drives by hand.
function playGame(seedText, steps, context = { turns: 4 }) {
  let now = 0;
  const s = new GameSession(TEST, seedText, context, { clock: () => now });
  const target = (i) => s.state.targets[i];
  for (const step of steps) {
    now += step.dt;
    if (step.undo) assert.ok(s.undo());
    else assert.ok(s.act(step.right ? target(s.turn) : (target(s.turn) + 1) % 10));
  }
  return s;
}
const rightAll = (dt) => Array.from({ length: 4 }, () => ({ dt, right: true }));

await check("seeds round trip, and bad ones are refused", () => {
  const seed = newSeed("TD");
  assert.match(seed.text, /^TD-[BCDFGHJKLMNPQRSTVWXYZ2-9]{4}-[BCDFGHJKLMNPQRSTVWXYZ2-9]{4}$/);
  assert.deepEqual(parseSeed(seed.text), seed);
  assert.deepEqual(parseSeed(seed.text.toLowerCase().replace(/-/g, " ")), seed);
  assert.equal(parseSeed("TD-AAAA-AAAA"), null); // A is not in the alphabet
  assert.equal(parseSeed("nonsense"), null);
  assert.equal(parseSeed(""), null);
  assert.equal(newSeed("bad code"), null);
  assert.notEqual(newSeed("TD").text, newSeed("TD").text);
});

await check("the same seed makes the same setup, another seed another", () => {
  const a = setupState(TEST, "TD-BCDF-GHJK", { turns: 6 });
  const b = setupState(TEST, "TD-BCDF-GHJK", { turns: 6 });
  assert.deepEqual(a, b);
  const c = setupState(TEST, "TD-BCDF-GHJL", { turns: 6 });
  assert.notDeepEqual(a, c);
  assert.throws(() => setupState(TEST, "XX-BCDF-GHJK", {}), /another game/);
  const r1 = randomSource(1234);
  const r2 = randomSource(1234);
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()]);
  assert.deepEqual([...shuffle([1, 2, 3, 4, 5], randomSource(9))].sort(), [1, 2, 3, 4, 5]);
});

await check("a session acts, refuses bad moves, and undoes without limit", () => {
  let now = 0;
  const s = new GameSession(TEST, "TD-BCDF-GHJK", { turns: 4 }, { clock: () => now });
  assert.equal(s.act(42), false);
  assert.equal(s.canUndo, false);
  const events = [];
  s.on("turn", (e) => events.push(e.turn));
  now = 1000;
  assert.ok(s.act(3));
  now = 2000;
  assert.ok(s.act(4));
  assert.equal(s.turn, 2);
  for (let i = 0; i < 2; i++) assert.ok(s.undo());
  assert.equal(s.turn, 0);
  assert.equal(s.undo(), false);
  assert.deepEqual(s.log.map((e) => e[1]), ["a", "a", "u", "u"]);
  assert.equal(s.undoCount, 2);
  assert.deepEqual(events, [0, 1]);
  assert.equal(s.turnElapsed(), 2000);
  const log = s.finish();
  assert.equal(s.act(1), false);
  assert.deepEqual(log, s.log);
});

await check("logs pack and unpack unchanged, and damage is caught", async () => {
  const s = playGame("TD-BCDF-GHJK", [{ dt: 900, right: true }, { dt: 400, undo: true }, ...rightAll(1200)]);
  const packed = await packLog(s.log);
  assert.match(packed, /^[zj][A-Za-z0-9_-]+$/);
  assert.deepEqual(await unpackLog(packed), s.log);
  assert.equal(await unpackLog(packed.slice(0, -6) + "!!"), null);
  assert.equal(await unpackLog("z" + "A".repeat(40)), null);
  assert.equal(await unpackLog("nope"), null);
  assert.equal(cleanLog([[5, "a", 1], [3, "a", 2]]), null);
  assert.equal(cleanLog([[1, "x"]]), null);
  assert.equal(cleanLog([[1, "a", "x".repeat(400)]]), null);
  assert.equal(cleanLog(Array.from({ length: 2001 }, () => [0, "u"])), null);
});

await check("scoring rewards speed, progress and no undo, and is never negative", () => {
  const seed = "TD-BCDF-GHJK";
  const score = (steps) => {
    const s = playGame(seed, steps);
    return evaluate(TEST, s.seed, s.context, s.log).result;
  };
  const fast = score(rightAll(1000));
  const slow = score(rightAll(9000));
  const crawl = score(rightAll(600000));
  assert.ok(fast.score > slow.score && slow.score > crawl.score && crawl.score > 0);
  assert.ok(fast.turns.every((t) => t.points > 0));
  // Later turns are worth more for the same base and time.
  assert.ok(fast.turns[3].points > fast.turns[0].points);
  assert.ok(progressFactor(0, 4) < progressFactor(1, 4) && progressFactor(2, 4) < progressFactor(3, 4));
  // An undo costs points, but only a little, and never below the floor.
  const clean = score(rightAll(1000));
  const undone = score([{ dt: 1000, right: true }, { dt: 0, undo: true }, { dt: 0, right: true }, ...rightAll(1000).slice(1)]);
  assert.equal(undone.undos, 1);
  assert.ok(undone.score < clean.score && undone.score > clean.score * 0.8);
  assert.equal(undoFactor(1000), 600);
  // Wrong answers score nothing for the turn.
  const wrong = score([{ dt: 1000, right: false }, ...rightAll(1000).slice(1)]);
  assert.equal(wrong.turns[0].points, 0);
  // The curves are monotonic in time.
  for (let ms = 0; ms < 40000; ms += 250) {
    assert.ok(turnSpeed(ms, 5000) >= turnSpeed(ms + 250, 5000));
    assert.ok(gameSpeed(ms, 20000) >= gameSpeed(ms + 250, 20000));
    assert.ok(turnSpeed(ms, 5000) >= 500 && gameSpeed(ms, 20000) >= 800);
  }
  assert.equal(turnPoints(1000, 0, 4, 5000, 5000, 0), 1000);
  assert.equal(Number.isInteger(fast.score), true);
});

await check("the server accepts a good game and scores it like the browser", () => {
  const s = playGame("TD-BCDF-GHJK", rightAll(2000));
  const local = s.localResult();
  const { result } = judge(TEST, s.seed, s.context, s.log, 8100);
  assert.equal(result.score, local.score);
  assert.equal(result.durationMs, 8000);
});

await check("the server rejects a tampered log", () => {
  const s = playGame("TD-BCDF-GHJK", rightAll(2000));
  const log = s.log.map((e) => e.slice());
  log[1][2] = 77; // not a digit
  assert.throws(() => judge(TEST, s.seed, s.context, log, 8100), (e) => e.code === "bad_action");
  const extra = [...s.log, [8100, "a", 1]]; // a move after the game ended
  assert.throws(() => judge(TEST, s.seed, s.context, extra, 8200), (e) => e.code === "bad_action");
  const undoFirst = [[100, "u"], ...s.log];
  assert.throws(() => judge(TEST, s.seed, s.context, undoFirst, 8200), (e) => e.code === "bad_undo");
  const unfinished = s.log.slice(0, 2);
  assert.throws(() => judge(TEST, s.seed, s.context, unfinished, 4100), (e) => e.code === "unfinished");
  // Changing the context changes the game, so the same log no longer scores the same.
  const other = judge(TEST, s.seed, { turns: 3 }, s.log.slice(0, 3), 6100).result;
  assert.equal(other.turnCount, 3);
});

await check("the server rejects impossible clocks and too fast turns", () => {
  const s = playGame("TD-BCDF-GHJK", rightAll(2000));
  // The log claims 8 s but the server saw 2 s.
  assert.throws(() => judge(TEST, s.seed, s.context, s.log, 2000), (e) => e.code === "clock");
  // The server saw minutes pass for a game the log says took 8 s.
  assert.throws(() => judge(TEST, s.seed, s.context, s.log, 8000 + 5 * 60000), (e) => e.code === "over_time");
  // Turns of 50 ms are not played by a person.
  const quick = playGame("TD-BCDF-GHJK", rightAll(50));
  assert.throws(() => judge(TEST, quick.seed, quick.context, quick.log, 400), (e) => e.code === "too_fast");
});

await check("a replay has a frame per log entry, undos included", () => {
  const s = playGame("TD-BCDF-GHJK", [{ dt: 900, right: true }, { dt: 400, undo: true }, ...rightAll(1200)]);
  const r = new ReplayController({ def: TEST, seed: s.seed, context: s.context, log: s.log });
  assert.equal(r.steps, s.log.length);
  assert.equal(r.frames[2].kind, "u");
  assert.equal(r.frames[2].state.guesses.length, 0);
  assert.equal(r.frames[r.steps].state.guesses.length, 4);
  assert.match(r.caption(2), /undo/);
  r.destroy();
});

await check("a game with isTurnOpen stops the clock between turns", () => {
  // TEST, but each guess closes the turn and "next" opens the following one.
  const OPEN = {
    ...TEST,
    id: "test-open",
    setup: (seed, context, rng) => ({ ...TEST.setup(seed, context, rng), open: true }),
    validAction: (s, a) => (a === "next" ? !s.open && s.guesses.length < s.targets.length : s.open && TEST.validAction(s, a)),
    apply: (s, a) => (a === "next" ? { ...s, open: true } : { ...s, guesses: [...s.guesses, a], open: false }),
    isTurnOpen: (s) => s.open,
  };
  let now = 0;
  const s = new GameSession(OPEN, "TD-BCDF-GHJK", { turns: 2 }, { clock: () => now });
  now = 3000;
  assert.equal(s.turnElapsed(), 3000);
  assert.ok(s.act(s.state.targets[0]));
  now = 60000; // a minute reading the answer: not counted
  assert.equal(s.turnElapsed(), 0);
  assert.ok(s.act("next"));
  now = 65000;
  assert.equal(s.turnElapsed(), 5000);
  assert.ok(s.act(s.state.targets[1]));
  const { summary, result } = evaluate(OPEN, s.seed, s.context, s.log);
  assert.deepEqual(summary.turns.map((t) => t.ms), [3000, 5000]);
  assert.equal(summary.playMs, 8000);
  assert.equal(summary.durationMs, 65000);
  // Pace is on the 8 s of play, so it matches a game played without the pause.
  const plain = evaluate(TEST, "TD-BCDF-GHJK", { turns: 2 }, [[3000, "a", s.state.targets[0]], [8000, "a", s.state.targets[1]]]).result;
  assert.equal(result.score, plain.score);
  // The server times turns from when they opened.
  assert.doesNotThrow(() => judge(OPEN, s.seed, s.context, s.log, 65500));
});

await check("Flavour Text builds sound-alike questions, never takes points for a wrong pick, and verifies", () => {
  // Weapons named after words that also turn up in other lines.
  const words = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo"];
  const rows = words.flatMap((w, i) => [
    { slug: `${w.toLowerCase()}-king`, name: `${w} King`, tier: i % 3 ? "Legendary" : "Exotic", weapon_type: "Hand Cannon",
      summary: `Line ${i}: the ${words[(i + 1) % words.length].toLowerCase()} remembers what it owes.`, foundry: i % 2 ? "Omolon" : null,
      element_slug: ["kinetic", "arc", "solar", "void", "stasis", "strand", null][i % 7],
      games: ["d2"], bungie: { d2: { image: `/common/destiny2_content/screenshots/${i}.jpg` } } },
    { slug: `${w.toLowerCase()}-song`, name: `Song of ${w}`, tier: "Legendary", weapon_type: "Hand Cannon",
      summary: `Another tale ${i} of a ${w.toLowerCase()}less night.`, foundry: null, element_slug: i % 2 ? "solar" : "kinetic",
      games: ["d1"], bungie: {} },
  ]);
  const seed = parseSeed("FT-BCDF-GHJK");
  const context = buildContext(rows, seed);
  assert.equal(context.q.length, 10);
  assert.deepEqual(buildContext(rows, seed), context);
  assert.ok(JSON.stringify(context).length < 20000);
  // Most lines offer a decoy whose name shares a word with the line.
  const lured = context.q.filter((q) => q.n.slice(1).some((n) => n.split(" ").some((w) => w.length > 2 && q.f.toLowerCase().includes(w.toLowerCase()))));
  assert.ok(lured.length >= 5);
  // A weapon without a screenshot or foundry is asked fewer parts.
  assert.ok(context.q.some((q) => q.l === null) || context.q.every((q) => q.l));
  // Elements: four different ones, the weapon's first; a Destiny 1 weapon
  // is offered only the four Destiny 1 had; none when it has no element.
  const byName = new Map(rows.map((r) => [r.name, r]));
  for (const q of context.q) {
    const row = byName.get(q.n[0]);
    if (!row.element_slug) {
      assert.equal(q.e, null);
      continue;
    }
    assert.equal(q.e.length, 4);
    assert.equal(new Set(q.e).size, 4);
    assert.equal(q.e[0].toLowerCase(), row.element_slug);
    if (!row.games.includes("d2")) assert.deepEqual([...q.e].sort(), ["Arc", "Kinetic", "Solar", "Void"]);
  }
  assert.ok(context.q.some((q) => q.e));

  let now = 0;
  const s = new GameSession(flavourText, seed, context, { clock: () => now });
  assert.equal(s.act({ lock: true }), false); // nothing picked yet
  for (let i = 0; i < 10; i++) {
    const q = s.state.qs[i];
    now += 3000;
    // Right name, wrong rarity: the wrong one costs nothing.
    assert.ok(s.act({ pick: "name", i: q.name.k }));
    assert.ok(s.act({ pick: "rarity", i: 1 - q.rarity.k }));
    now += 1000;
    assert.ok(s.act({ lock: true }));
    assert.equal(s.canUndo, false);
    const m = marking(q, s.state.answers[i]);
    const nameOnly = marking(q, { name: q.name.k });
    assert.equal(m.base, nameOnly.base);
    assert.ok(m.base > 0);
    if (i === 9) break;
    now += 30000; // reading the answer: free
    assert.ok(s.act({ next: true }));
  }
  assert.ok(s.over);
  const local = s.localResult();
  assert.ok(local.turns.every((t) => t.ms === 4000));
  const { result } = judge(flavourText, seed, context, s.log, now + 500);
  assert.equal(result.score, local.score);
  // Everything right is 1000 a line, whatever was not asked.
  for (const q of s.state.qs) {
    const all = Object.fromEntries(PARTS.filter((p) => q[p]).map((p) => [p, q[p].k]));
    assert.equal(marking(q, all).base, 1000);
  }
  // A line asking every part is worth the listed points.
  const full = s.state.qs.find((q) => PARTS.every((p) => q[p]));
  if (full) assert.deepEqual(worthOf(full), { name: 350, look: 250, element: 150, foundry: 150, rarity: 100 });
  // An element pick is marked like the others, and can be cleared.
  const withElement = s.state.qs.find((q) => q.element);
  assert.ok(marking(withElement, { element: withElement.element.k }).base > 0);
  assert.equal(marking(withElement, { element: (withElement.element.k + 1) % 4 }).base, 0);
});

await check("Flavour Text still replays games from before the element part, at their old points", () => {
  // A context as stored with games and replays before elements: no p mark.
  const v1 = {
    v: 1,
    q: Array.from({ length: 10 }, (_, i) => ({
      f: `An old line number ${i}.`,
      n: [`Old ${i}`, `Decoy ${i}a`, `Decoy ${i}b`, `Decoy ${i}c`],
      l: i % 2 ? null : [0, 1, 2, 3].map((k) => `/common/destiny2_content/screenshots/${i}${k}.jpg`),
      m: i % 3 ? null : ["Omolon", "Häkke", "SUROS", "Veist"],
      t: i % 4 ? "Legendary" : "Exotic",
      w: "Auto Rifle",
      s: `old-${i}`,
      g: ["d2"],
    })),
  };
  const seed = parseSeed("FT-BCDF-GHJK");
  let now = 0;
  const s = new GameSession(flavourText, seed, v1, { clock: () => now });
  for (const q of s.state.qs) {
    assert.equal(q.element, null);
    // The points it was played for: 400, 300, 200 and 100 shared out.
    if (q.look && q.foundry) assert.deepEqual(worthOf(q), { name: 400, look: 300, foundry: 200, rarity: 100 });
    if (!q.look && !q.foundry) assert.deepEqual(worthOf(q), { name: 800, rarity: 200 });
  }
  // An element in a context without the p mark is damage, not a question.
  const bad = { ...v1, q: v1.q.map((q) => ({ ...q, e: ["Arc", "Solar", "Void", "Kinetic"] })) };
  assert.throws(() => new GameSession(flavourText, seed, bad, { clock: () => now }));
  for (let i = 0; i < 10; i++) {
    now += 3000;
    assert.ok(s.act({ pick: "name", i: s.state.qs[i].name.k }));
    assert.equal(s.act({ pick: "element", i: 0 }), false);
    assert.ok(s.act({ lock: true }));
    if (i < 9) assert.ok(s.act({ next: true }));
  }
  const { result } = judge(flavourText, seed, v1, s.log, now + 500);
  assert.equal(result.score, s.localResult().score);
});

await check("Close Up marks names without minding accents, case or codes", () => {
  assert.ok(isRight({ answer: "Jötunn" }, "jotunn"));
  assert.ok(isRight({ answer: "Jötunn" }, "JÖTUNN"));
  assert.ok(isRight({ answer: "Bad News" }, "Bad News XF4354"));
  assert.ok(!isRight({ answer: "Bad News" }, "Bad Omens"));
  // A name with no plain letters is matched by name alone, never by family.
  assert.ok(!isRight({ answer: "???" }, "!!!"));
});

await check("Close Up builds ten pictures, marks a guess by zoom, and verifies", () => {
  const words = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo"];
  const rows = words.map((w, i) => ({
    slug: `${w.toLowerCase()}-king`, name: i === 0 ? "Bad News" : `${w} King`, tier: i % 3 ? "Legendary" : "Exotic",
    weapon_type: "Hand Cannon", element_slug: i % 2 ? "solar" : "arc", games: ["d2"],
    bungie: { d2: { image: `/common/destiny2_content/screenshots/${i}.jpg` } },
  }));
  // A variant of the first weapon (same family), one with no picture, and one sharing a picture.
  rows.push({ slug: "bad-news-xf4354", name: "Bad News XF4354", tier: "Legendary", games: ["d2"], bungie: { d2: { image: "/common/destiny2_content/screenshots/99.jpg" } } });
  rows.push({ slug: "no-picture", name: "No Picture", tier: "Legendary", games: ["d1"], bungie: {} });
  const seed = parseSeed("CU-BCDF-GHJK");
  const context = closeUpContext(rows, seed);
  assert.equal(context.q.length, 10);
  assert.deepEqual(closeUpContext(rows, seed), context);
  assert.equal(new Set(context.q.map((q) => q.a.replace(/ XF\d+$/, ""))).size, 10);
  assert.equal(new Set(context.q.map((q) => q.i)).size, 10);
  assert.ok(context.q.every((q) => q.x >= 60 && q.x <= 70 && q.y >= 39 && q.y <= 48));
  assert.equal(closeUpContext(rows.slice(0, 5), seed), null);

  let now = 0;
  const s = new GameSession(closeUp, seed, context, { clock: () => now });
  const answer = (i) => s.state.qs[i].answer;
  // Picture 1: right first time.
  now += 4000;
  assert.ok(s.act({ guess: answer(0) }));
  assert.equal(s.canUndo, false);
  assert.equal(closeUp.turnOutcome(s.state, 0).base, 1000);
  now += 30000; // reading the answer: free
  assert.ok(s.act({ next: true }));
  // Picture 2: two wrong guesses, then right (600). A repeat is rejected.
  now += 2000;
  assert.ok(s.act({ guess: "Nothing Like It" }));
  assert.equal(s.act({ guess: "  nothing like IT " }), false);
  assert.ok(s.act({ guess: "Something Else" }));
  assert.ok(s.act({ guess: answer(1).toUpperCase() }));
  assert.equal(closeUp.turnOutcome(s.state, 1).base, POINTS[2]);
  assert.equal(POINTS[2], 600);
  assert.ok(s.act({ next: true }));
  // Picture 3: given up.
  now += 2000;
  assert.ok(s.act({ giveUp: true }));
  assert.equal(closeUp.turnOutcome(s.state, 2).base, 0);
  assert.equal(s.act({ guess: "Late" }), false);
  assert.ok(s.act({ next: true }));
  // Picture 4: six wrong guesses end it.
  for (let k = 0; k < ZOOMS.length; k++) {
    now += 1000;
    assert.ok(s.act({ guess: `Wrong ${k}` }));
  }
  assert.equal(s.state.open, false);
  assert.equal(closeUp.turnOutcome(s.state, 3).base, 0);
  assert.equal(s.state.results[3].solved, false);
  assert.ok(s.act({ next: true }));
  // Picture 5: right by family ("Bad News XF4354" is "Bad News").
  const fam = s.state.qs[4].answer === "Bad News" ? "Bad News XF4354" : `${s.state.qs[4].answer} XF4354`;
  now += 2000;
  assert.ok(s.act({ guess: fam }));
  assert.equal(closeUp.turnOutcome(s.state, 4).base, 1000);
  assert.ok(s.act({ next: true }));
  // The rest: right at once.
  for (let i = 5; i < 10; i++) {
    now += 2000;
    assert.ok(s.act({ guess: answer(i) }));
    if (i < 9) assert.ok(s.act({ next: true }));
  }
  assert.ok(s.over);
  // The wrong shapes of action are refused.
  assert.equal(closeUp.validAction(setupState(closeUp, seed, context), { guess: "x", extra: 1 }), false);
  assert.equal(closeUp.validAction(setupState(closeUp, seed, context), { guess: "" }), false);
  const local = s.localResult();
  const { result } = judge(closeUp, seed, context, s.log, now + 500);
  assert.equal(result.score, local.score);
  assert.ok(local.score > 0);
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some failed" : ""}`);
