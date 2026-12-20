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
import flavourArmour, { buildContext as armourContext, marking as armourMarking, worthOf as armourWorthOf, PARTS as ARMOUR_PARTS } from "../main-site/js/games/flavour-text-armour.js";
import closeUp, { buildContext as closeUpContext, checkedContext, findBrokenPictures, isRight, POINTS, SPARES, ZOOMS } from "../main-site/js/games/close-up.js";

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

await check("Flavour Text [Armour] asks class and slot, maps class items, shares the points of parts not asked, and verifies", () => {
  const armourNames = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo"];
  const armourTypes = ["Helmet", "Gauntlets", "Chest Armor", "Leg Armor", "Hunter Cloak", "Titan Mark", "Warlock Bond", "Ghost Shell", "Helmet"];
  const classSlugs = ["titan", "hunter", "warlock", null];
  const armourRowList = armourNames.flatMap((armourName, rowIndex) => {
    let tier = "Legendary";
    if (rowIndex % 3 === 0) {
      tier = "Exotic";
    }
    const piece = {
      slug: `${armourName.toLowerCase()}-guard`,
      name: `${armourName} Guard`,
      tier: tier,
      armor_type: armourTypes[rowIndex % armourTypes.length],
      class_slug: classSlugs[rowIndex % classSlugs.length],
      summary: `Line ${rowIndex}: the ${armourNames[(rowIndex + 1) % armourNames.length].toLowerCase()} remembers what it owes.`,
      games: ["d2"],
      bungie: {},
    };
    if (rowIndex % 2 === 0) {
      piece.bungie = { d2: { image: `/common/destiny2_content/screenshots/a${rowIndex}.jpg` } };
    }
    const partner = {
      slug: `${armourName.toLowerCase()}-plate`,
      name: `Plate of ${armourName}`,
      tier: "Legendary",
      armor_type: armourTypes[(rowIndex + 3) % armourTypes.length],
      class_slug: classSlugs[(rowIndex + 1) % classSlugs.length],
      summary: `Another tale ${rowIndex} of a ${armourName.toLowerCase()}less night.`,
      games: ["d2"],
      bungie: { d2: { image: `/common/destiny2_content/screenshots/b${rowIndex}.jpg` } },
    };
    return [piece, partner];
  });
  const armourSeed = parseSeed("FA-BCDF-GHJK");
  const armourContextResult = armourContext(armourRowList, armourSeed);
  assert.equal(armourContextResult.q.length, 10);
  assert.deepEqual(armourContext(armourRowList, armourSeed), armourContextResult);
  const slotNames = ["Helmet", "Gauntlets", "Chest Armour", "Leg Armour", "Class Item"];
  const rowByName = new Map(
    armourRowList.map((row) => {
      return [row.name, row];
    }),
  );
  for (const question of armourContextResult.q) {
    const row = rowByName.get(question.n[0]);
    // Class: all three classes, the piece's own first; none when it has none.
    if (row.class_slug === null) {
      assert.equal(question.c, null);
    } else {
      assert.equal(question.c.length, 3);
      assert.deepEqual([...question.c].sort(), ["Hunter", "Titan", "Warlock"]);
      assert.equal(question.c[0].toLowerCase(), row.class_slug);
    }
    // Slot: four different ones, the piece's own first; none for a Ghost shell.
    if (row.armor_type === "Ghost Shell") {
      assert.equal(question.o, null);
      assert.equal(question.w, null);
    } else {
      assert.equal(question.o.length, 4);
      assert.equal(new Set(question.o).size, 4);
      assert.ok(question.o.every((slot) => {
        return slotNames.includes(slot);
      }));
      assert.equal(question.o[0], question.w);
    }
    if (/Cloak|Mark|Bond/.test(row.armor_type)) {
      assert.equal(question.o[0], "Class Item");
    }
  }
  assert.ok(armourContextResult.q.some((question) => {
    return question.o !== null && question.o[0] === "Class Item";
  }));
  assert.ok(armourContextResult.q.some((question) => {
    return question.c === null;
  }));
  assert.ok(armourContextResult.q.some((question) => {
    return question.l === null;
  }));

  let now = 0;
  const session = new GameSession(flavourArmour, armourSeed, armourContextResult, { clock: () => now });
  for (const question of session.state.qs) {
    // The class options are the three classes, shuffled.
    if (question.class !== null) {
      assert.deepEqual([...question.class.o].sort(), ["Hunter", "Titan", "Warlock"]);
    }
    if (question.slot !== null) {
      assert.equal(question.slot.o.length, 4);
    }
    // Everything right is 1000 a line, whatever was not asked.
    const everythingRight = Object.fromEntries(
      ARMOUR_PARTS.filter((part) => {
        return question[part];
      }).map((part) => {
        return [part, question[part].k];
      }),
    );
    assert.equal(armourMarking(question, everythingRight).base, 1000);
  }
  // A line asking every part is worth the listed points; one without a class
  // or a picture hands those points to the others.
  const fullLine = session.state.qs.find((question) => {
    return ARMOUR_PARTS.every((part) => {
      return question[part];
    });
  });
  if (fullLine) {
    assert.deepEqual(armourWorthOf(fullLine), { name: 400, look: 250, class: 150, slot: 100, rarity: 100 });
  }
  const noClassLine = session.state.qs.find((question) => {
    return question.class === null && question.look !== null && question.slot !== null;
  });
  if (noClassLine) {
    assert.deepEqual(armourWorthOf(noClassLine), { name: 470, look: 294, slot: 117, rarity: 117 });
  }

  assert.equal(session.act({ lock: true }), false); // nothing picked yet
  for (let lineIndex = 0; lineIndex < 10; lineIndex += 1) {
    const question = session.state.qs[lineIndex];
    now += 3000;
    // Right name, wrong rarity: the wrong one costs nothing.
    assert.ok(session.act({ pick: "name", i: question.name.k }));
    assert.ok(session.act({ pick: "rarity", i: 1 - question.rarity.k }));
    now += 1000;
    assert.ok(session.act({ lock: true }));
    assert.ok(armourMarking(question, session.state.answers[lineIndex]).base > 0);
    if (lineIndex === 9) {
      break;
    }
    now += 30000; // reading the answer: free
    assert.ok(session.act({ next: true }));
  }
  assert.ok(session.over);
  const localResult = session.localResult();
  const { result } = judge(flavourArmour, armourSeed, armourContextResult, session.log, now + 500);
  assert.equal(result.score, localResult.score);
  // There is no element or foundry pick in this game.
  assert.equal(
    new GameSession(flavourArmour, armourSeed, armourContextResult, { clock: () => now }).act({ pick: "element", i: 0 }),
    false,
  );
  // A class sent in a context of the weapons game's kind is damage.
  const damaged = JSON.parse(JSON.stringify(armourContextResult));
  damaged.q[0].c = ["Titan", "Hunter", "Warlock", "Titan"];
  assert.throws(() => {
    return new GameSession(flavourArmour, armourSeed, damaged, { clock: () => now });
  });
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

await check("Close Up's Legendary and Exotic choices use only their tier, and play and verify", async () => {
  const { closeUpLegendary, closeUpExotic } = await import("../main-site/js/games/close-up.js");
  const words = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo"];
  const rows = [];
  for (const tier of ["Legendary", "Exotic"]) {
    words.forEach((word, wordIndex) => {
      rows.push({
        slug: `${tier.toLowerCase()}-${word.toLowerCase()}`, name: `${tier} ${word}`, tier, weapon_type: "Hand Cannon",
        element_slug: "arc", games: ["d2"],
        bungie: { d2: { image: `/common/destiny2_content/screenshots/${tier.toLowerCase()}${wordIndex}.jpg` } },
      });
    });
  }
  const seed = parseSeed("CU-BCDF-GHJK");
  // The base game is the original: the same context as before, and all tiers.
  assert.equal(closeUp.id, "close-up");
  assert.equal(closeUp.code, "CU");
  assert.deepEqual(closeUpContext(rows, seed), closeUpContext(rows, seed, "close-up"));
  assert.ok(closeUpContext(rows, seed).q.some((q) => q.t === "Legendary"));
  assert.ok(closeUpContext(rows, seed).q.some((q) => q.t === "Exotic"));
  assert.deepEqual(closeUp.variants, ["close-up", "close-up-legendary", "close-up-exotic"]);
  assert.equal(closeUp.variantLabel, "All");
  assert.equal(closeUpLegendary.variantOf, "close-up");
  assert.equal(closeUpExotic.variantOf, "close-up");
  assert.equal(closeUpLegendary.code, "CUL");
  assert.equal(closeUpExotic.code, "CUE");
  assert.ok(GAMES.includes(closeUpLegendary) && GAMES.includes(closeUpExotic));
  // Each choice builds from its tier only, and differs from the others.
  const legendarySeed = parseSeed("CUL-BCDF-GHJK");
  const exoticSeed = parseSeed("CUE-BCDF-GHJK");
  assert.equal(legendarySeed.code, "CUL");
  assert.equal(exoticSeed.code, "CUE");
  const legendaryContext = closeUpLegendary.contextFor(rows, legendarySeed);
  const exoticContext = closeUpExotic.contextFor(rows, exoticSeed);
  assert.equal(legendaryContext.q.length, 10);
  assert.equal(exoticContext.q.length, 10);
  assert.ok(legendaryContext.q.every((q) => q.t === "Legendary"));
  assert.ok(exoticContext.q.every((q) => q.t === "Exotic"));
  assert.notDeepEqual(legendaryContext.q.map((q) => q.a), closeUpContext(rows, seed).q.map((q) => q.a));
  // Too few of a tier: no game.
  assert.equal(closeUpExotic.contextFor(rows.filter((row) => row.tier === "Legendary"), exoticSeed), null);
  // A variant plays through and the server's judge accepts it.
  let now = 0;
  const session = new GameSession(closeUpLegendary, legendarySeed, legendaryContext, { clock: () => now });
  for (let pictureIndex = 0; pictureIndex < 10; pictureIndex++) {
    now += 2000;
    assert.ok(session.act({ guess: session.state.qs[pictureIndex].answer }));
    if (pictureIndex < 9) {
      assert.ok(session.act({ next: true }));
    }
  }
  assert.ok(session.over);
  const { result } = judge(closeUpLegendary, legendarySeed, legendaryContext, session.log, now + 500);
  assert.equal(result.score, session.localResult().score);
  assert.ok(result.score > 0);
});

// A set of weapon rows for the swap checks: twenty weapons, ten of each tier.
function swapRows() {
  const names = ["Red", "Crown", "Storm", "Ghost", "Iron", "Moon", "Void", "Ember", "Wolf", "Star", "Ash", "Frost", "Thorn", "Echo", "Dawn", "Dusk", "Glass", "Stone", "River", "Cloud"];
  return names.map((name, index) => {
    let tier = "Legendary";
    if (index % 2 === 0) {
      tier = "Exotic";
    }
    return {
      slug: `${name.toLowerCase()}-king`, name: `${name} King`, tier, weapon_type: "Hand Cannon", element_slug: "arc", games: ["d2"],
      bungie: { d2: { image: `/common/destiny2_content/screenshots/${index}.jpg` } },
    };
  });
}

await check("Close Up contexts carry spares, and a swap is valid only before a guess and up to three times", async () => {
  const { closeUpLegendary, closeUpExotic } = await import("../main-site/js/games/close-up.js");
  const rows = swapRows();
  const variants = [
    { game: closeUp, seed: parseSeed("CU-BCDF-GHJK") },
    { game: closeUpLegendary, seed: parseSeed("CUL-BCDF-GHJK") },
    { game: closeUpExotic, seed: parseSeed("CUE-BCDF-GHJK") },
  ];
  for (const { game, seed } of variants) {
    const context = game.contextFor(rows, seed);
    assert.equal(context.q.length, 10);
    // Ten Legendary or Exotic weapons are not enough for ten pictures and spares.
    if (game === closeUp) {
      assert.equal(context.p.length, SPARES);
    } else {
      assert.equal(context.p, undefined);
    }
  }
  // The spares are the weapons after the ten, from the same tier filter.
  const legendaryRows = swapRows().concat(
    ["Tide", "Salt", "Sand", "Bone"].map((name, index) => {
      return { slug: `${name}-x`, name: `${name} Hammer`, tier: "Legendary", weapon_type: "Hand Cannon", element_slug: "arc", games: ["d2"], bungie: { d2: { image: `/extra/${index}.jpg` } } };
    }),
  );
  const legendarySeed = parseSeed("CUL-BCDF-GHJK");
  const legendaryContext = closeUpLegendary.contextFor(legendaryRows, legendarySeed);
  assert.equal(legendaryContext.p.length, SPARES);
  assert.ok(legendaryContext.p.every((picture) => picture.t === "Legendary"));
  const allPictures = legendaryContext.q.concat(legendaryContext.p);
  assert.equal(new Set(allPictures.map((picture) => picture.i)).size, 13);
  // Adding spares never changes the ten pictures.
  assert.equal(JSON.stringify(closeUpContext(rows, variants[0].seed).q), JSON.stringify(closeUp.contextFor(rows, variants[0].seed).q));

  const seed = variants[0].seed;
  const context = closeUp.contextFor(rows, seed);
  let now = 0;
  const session = new GameSession(closeUp, seed, context, { clock: () => now });
  // A swap before any guess puts the first spare in this picture's place.
  now += 1000;
  assert.equal(session.state.qs[0].answer, context.q[0].a);
  assert.ok(session.act({ swap: true }));
  assert.equal(session.state.qs[0].answer, context.p[0].a);
  assert.equal(session.state.qs.length, 10);
  assert.equal(session.state.swaps, 1);
  assert.equal(session.state.open, true);
  assert.equal(session.state.results.length, 0);
  // A swap with extra keys is refused.
  assert.equal(closeUp.validAction(session.state, { swap: true, extra: 1 }), false);
  // After a guess a swap is refused.
  now += 1000;
  assert.ok(session.act({ guess: "Nothing Like It" }));
  assert.equal(session.act({ swap: true }), false);
  // Scoring refers to the spare weapon.
  assert.ok(session.act({ guess: context.p[0].a }));
  assert.equal(closeUp.turnOutcome(session.state, 0).base, POINTS[1]);
  // A swap on a closed picture is refused.
  assert.equal(session.act({ swap: true }), false);
  assert.ok(session.act({ next: true }));
  // Two more swaps on picture 2, then the fourth is refused.
  now += 1000;
  assert.ok(session.act({ swap: true }));
  assert.ok(session.act({ swap: true }));
  assert.equal(session.state.qs[1].answer, context.p[2].a);
  assert.equal(session.act({ swap: true }), false);
  assert.equal(session.state.swaps, 3);
  // The rest of the game, then the server's judge agrees on the score.
  assert.ok(session.act({ guess: session.state.qs[1].answer }));
  for (let pictureIndex = 2; pictureIndex < 10; pictureIndex++) {
    assert.ok(session.act({ next: true }));
    now += 2000;
    assert.ok(session.act({ guess: session.state.qs[pictureIndex].answer }));
  }
  assert.ok(session.over);
  const { result } = judge(closeUp, seed, context, session.log, now + 500);
  assert.equal(result.score, session.localResult().score);
  assert.ok(result.score > 0);
  assert.equal(closeUp.describeAction({ swap: true }), "picture didn't load, swapped weapon");
  // A log that swaps after a guess is refused by the judge.
  const badLog = [[1000, "a", { guess: "Nothing Like It" }], [2000, "a", { swap: true }]];
  assert.throws(() => {
    judge(closeUp, seed, context, badLog, 3000);
  });
});

await check("A Close Up context without spares (an old game) still plays and verifies", async () => {
  const rows = swapRows();
  const seed = parseSeed("CU-BCDF-GHJK");
  const fullContext = closeUp.contextFor(rows, seed);
  const oldContext = { v: fullContext.v, q: fullContext.q };
  const state = setupState(closeUp, seed, oldContext);
  assert.equal(state.spares.length, 0);
  assert.equal(closeUp.validAction(state, { swap: true }), false);
  let now = 0;
  const session = new GameSession(closeUp, seed, oldContext, { clock: () => now });
  assert.equal(session.act({ swap: true }), false);
  for (let pictureIndex = 0; pictureIndex < 10; pictureIndex++) {
    now += 2000;
    assert.ok(session.act({ guess: session.state.qs[pictureIndex].answer }));
    if (pictureIndex < 9) {
      assert.ok(session.act({ next: true }));
    }
  }
  const { result } = judge(closeUp, seed, oldContext, session.log, now + 500);
  assert.equal(result.score, session.localResult().score);
  // Damaged spares are refused.
  assert.throws(() => {
    setupState(closeUp, seed, { v: fullContext.v, q: fullContext.q, p: "nope" });
  });
});

await check("The server's picture check swaps broken pictures for the next candidates", async () => {
  const rows = swapRows().concat(
    ["Tide", "Salt", "Sand", "Bone", "Silk", "Gold"].map((name, index) => {
      return { slug: `${name}-x`, name: `${name} Hammer`, tier: "Legendary", weapon_type: "Hand Cannon", element_slug: "arc", games: ["d2"], bungie: { d2: { image: `/extra/${index}.jpg` } } };
    }),
  );
  const seed = parseSeed("CU-BCDF-GHJK");
  const plainContext = closeUp.contextFor(rows, seed);
  const brokenPath = plainContext.q[3].i;
  const asked = [];
  function makeFetch(brokenPaths, status) {
    return async (url, options) => {
      assert.equal(options.method, "HEAD");
      const path = new URL(url).pathname;
      asked.push(path);
      if (brokenPaths.includes(path)) {
        return { ok: false, status };
      }
      return { ok: true, status: 200 };
    };
  }
  // Nothing broken: the same context, and only the ten plus spares were asked about.
  const cleanContext = await checkedContext(closeUp, rows, seed, makeFetch([], 404));
  assert.deepEqual(cleanContext, plainContext);
  assert.equal(asked.length, 13);
  // One broken picture is replaced by the next candidate; the others keep their place.
  const fixedContext = await checkedContext(closeUp, rows, seed, makeFetch([brokenPath], 404));
  const fixedPaths = fixedContext.q.concat(fixedContext.p).map((picture) => picture.i);
  assert.ok(!fixedPaths.includes(brokenPath));
  assert.equal(fixedContext.q.length, 10);
  assert.equal(fixedContext.p.length, 3);
  assert.deepEqual(fixedContext.q.slice(0, 3), plainContext.q.slice(0, 3));
  assert.deepEqual(await checkedContext(closeUp, rows, seed, makeFetch([brokenPath], 404)), fixedContext);
  // The fixed context plays through the judge like any other.
  let now = 0;
  const session = new GameSession(closeUp, seed, fixedContext, { clock: () => now });
  for (let pictureIndex = 0; pictureIndex < 10; pictureIndex++) {
    now += 2000;
    assert.ok(session.act({ guess: session.state.qs[pictureIndex].answer }));
    if (pictureIndex < 9) {
      assert.ok(session.act({ next: true }));
    }
  }
  assert.equal(judge(closeUp, seed, fixedContext, session.log, now + 500).result.score, session.localResult().score);
  // A broken replacement is replaced again (second round).
  const secondBroken = fixedContext.q[3].i;
  const twiceFixed = await checkedContext(closeUp, rows, seed, makeFetch([brokenPath, secondBroken], 404));
  assert.ok(!twiceFixed.q.concat(twiceFixed.p).some((picture) => picture.i === secondBroken));
  // The check failing is not trusted: no fetch, every call throwing, every picture
  // "broken", a timeout-like error or a server error all leave the context alone.
  assert.deepEqual(await checkedContext(closeUp, rows, seed, undefined), plainContext);
  const throwingFetch = async () => {
    throw new Error("network down");
  };
  assert.deepEqual(await checkedContext(closeUp, rows, seed, throwingFetch), plainContext);
  const everythingBroken = async () => {
    return { ok: false, status: 404 };
  };
  assert.deepEqual(await checkedContext(closeUp, rows, seed, everythingBroken), plainContext);
  assert.deepEqual(await checkedContext(closeUp, rows, seed, makeFetch([brokenPath], 503)), plainContext);
  assert.equal((await findBrokenPictures(["/a.jpg"], makeFetch(["/a.jpg"], 404))).size, 0);
});


// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

const timelineModule = await import("../main-site/js/games/timeline.js");
const {
  default: timelineGame, timelineDestiny1, timelineDestiny2, timelineLore, timelineMixed,
  buildContext: timelineContext, pointsForDaysOff, pointsForSlotsOff, clampDay, dayFromIso, formatDay, loreBands, loreEvents, datedReleases,
  rangeFor, offByText, slotsOffText, nudgedValue, valueFromFraction, daysFromCivil, civilFromDays,
} = timelineModule;
const { readFileSync } = await import("node:fs");

// Reads the info base's seed file (migrations/002) into table rows, the way the
// database would hand them over.
function seedTimelineTables() {
  const sql = readFileSync(new URL("../migrations/002_destinycorridors_infobase_seed.sql", import.meta.url), "utf8");
  const releases = [];
  const lore = [];
  for (const statement of sql.split(/\n(?=insert into )/)) {
    const head = /^insert into destinycorridors_(releases|lore_timeline) .*? values \('([^']*)', '((?:''|[^'])*)', '\{([a-z0-9,]*)\}'/s.exec(statement);
    if (!head) {
      continue;
    }
    const name = head[3].replace(/''/g, "'");
    const games = head[4].split(",").filter(Boolean);
    if (head[1] === "releases") {
      const tail = /, (\d+), '([a-z_]+)', '(\d{4}-\d{2}-\d{2})'::date, (null|'(\d{4}-\d{2}-\d{2})'::date), '[^']*'\) on conflict/.exec(statement);
      if (tail) {
        releases.push({ slug: head[2], name, games, kind: tail[2], released_on: tail[3], ended_on: tail[5] || null });
      }
    } else {
      const tail = /, (\d+), '([^']*)', '((?:''|[^'])*)'\) on conflict/.exec(statement);
      if (tail) {
        lore.push({ slug: head[2], name, sort_order: Number(tail[1]), era: tail[2], when_text: tail[3].replace(/''/g, "'") });
      }
    }
  }
  return { releases, lore };
}
const seedTables = seedTimelineTables();

// Plays a Timeline game to the end, placing every answer exactly (or off by
// `offset`), and returns the session and the clock's last time.
function playTimeline(definition, seedText, context, offset = 0) {
  let now = 0;
  const session = new GameSession(definition, seedText, context, { clock: () => now });
  const turns = definition.turnCount(session.state);
  for (let turnIndex = 0; turnIndex < turns; turnIndex++) {
    now += 4000;
    const question = session.state.qs[turnIndex];
    const placement = question.line === "lore" ? { slot: question.answer } : { day: question.answer + offset };
    if (question.line === "lore" && offset) {
      placement.slot = Math.min(session.state.lore.slots - 1, question.answer + Math.abs(offset) % 3);
    }
    assert.ok(session.act(placement), `placement ${turnIndex} is legal`);
    if (turnIndex < turns - 1) {
      assert.ok(session.act({ next: true }));
    }
  }
  assert.ok(session.over);
  return { session, now };
}

await check("Timeline reads the seed file: 5 Destiny 1 dated releases, civil dates round trip", () => {
  assert.equal(seedTables.releases.length, 44);
  assert.equal(seedTables.lore.length, 30);
  const d1 = datedReleases(seedTables.releases).filter((release) => release.games.includes("d1"));
  assert.equal(d1.length, 5);
  assert.equal(dayFromIso("1970-01-01"), 0);
  assert.equal(formatDay(dayFromIso("2018-09-14")), "14 Sep 2018");
  assert.equal(dayFromIso("2018-02-30"), null);
  assert.equal(dayFromIso(null), null);
  for (const day of [-1, 0, 59, 11000, 17000, 20000]) {
    const date = civilFromDays(day);
    assert.equal(daysFromCivil(date.year, date.month, date.day), day);
  }
});

await check("Timeline's context is deterministic, never repeats a prompt, and differs per choice", () => {
  const seed = parseSeed("TL-BCDF-GHJK");
  const first = timelineContext({ releases: seedTables.releases }, seed, "timeline");
  const second = timelineContext({ releases: [...seedTables.releases].reverse() }, seed, "timeline");
  assert.deepEqual(first, second);
  assert.equal(first.q.length, 10);
  const prompts = first.q.map((question) => `${question.s}|${question.t}`);
  assert.equal(new Set(prompts).size, 10);
  const endCount = first.q.filter((question) => question.t === "e").length;
  assert.ok(endCount >= 2 && endCount <= 3);
  assert.ok(first.q.every((question) => question.d >= first.r[0] && question.d <= first.r[1]));
  assert.equal(first.o, undefined);
  assert.notDeepEqual(first.q, timelineContext({ releases: seedTables.releases }, seed, "timeline-d2").q);
  for (const code of ["BCDF-GHJK", "LMNP-QRST", "VWXY-2345"]) {
    const manySeed = parseSeed(`TL-${code}`);
    const context = timelineContext({ releases: seedTables.releases }, manySeed, "timeline");
    assert.equal(new Set(context.q.map((question) => `${question.s}|${question.t}`)).size, context.q.length);
  }
});

await check("Timeline's Destiny 1 and 2 pools are filtered, and Destiny 1 is a short game on a narrow range", () => {
  const seed = parseSeed("TL1-BCDF-GHJK");
  const d1Context = timelineDestiny1.contextFor({ releases: seedTables.releases }, seed);
  const d1Slugs = new Set(seedTables.releases.filter((row) => row.games.includes("d1")).map((row) => row.slug));
  assert.equal(d1Context.q.length, 5);
  assert.ok(d1Context.q.every((question) => d1Slugs.has(question.s) && question.t === "l"));
  assert.ok(d1Context.r[1] - d1Context.r[0] < 4 * 366);
  assert.equal(civilFromDays(d1Context.r[0]).day, 1);
  assert.equal(civilFromDays(d1Context.r[0]).year, 2014);
  assert.equal(civilFromDays(d1Context.r[0]).month, 6);
  const d2Context = timelineDestiny2.contextFor({ releases: seedTables.releases }, parseSeed("TL2-BCDF-GHJK"));
  const d2Slugs = new Set(seedTables.releases.filter((row) => row.games.includes("d2")).map((row) => row.slug));
  assert.equal(d2Context.q.length, 10);
  assert.ok(d2Context.q.every((question) => d2Slugs.has(question.s)));
  assert.ok(d2Context.r[0] > d1Context.r[0]);
  // Too few dated releases: no game, and a damaged-row pool is ignored.
  assert.equal(timelineDestiny1.contextFor({ releases: seedTables.releases.filter((row) => row.slug === "destiny") }, seed), null);
  assert.equal(timelineGame.contextFor({ releases: [{ slug: "x", name: "X", games: ["d1"], released_on: "nope", ended_on: null }] }, seed), null);
});

await check("Timeline leaves out end dates that are not after the launch or are in the future", () => {
  const rows = [
    { slug: "a", name: "A", games: ["d2"], released_on: "2020-01-01", ended_on: "2020-06-01" },
    { slug: "b", name: "B", games: ["d2"], released_on: "2020-06-01", ended_on: "2031-01-01" },
    { slug: "c", name: "C", games: ["d2"], released_on: "2020-09-01", ended_on: "2020-01-01" },
    { slug: "d", name: "D", games: ["d2"], released_on: "2021-01-01", ended_on: null },
  ];
  const releases = datedReleases(rows);
  assert.deepEqual(releases.map((release) => release.end !== null), [true, false, false, false]);
  const range = rangeFor(releases);
  assert.equal(civilFromDays(range.start).month, 10);
  assert.equal(civilFromDays(range.start).year, 2019);
  assert.equal(civilFromDays(range.end).month, 5);
  assert.equal(civilFromDays(range.end).year, 2021);
});

await check("Timeline's scoring curves: full inside 14 days, smooth to 0 at 365; lore exact to 0 at 6 slots", () => {
  assert.equal(pointsForDaysOff(0), 1000);
  assert.equal(pointsForDaysOff(14), 1000);
  assert.equal(pointsForDaysOff(-14), 1000);
  assert.equal(pointsForDaysOff(15), 994);
  assert.equal(pointsForDaysOff(364), 0);
  assert.equal(pointsForDaysOff(365), 0);
  assert.equal(pointsForDaysOff(9999), 0);
  let previous = 1000;
  for (let days = 14; days <= 365; days++) {
    const points = pointsForDaysOff(days);
    assert.ok(points <= previous && points >= 0);
    assert.equal(points, pointsForDaysOff(-days));
    previous = points;
  }
  assert.equal(pointsForSlotsOff(0), 1000);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(pointsForSlotsOff), [694, 444, 250, 111, 28, 0, 0]);
  assert.equal(pointsForSlotsOff(-2), 444);
  assert.equal(offByText(-21), "3 weeks early");
  assert.equal(offByText(1), "1 day late");
  assert.equal(offByText(0), "exactly right");
  assert.equal(slotsOffText(-2), "2 events too early");
  assert.equal(slotsOffText(1), "1 event too late");
});

await check("Timeline's lore pool is in sort_order, with era runs as bands and a compact context", () => {
  const shuffledRows = [...seedTables.lore].reverse();
  const events = loreEvents(shuffledRows);
  assert.equal(events.length, 30);
  assert.deepEqual(events.map((event) => event.order), [...events.map((event) => event.order)].sort((a, b) => a - b));
  assert.equal(events[0].slug, "traveler-arrives");
  const bands = loreBands(events);
  // Bands cover every slot once, in order, and an era can come back as a second band.
  assert.equal(bands[0][1], 0);
  assert.equal(bands[bands.length - 1][2], 29);
  bands.forEach((band, index) => {
    if (index > 0) {
      assert.equal(band[1], bands[index - 1][2] + 1);
      assert.notEqual(band[0], bands[index - 1][0]);
    }
  });
  assert.ok(bands.filter((band) => band[0] === "Dark Age").length >= 2);
  const context = timelineLore.contextFor({ lore: seedTables.lore }, parseSeed("TLL-BCDF-GHJK"));
  assert.equal(context.q.length, 10);
  assert.equal(new Set(context.q.map((question) => question.s)).size, 10);
  assert.ok(context.q.every((question) => question.t === "o" && events[question.d].slug === question.s));
  assert.equal(context.o.n, 30);
  assert.equal(context.o.f, events[0].name);
  assert.equal(context.r, undefined);
  assert.ok(JSON.stringify(context).length < 4000);
  const state = timelineLore.setup(parseSeed("TLL-BCDF-GHJK"), context);
  assert.ok(state.qs.every((question) => question.era !== ""));
  assert.equal(timelineLore.contextFor({ lore: seedTables.lore.slice(0, 2) }, parseSeed("TLL-BCDF-GHJK")), null);
});

await check("Timeline's lore game plays and the judge verifies the same score", () => {
  const seed = parseSeed("TLL-BCDF-GHJK");
  const context = timelineLore.contextFor({ lore: seedTables.lore }, seed);
  const { session, now } = playTimeline(timelineLore, seed, context, 2);
  const { result } = judge(timelineLore, seed, context, session.log, now + 500);
  assert.equal(result.score, session.localResult().score);
  assert.ok(result.score > 0);
  // A placement off the line is not a legal move.
  const fresh = new GameSession(timelineLore, seed, context);
  assert.equal(fresh.act({ slot: 30 }), false);
  assert.equal(fresh.act({ slot: -1 }), false);
  assert.equal(fresh.act({ day: 100 }), false);
  assert.equal(fresh.act({ slot: 3, extra: 1 }), false);
  assert.equal(fresh.act({ next: true }), false);
});

await check("Timeline's dated games play and the judge verifies the same score", () => {
  for (const [definition, seedText] of [[timelineGame, "TL-BCDF-GHJK"], [timelineDestiny1, "TL1-BCDF-GHJK"], [timelineDestiny2, "TL2-BCDF-GHJK"]]) {
    const seed = parseSeed(seedText);
    const context = definition.contextFor({ releases: seedTables.releases }, seed);
    const { session, now } = playTimeline(definition, seed, context, 20);
    const { result } = judge(definition, seed, context, session.log, now + 500);
    assert.equal(result.score, session.localResult().score);
    assert.ok(result.score > 0);
    assert.equal(result.turns.length, definition.turnCount(session.state));
    assert.ok(result.turns.every((turn) => turn.base > 0 && turn.base <= 1000));
  }
});

await check("Timeline's mixed game has both lines, plays, verifies, and is registered with its choices", () => {
  const seed = parseSeed("TLM-BCDF-GHJK");
  const context = timelineMixed.contextFor(seedTables, seed);
  assert.equal(context.q.length, 10);
  assert.equal(context.q.filter((question) => question.t === "o").length, 5);
  assert.ok(context.r && context.o);
  assert.ok(JSON.stringify(context).length < 8000);
  assert.deepEqual(timelineMixed.contextFor(seedTables, seed), context);
  const { session, now } = playTimeline(timelineMixed, seed, context, -9);
  const { result } = judge(timelineMixed, seed, context, session.log, now + 500);
  assert.equal(result.score, session.localResult().score);
  assert.ok(result.score > 0);
  // Landmarks and replays: every frame can describe and draw itself.
  const controller = new ReplayController({ def: timelineMixed, seed, context, log: session.log });
  assert.ok(controller.frames.length > 10);
  const states = controller.frames.map((frame) => frame.state);
  for (const state of states) {
    const html = timelineModule.boardHtml(state, { replay: true });
    assert.ok(html.includes("tl-track"));
  }
  assert.ok(timelineMixed.describeAction({ day: context.q.find((question) => question.t !== "o").d }, states[0]) !== undefined);
  assert.deepEqual(timelineGame.variants, ["timeline", "timeline-d1", "timeline-d2", "timeline-lore", "timeline-mixed"]);
  assert.deepEqual([timelineGame, timelineDestiny1, timelineDestiny2, timelineLore, timelineMixed].map((definition) => definition.code), ["TL", "TL1", "TL2", "TLL", "TLM"]);
  for (const definition of [timelineDestiny1, timelineDestiny2, timelineLore, timelineMixed]) {
    assert.equal(definition.variantOf, "timeline");
    assert.ok(GAMES.includes(definition));
    assert.ok(definition.variantLabel);
  }
  assert.ok(GAMES.includes(timelineGame));
  // Each game's code reads back from a fresh seed.
  for (const definition of GAMES.filter((game) => game.id.startsWith("timeline"))) {
    assert.equal(parseSeed(newSeed(definition.code).text).code, definition.code);
  }
});

await check("Timeline's replay captions read well", () => {
  const seed = parseSeed("TL2-BCDF-GHJK");
  const context = timelineDestiny2.contextFor({ releases: seedTables.releases }, seed);
  const state = timelineDestiny2.setup(seed, context);
  const question = state.qs[0];
  const caption = timelineDestiny2.describeAction({ day: question.answer + 21 }, state);
  assert.match(caption, /^placed \d{1,2} [A-Z][a-z]{2} \d{4} \(3 weeks late\)$/);
  assert.equal(timelineDestiny2.describeAction({ next: true }, state), "next question");
  const loreSeed = parseSeed("TLL-BCDF-GHJK");
  const loreState = timelineLore.setup(loreSeed, timelineLore.contextFor({ lore: seedTables.lore }, loreSeed));
  const loreQuestion = loreState.qs[0];
  const slot = Math.min(29, loreQuestion.answer + 2);
  assert.match(timelineLore.describeAction({ slot }, loreState), /^placed position \d+ of 30, .+ \((2 events too late|exactly right)\)$/);
});

await check("Timeline's damaged contexts throw, and the range clamp holds", () => {
  const seed = parseSeed("TLM-BCDF-GHJK");
  const good = timelineMixed.contextFor(seedTables, seed);
  assert.doesNotThrow(() => timelineMixed.setup(seed, good));
  const damage = (change) => {
    const copy = JSON.parse(JSON.stringify(good));
    change(copy);
    assert.throws(() => timelineMixed.setup(seed, copy), /damaged/);
  };
  damage((copy) => { copy.r = [5, 5]; });
  damage((copy) => { copy.r = "no"; });
  damage((copy) => { copy.r = [0, 99999999]; });
  damage((copy) => { copy.q = []; });
  damage((copy) => { copy.q = "x"; });
  damage((copy) => { copy.q[0].t = "z"; });
  damage((copy) => { copy.q[0].n = ""; });
  damage((copy) => { copy.q.push({ ...copy.q[0] }); });
  damage((copy) => { const index = copy.q.findIndex((question) => question.t === "o"); copy.q[index].d = 999; });
  damage((copy) => { const index = copy.q.findIndex((question) => question.t !== "o"); copy.q[index].d = copy.r[1] + 1; });
  damage((copy) => { copy.o.b[1][1] = 99; });
  damage((copy) => { copy.o.b.pop(); });
  damage((copy) => { copy.o.n = 1; });
  damage((copy) => { delete copy.o; });
  damage((copy) => { delete copy.r; });
  assert.throws(() => timelineMixed.setup(seed, null), /missing/);
  assert.throws(() => timelineMixed.setup(seed, { v: 9, q: [] }), /missing/);
  // The clamp, and the slider's helpers.
  const range = { start: 100, end: 200 };
  assert.equal(clampDay(range, 50), 100);
  assert.equal(clampDay(range, 250), 200);
  assert.equal(clampDay(range, 150), 150);
  const state = timelineMixed.setup(seed, good);
  const datedQuestion = state.qs.find((question) => question.line === "dated");
  const loreQuestionInState = state.qs.find((question) => question.line === "lore");
  assert.equal(valueFromFraction(state, datedQuestion, -3), state.range.start);
  assert.equal(valueFromFraction(state, datedQuestion, 9), state.range.end);
  assert.equal(valueFromFraction(state, loreQuestionInState, 1), 29);
  assert.equal(valueFromFraction(state, loreQuestionInState, 0), 0);
  assert.equal(nudgedValue(state, datedQuestion, state.range.end - 2, 1, false), state.range.end);
  assert.equal(nudgedValue(state, loreQuestionInState, 0, -1, false), 0);
  assert.equal(nudgedValue(state, loreQuestionInState, 10, 1, true), 15);
  assert.equal(nudgedValue(state, datedQuestion, dayFromIso("2020-01-31") , 1, true), dayFromIso("2020-02-29"));
  // A placement outside the dated line is rejected by the rules.
  const datedFirst = timelineGame.setup(parseSeed("TL-BCDF-GHJK"), timelineGame.contextFor({ releases: seedTables.releases }, parseSeed("TL-BCDF-GHJK")));
  assert.equal(timelineGame.validAction(datedFirst, { day: datedFirst.range.start - 1 }), false);
  assert.equal(timelineGame.validAction(datedFirst, { day: datedFirst.range.end + 1 }), false);
  assert.equal(timelineGame.validAction(datedFirst, { day: datedFirst.range.start }), true);
  assert.equal(timelineGame.validAction(datedFirst, { day: 1.5 }), false);
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some failed" : ""}`);
