// Checks the Warpriest rules (main-site/js/games/warpriest*.js) and the server's
// clock check (main-site/api/_lib/verify-warpriest.js). Real GameSessions run
// with a fake clock the way the play page will run them. A pretend player that
// reads only what viewFor() gives it plays whole games, alone and as a team,
// and the server's judge replays the logs. Run: node scripts/test-warpriest.mjs

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkWarpriestRun } from "../main-site/api/_lib/verify-warpriest.js";
import { HttpError } from "../main-site/api/_lib/http.js";
import { clayAddress, readClay } from "../main-site/js/play/warpriest-scene-clay.js";
import { cleanIntent, stampIntent } from "../main-site/js/play/coop-core.js";
import warpriest, {
  advanceTo, autoAction, checkStampedLog, describeAction, HINT_CODES, NEWS_CODES, PLATE_BLOCK_CODES, RULES_VERSION, viewFor,
} from "../main-site/js/games/warpriest.js";
import {
  AWAY_MILLISECONDS, BRAND_MILLISECONDS, BREAK_MILLISECONDS, CALL_NOTHING_LIT, CLEAR_MILLISECONDS, cloneState, FAIL_COST, FAIL_PAUSE_MILLISECONDS, FULL_HEALTH, healthGate,
  LEFT, MIDDLE, OCULUS_MILLISECONDS, READ_MILLISECONDS, RIGHT, ROUND_HEALTH, RUN_MILLISECONDS, startRound,
} from "../main-site/js/games/warpriest-ops.js";

let passed = 0;

// Runs one named check; prints ok or FAIL and sets the exit code on failure.
function check(name, checkFunction) {
  try {
    checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// A table: a session with a fake clock, and a way to fix what the seed drew
// ---------------------------------------------------------------------------

// The same game with parts of its first round's drawn data replaced.
function patched(roundChanges) {
  return {
    ...warpriest,
    setup(seed, context, random) {
      const state = cloneState(warpriest.setup(seed, context, random));
      const fixed = JSON.parse(JSON.stringify(state.fixed));
      Object.assign(fixed.rounds[0], roundChanges);
      state.fixed = fixed;
      return state;
    },
  };
}

// A session at a fake clock. names: the people playing (one, "You", when left out).
function makeTable({ seedNumber = 1, names = null, game = warpriest } = {}) {
  let context = {};
  if (names !== null) {
    context = warpriest.coop.contextFor(names);
  }
  const box = { now: 1000 };
  const seed = seedFromNumber("WP", seedNumber);
  const session = new GameSession(game, seed, context, { clock: () => { return box.now; } });
  const table = {
    box,
    seed,
    context,
    session,
    game,
    get state() { return session.state; },
    get now() { return advanceTo(session.state, session.elapsed()); },
    // Moves the clock on in steps of 100 ms, acting what falls due, as the page does.
    wait(milliseconds) {
      const end = box.now + milliseconds;
      while (box.now < end && !session.over) {
        box.now = Math.min(end, box.now + 100);
        const auto = autoAction(session.state, session.elapsed());
        if (auto !== null) {
          assert.equal(session.act(auto), true, `auto action ${JSON.stringify(auto)} refused`);
        }
      }
    },
    // Waits until something is true of the state as it is now (at most 60 seconds).
    waitFor(isReady, what) {
      for (let step = 0; step < 600; step += 1) {
        if (isReady(table.now)) {
          return;
        }
        table.wait(100);
      }
      assert.fail(`waited too long for ${what}`);
    },
    act(guardian, action) {
      return session.act({ ...action, t: session.elapsed(), g: guardian });
    },
    // A move that must be taken, with a little time after it.
    must(guardian, action) {
      assert.equal(table.act(guardian, action), true, `${JSON.stringify(action)} by ${guardian} was refused`);
      table.wait(250);
    },
    // A move that must be refused and leave no trace.
    refuse(guardian, action) {
      const before = session.log.length;
      assert.equal(table.act(guardian, action), false, `${JSON.stringify(action)} by ${guardian} was taken`);
      assert.equal(session.log.length, before);
    },
    view(guardian) {
      return viewFor(session.state, guardian, session.elapsed());
    },
  };
  return table;
}

const TEAM = ["Ana", "Ben", "Cat"];
// Everybody on the side of their own number, order left, middle, right, then right, middle, left.
const PLAIN_ROUND = { homes: [0, 1, 2], orders: [[0, 1, 2], [2, 1, 0], [1, 0, 2]], guardCoin: 0 };

// A table of three people with the plain first round.
function plainTeam(changes) {
  return makeTable({ names: TEAM, game: patched({ ...PLAIN_ROUND, ...changes }) });
}

// Three people shoot every foe of the round.
function clearFoes(table) {
  while (table.now.phase === "clear") {
    for (const guardian of [0, 1, 2]) {
      const foes = table.now.foes;
      if (foes === null) {
        return;
      }
      const foe = foes.findIndex((hits, index) => { return hits > 0 && Math.floor(index / 3) === guardian; });
      if (foe >= 0) {
        assert.equal(table.act(guardian, { k: "foe", n: foe }), true);
      }
    }
    table.wait(250);
  }
}

// Starts the run and gets the reading open.
function startToRead(table) {
  table.must(0, { k: "go", n: RULES_VERSION });
  clearFoes(table);
  assert.equal(table.state.phase, "read");
}

// Changes parts of the state a table is in. It has to be a new state, because the rules
// remember the answers they gave for the last one.
function changeState(table, changes) {
  const step = table.session.path.at(-1);
  step.state = { ...cloneState(step.state), ...changes };
}

// Holds the plates in the plain order: the last on is guardian 2, on the right.
function readPlainOrder(table) {
  table.must(1, { k: "on" });
  table.must(1, { k: "off" });
  table.must(0, { k: "on" });
  table.must(1, { k: "on" });
  table.must(2, { k: "on" });
  assert.equal(table.state.phase, "damage");
}

// ---------------------------------------------------------------------------
// A pretend player that knows nothing but its views
// ---------------------------------------------------------------------------

// Where a guardian in a view is running to, or where they stand.
function headingOf(member) {
  if (member.to !== null) {
    return member.to;
  }
  return member.side;
}

// How round four ended ("won" or "wipe"), or null when the run never got that far.
function lastOutcome(state) {
  const last = state.results[3];
  if (last === null) {
    return null;
  }
  return last.o;
}

// Works out this player's next move from the view alone, or null to wait. `memory` is the
// player's own notes: which glows they saw at which stage.
function chooseMove(view, memory) {
  const me = view.guardians[view.you];
  if (view.phase === "intro") {
    if (view.you === 0) {
      return { k: "go", n: RULES_VERSION };
    }
    return null;
  }
  if (!me.isAlive || view.phase === "break" || view.phase === "done") {
    return null;
  }
  if (view.phase === "clear") {
    const own = view.foes.filter((foe) => { return foe.hits > 0; }).sort((first, second) => {
      return Math.abs(first.side - me.side) - Math.abs(second.side - me.side);
    });
    return { k: "foe", n: own[0].index };
  }
  if (view.phase === "read") {
    return chooseReadMove(view, me, memory);
  }
  if (view.phase === "damage") {
    return chooseDamageMove(view, me);
  }
  if (me.hiddenAt !== null || me.to !== null) {
    return null;
  }
  const others = view.guardians.filter((other) => { return !other.isYou && other.isHuman && other.isAlive; });
  for (const other of others) {
    if (other.hiddenAt !== null || other.to !== null) {
      return { k: "hide", n: headingOf(other) };
    }
  }
  const firstHuman = view.guardians.findIndex((other) => { return other.isHuman && other.isAlive; });
  if (firstHuman !== view.you) {
    return null;
  }
  const free = [0, 1, 2].filter((side) => { return !view.monoliths[side].isSpent; });
  if (free.length === 0) {
    return null;
  }
  free.sort((first, second) => { return Math.abs(first - me.side) - Math.abs(second - me.side); });
  return { k: "hide", n: free[0] };
}

// What the calls and the player's own eyes say is the next plate, or -1.
function deduceNext(view, me, memory) {
  const held = view.read.heldSides;
  const left = [0, 1, 2].filter((side) => { return !held.includes(side); });
  if (left.length === 1) {
    return left[0];
  }
  const stage = `${view.round}/${view.read.fails}/${held.length}`;
  if (view.read.sees !== null) {
    const lit = view.read.sees.find((glow) => { return glow.isLit; });
    memory[stage] = MIDDLE;
    if (lit !== undefined) {
      memory[stage] = lit.side;
    }
  }
  if (memory[stage] !== undefined) {
    return memory[stage];
  }
  const sinceNews = view.news.filter((entry) => { return entry.code === "plateHeld" || entry.code === "sequenceStarted"; }).at(-1);
  const call = view.calls.filter((entry) => { return sinceNews !== undefined && entry.at >= sinceNews.at; }).at(-1);
  if (call === undefined) {
    return -1;
  }
  if (call.words === CALL_NOTHING_LIT) {
    return MIDDLE;
  }
  return call.words;
}

function chooseReadMove(view, me, memory) {
  const read = view.read;
  if (read.plateBlock === "wait") {
    return null;
  }
  if (!read.isStarted) {
    if (me.side === MIDDLE) {
      return { k: "on" };
    }
    return null;
  }
  const next = deduceNext(view, me, memory);
  const callKey = `call ${view.round}/${read.fails}/${read.heldSides.length}`;
  if (read.sees !== null && read.heldSides.length < 2 && memory[callKey] === undefined) {
    memory[callKey] = true;
    return { k: "call", n: next };
  }
  if (me.isOnPlate && read.heldSides.length === 0) {
    return { k: "off" };
  }
  if (me.isOnPlate || read.plateBlock !== null) {
    return null;
  }
  if (next === me.side) {
    return { k: "on" };
  }
  // The solo player tells the team which plate is left when it isn't their own.
  if (next >= 0 && memory[callKey] === undefined && read.heldSides.length === 2) {
    memory[callKey] = true;
    return { k: "call", n: next };
  }
  return null;
}

function chooseDamageMove(view, me) {
  const damage = view.damage;
  if (me.to !== null) {
    return null;
  }
  if (damage.canTake) {
    return { k: "take" };
  }
  if (damage.holder === view.you) {
    return { k: "boss" };
  }
  const holder = view.guardians[damage.holder];
  // The person nearest the Blightguard goes; ties go to the lower number.
  let goal = damage.claimerAt;
  if (damage.guard !== null) {
    goal = damage.guard.side;
  }
  if (goal !== null) {
    const people = view.guardians.map((other, index) => { return { ...other, index }; }).filter((other) => {
      return other.isHuman && other.index !== damage.holder;
    });
    people.sort((first, second) => {
      return Math.abs(headingOf(first) - goal) - Math.abs(headingOf(second) - goal) || first.index - second.index;
    });
    if (people[0].index === view.you) {
      if (me.side !== goal) {
        return { k: "run", n: goal };
      }
      if (damage.guard !== null) {
        return { k: "guard" };
      }
      return { k: "grab" };
    }
  }
  if (damage.isInAura) {
    return { k: "boss" };
  }
  const holderSide = headingOf(holder);
  if (holderSide !== me.side) {
    return { k: "run", n: holderSide };
  }
  return null;
}

// Plays a whole game with view-only players. pace: how long each waits between moves.
function playWhole(table, pace = 300) {
  const guardians = table.state.humans.slice();
  const memories = guardians.map(() => { return {}; });
  const nextAt = guardians.map((guardian) => { return guardian * 90; });
  for (let step = 0; step < 9000 && !table.session.over; step += 1) {
    guardians.forEach((guardian, index) => {
      if (table.session.over || table.box.now < nextAt[index]) {
        return;
      }
      const view = table.view(guardian);
      const move = chooseMove(view, memories[index]);
      if (move !== null && table.act(guardian, move)) {
        nextAt[index] = table.box.now + pace;
      } else {
        nextAt[index] = table.box.now + 100;
      }
    });
    table.wait(50);
  }
  assert.equal(table.session.over, true, "the game never ended");
}

// ---------------------------------------------------------------------------
// Whole runs
// ---------------------------------------------------------------------------

check("the definition fits the registry", () => {
  assert.match(warpriest.id, /^[a-z0-9-]{2,40}$/);
  assert.match(warpriest.code, /^[A-Z]{1,4}$/);
  const state = setupState(warpriest, seedFromNumber("WP", 1), {});
  assert.equal(warpriest.turnCount(state), 4);
  assert.equal(warpriest.isTurnOpen(state), false);
  assert.equal(ROUND_HEALTH.reduce((total, health) => { return total + health; }, 0), FULL_HEALTH);
  assert.equal(healthGate(3), 0);
});

check("a perfect solo run: four rounds of 1000, 3 to 6 minutes, and the judge agrees", () => {
  const table = makeTable({ seedNumber: 5 });
  playWhole(table);
  assert.deepEqual(table.state.results.map((entry) => { return entry.b; }), [1000, 1000, 1000, 1000]);
  assert.equal(table.state.health, 0);
  assert.equal(table.view(0).result.isWon, true);
  const local = table.session.localResult();
  assert.ok(local.durationMs > 180000 && local.durationMs < 360000, `took ${local.durationMs} ms`);
  const judged = judge(warpriest, table.seed, {}, table.session.finish(), local.durationMs + 500);
  checkWarpriestRun(warpriest, judged.traceResult);
  assert.equal(judged.result.score, local.score);
  for (const turn of local.turns) {
    assert.ok(turn.base >= 0 && turn.base <= 1000);
  }
  console.log(`     solo: ${Math.round(local.durationMs / 1000)} s, score ${local.score}, rounds ${local.turns.map((turn) => { return Math.round(turn.ms / 1000); }).join(", ")} s`);
});

check("60 seeds: a view-only player wins every solo run, quick or leisurely", () => {
  const durations = [];
  for (let seedNumber = 100; seedNumber < 160; seedNumber += 1) {
    const table = makeTable({ seedNumber });
    playWhole(table, 250 + (seedNumber % 5) * 250);
    assert.equal(lastOutcome(table.state), "won", `seed ${seedNumber} ended ${JSON.stringify(table.state.results)}`);
    durations.push(table.session.localResult().durationMs);
  }
  assert.ok(Math.min(...durations) > 150000 && Math.max(...durations) < 360000, `${Math.min(...durations)} to ${Math.max(...durations)}`);
  console.log(`     from ${Math.round(Math.min(...durations) / 1000)} s to ${Math.round(Math.max(...durations) / 1000)} s`);
});

check("two and three people win as a team from their own views", () => {
  for (const names of [["Ana", "Ben"], TEAM]) {
    for (let seedNumber = 200; seedNumber < 230; seedNumber += 1) {
      const table = makeTable({ seedNumber, names });
      playWhole(table);
      assert.equal(lastOutcome(table.state), "won", `seed ${seedNumber} ended ${JSON.stringify(table.state.results)}`);
    }
  }
});

check("200 seeds with bots alone: they always win, always the same way", () => {
  for (let seedNumber = 1000; seedNumber < 1200; seedNumber += 1) {
    const finishes = [7000, 211].map((step) => {
      let state = cloneState(setupState(warpriest, seedFromNumber("WP", seedNumber), {}));
      state.humans = [];
      startRound(state, 1000);
      for (let time = 1000; state.phase !== "done" && time < 600000; time += step) {
        state = advanceTo(state, time);
      }
      return state;
    });
    assert.equal(finishes[0].phase, "done", `seed ${seedNumber} never ended`);
    assert.equal(lastOutcome(finishes[0]), "won", `seed ${seedNumber}: ${JSON.stringify(finishes[0].results)}`);
    // Bots follow from the seed and the time alone, however often the page looks.
    assert.deepEqual({ ...finishes[0], t: 0 }, { ...finishes[1], t: 0 });
  }
});

check("a replay of the log gives the same state and score, and moves never change a state", () => {
  const table = makeTable({ seedNumber: 9, names: TEAM });
  playWhole(table);
  const log = table.session.finish();
  const { traceResult, result } = evaluate(warpriest, table.seed, table.context, log, { isStrict: true });
  assert.deepEqual(traceResult.path.at(-1).state, table.state);
  assert.equal(result.score, table.session.localResult().score);
  const again = evaluate(warpriest, table.seed, JSON.parse(JSON.stringify(table.context)), JSON.parse(JSON.stringify(log)));
  assert.deepEqual(again.traceResult.frames.map((frame) => { return frame.state; }), traceResult.frames.map((frame) => { return frame.state; }));
  const start = setupState(warpriest, table.seed, {});
  const before = JSON.stringify(start);
  warpriest.apply(start, { k: "go", t: 5, g: 0, n: RULES_VERSION });
  assert.equal(JSON.stringify(start), before);
});

// ---------------------------------------------------------------------------
// The reading
// ---------------------------------------------------------------------------

check("each plate shows only the backs it can see, and nobody off a plate sees anything", () => {
  const table = plainTeam({ orders: [[LEFT, RIGHT, MIDDLE], [0, 1, 2], [0, 1, 2]] });
  startToRead(table);
  assert.deepEqual([0, 1, 2].map((guardian) => { return table.view(guardian).read.sees; }), [null, null, null]);
  table.refuse(0, { k: "on" });
  assert.equal(table.view(0).read.plateBlock, "middleFirst");
  table.must(1, { k: "on" });
  assert.deepEqual(table.view(1).read.sees, [{ side: LEFT, isLit: true }, { side: RIGHT, isLit: false }]);
  assert.equal(table.view(0).read.sees, null);
  table.refuse(0, { k: "on" });
  assert.equal(table.view(0).read.plateBlock, "readerOn");
  table.must(1, { k: "off" });
  assert.equal(table.view(1).read.sees, null);
  table.must(0, { k: "on" });
  assert.deepEqual(table.view(0).read.sees, [{ side: RIGHT, isLit: true }]);
  table.refuse(0, { k: "off" });
  table.must(2, { k: "on" });
  // The middle one is lit now: from the right you only see that the left one isn't.
  assert.deepEqual(table.view(2).read.sees, [{ side: LEFT, isLit: false }]);
  table.must(1, { k: "on" });
  assert.equal(table.state.phase, "damage");
  assert.equal(table.state.brand.holder, 1);
});

check("a wrong plate fails the reading, clears the plates and starts another order", () => {
  const table = plainTeam();
  startToRead(table);
  table.must(1, { k: "on" });
  table.must(1, { k: "off" });
  table.must(2, { k: "on" });
  assert.equal(table.state.read.fails, 1);
  assert.deepEqual(table.view(2).read.heldSides, []);
  assert.equal(table.view(2).read.plateBlock, "wait");
  table.refuse(1, { k: "on" });
  table.wait(FAIL_PAUSE_MILLISECONDS);
  table.must(1, { k: "on" });
  assert.deepEqual(table.view(1).read.sees, [{ side: LEFT, isLit: false }, { side: RIGHT, isLit: true }]);
  table.must(1, { k: "off" });
  table.must(2, { k: "on" });
  table.must(1, { k: "on" });
  table.must(0, { k: "on" });
  assert.equal(table.state.phase, "damage");
  assert.equal(table.state.faults.fails, 1);
});

check("the middle plate twice in a row, when it isn't middle, is a fail", () => {
  const table = plainTeam();
  startToRead(table);
  table.must(1, { k: "on" });
  table.must(1, { k: "off" });
  table.must(1, { k: "on" });
  assert.equal(table.state.read.fails, 1);
});

check("the third failed reading wipes the team", () => {
  const table = plainTeam();
  startToRead(table);
  for (const wrong of [2, 0, 2]) {
    table.wait(FAIL_PAUSE_MILLISECONDS);
    table.must(1, { k: "on" });
    table.must(1, { k: "off" });
    table.must(wrong, { k: "on" });
  }
  assert.equal(table.session.over, true);
  assert.deepEqual(table.state.results[0], { o: "wipe", b: 0, r: "badRead" });
  assert.equal(table.session.localResult().score, 0);
});

check("too slow at the enemies or at the plates wipes the team", () => {
  const idle = plainTeam();
  idle.must(0, { k: "go", n: RULES_VERSION });
  // Somebody shoots now and then, so everybody counts as there, but it's far too little.
  for (let shot = 0; shot < 3; shot += 1) {
    idle.wait(AWAY_MILLISECONDS - 1000);
    for (const guardian of [0, 1, 2]) {
      idle.must(guardian, { k: "foe", n: 2 + shot * 3 });
    }
  }
  idle.wait(CLEAR_MILLISECONDS);
  assert.equal(idle.state.results[0].r, "slowClear");
  const slow = plainTeam();
  startToRead(slow);
  // Everybody talks and nobody steps on.
  for (let call = 0; call < 3; call += 1) {
    slow.wait(AWAY_MILLISECONDS - 1000);
    if (!slow.session.over) {
      for (const guardian of [0, 1, 2]) {
        slow.act(guardian, { k: "call", n: CALL_NOTHING_LIT });
      }
    }
  }
  assert.equal(slow.state.results[0].r, "slowRead");
});

check("bots step on when they are called, wait for a person to think, and trust a wrong call", () => {
  const order = { homes: [1, 0, 2], orders: [[0, 2, 1], [0, 1, 2], [0, 1, 2]], guardCoin: 0 };
  const table = makeTable({ game: patched(order) });
  table.must(0, { k: "go", n: RULES_VERSION });
  table.waitFor((state) => { return state.phase === "read"; }, "the reading");
  table.must(0, { k: "on" });
  table.wait(3000);
  assert.equal(table.now.read.held.length, 0);
  table.must(0, { k: "call", n: LEFT });
  table.must(0, { k: "off" });
  table.waitFor((state) => { return state.read.held.length === 2; }, "the bots' plates");
  assert.deepEqual(table.view(0).calls.map((call) => { return call.words; }), [LEFT, RIGHT]);
  table.must(0, { k: "on" });
  assert.equal(table.state.brand.holder, 0);
  const wrong = makeTable({ game: patched(order) });
  wrong.must(0, { k: "go", n: RULES_VERSION });
  wrong.waitFor((state) => { return state.phase === "read"; }, "the reading");
  wrong.must(0, { k: "on" });
  wrong.must(0, { k: "off" });
  wrong.must(0, { k: "call", n: RIGHT });
  wrong.waitFor((state) => { return state.read.fails === 1; }, "the wrong plate");
});

// ---------------------------------------------------------------------------
// The Brand
// ---------------------------------------------------------------------------

check("only shots from the aura hurt him, and only so often", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.refuse(0, { k: "boss" });
  assert.equal(table.act(2, { k: "boss" }), true);
  assert.equal(table.state.health, FULL_HEALTH - 30);
  table.wait(300);
  table.refuse(2, { k: "boss" });
  table.must(0, { k: "run", n: RIGHT });
  table.refuse(0, { k: "boss" });
  table.refuse(0, { k: "run", n: MIDDLE });
  table.wait(3600);
  table.must(0, { k: "boss" });
});

check("the Blightguard comes where the Brand wasn't won; its Claimer moves the Brand and its time", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.wait(1000);
  assert.deepEqual(table.view(0).damage.guard, { side: LEFT, hits: 3 });
  table.refuse(1, { k: "guard" });
  table.must(0, { k: "guard" });
  table.must(0, { k: "guard" });
  table.must(0, { k: "guard" });
  assert.equal(table.view(1).damage.claimerAt, LEFT);
  table.refuse(1, { k: "grab" });
  table.refuse(0, { k: "take" });
  table.must(0, { k: "grab" });
  table.refuse(0, { k: "take" });
  table.must(0, { k: "run", n: RIGHT });
  table.wait(3600);
  const at = table.session.elapsed();
  table.must(0, { k: "take" });
  assert.equal(table.state.brand.holder, 0);
  assert.equal(table.state.brand.endsAt, at + BRAND_MILLISECONDS);
  table.wait(1000);
  // The second comes on the other side the Brand wasn't won on.
  assert.equal(table.view(1).damage.guard.side, MIDDLE);
});

check("a Brand Claimer somebody carries off and never uses falls down again, and a bot fetches it when nobody else does", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.wait(1000);
  for (let shot = 0; shot < 3; shot += 1) {
    table.must(0, { k: "guard" });
  }
  table.must(0, { k: "grab" });
  table.wait(6000);
  assert.equal(table.view(0).guardians[0].hasClaimer, true);
  table.wait(2500);
  assert.equal(table.view(0).guardians[0].hasClaimer, false);
  assert.equal(table.view(0).damage.claimerAt, LEFT);
  // The same person, or anybody else, can pick it up again.
  table.must(0, { k: "grab" });

  // One person stands still and the other has the Brand, so the bot goes in the end.
  const idle = plainTeam();
  startToRead(idle);
  readPlainOrder(idle);
  idle.must(2, { k: "bot", h: 1 });
  idle.wait(5000);
  assert.equal(idle.view(2).damage.guard.side, LEFT);
  idle.wait(9500);
  assert.equal(idle.view(2).guardians[1].hasClaimer, true);
  // It takes the Brand from the person who has it by itself.
  idle.waitFor((state) => { return state.brand.holder === 1; }, "the bot taking the Brand");
  assert.equal(idle.now.brand.claims, 1);
});

check("the holder can't pick up a Brand Claimer, nor give the Brand away: whoever has the Claimer takes it", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.must(2, { k: "run", n: LEFT });
  table.wait(3600);
  for (let shot = 0; shot < 3; shot += 1) {
    table.must(2, { k: "guard" });
  }
  table.refuse(2, { k: "grab" });
  table.must(0, { k: "grab" });
  assert.equal(table.view(2).hint, "holdStill");
  table.refuse(2, { k: "pass" });
  table.refuse(2, { k: "take" });
  table.must(0, { k: "take" });
  const news = table.view(1).news.at(-1);
  assert.deepEqual([news.code, news.guardian, news.from], ["brandTaken", 0, 2]);
});

// The first round alone, with this person last on a plate: they have the Brand, in the middle.
function aloneWithBrand() {
  const table = makeTable({ game: patched({ homes: [1, 0, 2], orders: [[0, 2, 1], [0, 1, 2], [0, 1, 2]], guardCoin: 0 }) });
  table.must(0, { k: "go", n: RULES_VERSION });
  table.waitFor((state) => { return state.phase === "read"; }, "the reading");
  table.must(0, { k: "on" });
  table.must(0, { k: "call", n: LEFT });
  table.must(0, { k: "off" });
  table.waitFor((state) => { return state.read.held.length === 2; }, "the bots' plates");
  table.must(0, { k: "on" });
  assert.equal(table.state.brand.holder, 0);
  return table;
}

check("a bot with the Claimer warns you, then takes the Brand from you by itself, late but never too late", () => {
  const table = aloneWithBrand();
  const endsAt = table.state.brand.endsAt;
  table.waitFor(() => { return table.view(0).hint === "holdStill"; }, "a bot with the Brand Claimer");
  assert.equal(table.view(0).damage.isClaimCalled, false);
  table.refuse(0, { k: "pass" });
  table.waitFor(() => { return table.view(0).damage.isClaimCalled; }, "the warning");
  const warning = table.view(0).news.at(-1);
  assert.deepEqual([warning.code, warning.from], ["claimSoon", 0]);
  assert.ok(endsAt - warning.at > 5000 && endsAt - warning.at <= 7000);
  table.waitFor((state) => { return state.brand.holder !== 0; }, "the bot taking the Brand");
  const taken = table.view(0).news.at(-1);
  assert.deepEqual([taken.code, taken.guardian, taken.from], ["brandTaken", warning.guardian, 0]);
  assert.ok(endsAt - taken.at >= 2500 && endsAt - taken.at <= 4000, `${endsAt - taken.at} ms were left`);
  assert.equal(table.view(0).damage.isClaimCalled, false);
  // Now they're free, so the next Claimer is theirs to go for, and the bots leave it alone at first.
  table.waitFor((state) => { return state.guard !== null; }, "the second Blightguard");
  assert.equal(table.view(0).hint, "goToGuard");
  table.wait(3500);
  assert.equal(table.now.guard.hits, 3);
  table.must(0, { k: "run", n: table.now.guard.side });
  table.waitFor((state) => { return state.guardians[0].to === null; }, "the run");
  for (let shot = 0; shot < 3 && table.now.guard !== null; shot += 1) {
    table.must(0, { k: "guard" });
  }
  table.must(0, { k: "grab" });
  assert.equal(table.view(0).hint, "bringClaimer");
  table.must(0, { k: "run", n: MIDDLE });
  table.waitFor((state) => { return state.guardians[0].to === null; }, "the run back");
  assert.equal(table.view(0).hint, "takeBrand");
  table.must(0, { k: "take" });
  assert.equal(table.state.brand.holder, 0);
  assert.equal(table.view(0).hint, "lastBrand");
});

check("alone, a player with a second's thought claims the Brand nearly every round, and no bot ever cuts it too fine", () => {
  let claims = 0;
  for (let seedNumber = 700; seedNumber < 730; seedNumber += 1) {
    const table = makeTable({ seedNumber });
    playWhole(table, 1000);
    const mine = table.session.log.filter((entry) => { return entry[2].k === "take"; }).length;
    assert.ok(mine >= 2, `seed ${seedNumber}: ${mine} claims`);
    assert.equal(table.state.results.some((entry) => { return entry.r === "brand"; }), false);
    claims += mine;
  }
  assert.ok(claims >= 100, `${claims} claims in 30 runs`);
  console.log(`     ${claims} claims in 30 runs`);
});

check("a bot that's already next to the Blightguard leaves it to a free person too, and still gets there in time without them", () => {
  let chances = 0;
  for (let seedNumber = 7000; seedNumber < 7060; seedNumber += 1) {
    const table = makeTable({ seedNumber });
    const memory = {};
    // Plays normally until a Blightguard comes up next to a bot while this person is free, then only stands there.
    let isFound = false;
    let nextAt = 0;
    for (let step = 0; step < 9000 && !table.session.over && !isFound; step += 1) {
      if (table.box.now >= nextAt) {
        const move = chooseMove(table.view(0), memory);
        if (move !== null && table.act(0, move)) {
          nextAt = table.box.now + 700;
        }
      }
      table.wait(50);
      const state = table.now;
      isFound = state.phase === "damage" && state.guard !== null && state.brand.holder !== 0
        && state.brand.endsAt - state.t > BRAND_MILLISECONDS - 1200 && state.guardians.some((member, guardian) => {
        return guardian > 0 && guardian !== state.brand.holder && member.to === null && member.side === state.guard.side;
      });
    }
    if (!isFound) {
      continue;
    }
    chances += 1;
    const { hits } = table.now.guard;
    const { claims } = table.now.brand;
    table.wait(4000);
    assert.notEqual(table.now.guard, null, `seed ${seedNumber}: a bot took the Blightguard from a free person`);
    assert.equal(table.now.guard.hits, hits, `seed ${seedNumber}: a bot shot the Blightguard early`);
    table.waitFor((state) => { return state.phase !== "damage" || state.brand.claims > claims; }, "a bot taking the Brand");
    assert.equal(table.now.faults.burnt, 0, `seed ${seedNumber}: the Brand ran out`);
  }
  assert.ok(chances >= 8, `${chances} chances in 60 runs`);
});

check("a Brand that runs out kills its holder and brings the Oculus; the team can still hide", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.wait(BRAND_MILLISECONDS);
  assert.equal(table.state.phase, "oculus");
  assert.equal(table.view(2).guardians[2].isAlive, false);
  assert.equal(table.view(2).hint, "down");
  table.refuse(2, { k: "hide", n: 0 });
  table.must(0, { k: "hide", n: 0 });
  table.must(1, { k: "hide", n: 0 });
  table.wait(OCULUS_MILLISECONDS[0]);
  assert.equal(table.state.round, 1);
  // 250 for the Brand and up to 300 for the damage that wasn't done. The bots that stood in for the two who stood still did a little.
  const missingShare = (table.state.health - healthGate(0)) / ROUND_HEALTH[0];
  assert.ok(missingShare > 0.9);
  assert.equal(table.state.results[0].b, 750 - Math.round(300 * missingShare));
  assert.equal(table.state.guardians.every((member) => { return member.isAlive; }), true);
});

check("alone, running off so that nobody can take the Brand from you ends the run", () => {
  const table = aloneWithBrand();
  // Always on the run, so whoever has the Claimer never catches up.
  while (!table.session.over) {
    const me = table.now.guardians[0];
    if (me.to === null) {
      table.act(0, { k: "run", n: (me.side + 1) % 3 });
    }
    table.wait(100);
  }
  assert.equal(table.state.results[0].r, "brand");
});

check("after two claims the third Brand ends without killing anyone, and there are no more Blightguards", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  for (const [runner, from, to] of [[0, LEFT, RIGHT], [1, MIDDLE, RIGHT]]) {
    table.waitFor((state) => { return state.guard !== null; }, "a Blightguard");
    assert.equal(table.state.guardians[runner].side, from);
    for (let shot = 0; shot < 3; shot += 1) {
      table.must(runner, { k: "guard" });
    }
    table.must(runner, { k: "grab" });
    table.must(runner, { k: "run", n: to });
    table.wait(3600);
    table.must(runner, { k: "take" });
  }
  table.wait(3000);
  assert.equal(table.now.guard, null);
  assert.equal(table.view(0).damage.claimsLeft, 0);
  table.wait(BRAND_MILLISECONDS);
  assert.equal(table.state.phase, "oculus");
  assert.equal(table.state.guardians.every((member) => { return member.isAlive; }), true);
});

// ---------------------------------------------------------------------------
// The Oculus
// ---------------------------------------------------------------------------

// A plain team at the start of the first Oculus, with the round's health gone and no mistakes.
function teamAtOculus() {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  table.must(0, { k: "run", n: RIGHT });
  table.must(1, { k: "run", n: RIGHT });
  table.wait(3600);
  changeState(table, { health: healthGate(0) + 30 });
  table.must(2, { k: "boss" });
  assert.equal(table.state.phase, "oculus");
  return table;
}

check("a monolith hides everybody once, then it's gone", () => {
  const table = teamAtOculus();
  table.refuse(0, { k: "hide", n: 3 });
  for (const guardian of [0, 1, 2]) {
    table.must(guardian, { k: "hide", n: RIGHT });
  }
  table.refuse(0, { k: "hide", n: RIGHT });
  table.wait(OCULUS_MILLISECONDS[0]);
  assert.deepEqual(table.state.spent, [false, false, true]);
  assert.equal(table.state.results[0].b, 1000);
  assert.equal(table.state.phase, "break");
  table.wait(BREAK_MILLISECONDS);
  assert.equal(table.state.phase, "clear");
});

check("splitting up uses two monoliths and costs points; someone left out costs more", () => {
  const split = teamAtOculus();
  split.must(0, { k: "hide", n: RIGHT });
  split.must(1, { k: "hide", n: MIDDLE });
  split.must(2, { k: "hide", n: MIDDLE });
  split.wait(OCULUS_MILLISECONDS[0]);
  assert.deepEqual(split.state.spent, [false, true, true]);
  assert.equal(split.state.results[0].b, 900);
  const caught = teamAtOculus();
  caught.must(0, { k: "hide", n: RIGHT });
  caught.must(1, { k: "hide", n: RIGHT });
  caught.wait(OCULUS_MILLISECONDS[0]);
  assert.equal(caught.state.results[0].b, 750);
});

check("nobody hidden is a wipe, and so is setting off too late", () => {
  const open = teamAtOculus();
  open.wait(OCULUS_MILLISECONDS[0] + 100);
  assert.equal(open.state.results[0].r, "oculus");
  assert.equal(open.session.over, true);
  const late = teamAtOculus();
  late.wait(OCULUS_MILLISECONDS[0] - 1000);
  late.must(0, { k: "hide", n: LEFT });
  late.wait(4000);
  assert.equal(late.state.results[0].r, "oculus");
});

check("changing your mind works, but you finish the run you're on first", () => {
  const table = teamAtOculus();
  const at = table.session.elapsed();
  table.must(0, { k: "hide", n: MIDDLE });
  table.must(0, { k: "hide", n: RIGHT });
  assert.equal(table.state.guardians[0].arriveAt, at + 2400 + 2400);
});

check("the last stand: with no monolith left the Oculus wipes, however close it was", () => {
  const table = teamAtOculus();
  changeState(table, { spent: [true, true, true], round: 3 });
  assert.equal(table.view(0).hint, "noCover");
  table.refuse(0, { k: "hide", n: 0 });
  table.wait(OCULUS_MILLISECONDS[0] + 200);
  assert.equal(table.state.results[3].r, "lastStand");
});

check("a wipe keeps the rounds already won, and a round got through is never worth less than 250", () => {
  const table = plainTeam();
  startToRead(table);
  for (const wrong of [2, 0]) {
    table.wait(FAIL_PAUSE_MILLISECONDS);
    table.must(1, { k: "on" });
    table.must(1, { k: "off" });
    table.must(wrong, { k: "on" });
  }
  table.wait(FAIL_PAUSE_MILLISECONDS);
  // The third order is middle, left, right.
  table.must(1, { k: "on" });
  table.must(1, { k: "off" });
  table.must(1, { k: "on" });
  table.must(0, { k: "on" });
  table.must(2, { k: "on" });
  table.wait(BRAND_MILLISECONDS);
  table.must(0, { k: "hide", n: 0 });
  table.wait(OCULUS_MILLISECONDS[0]);
  assert.equal(FAIL_COST, 150);
  assert.equal(table.state.results[0].b, 250);
  table.wait(BREAK_MILLISECONDS + 100 + CLEAR_MILLISECONDS);
  assert.equal(table.session.over, true);
  assert.equal(table.state.results[1].o, "wipe");
  assert.ok(table.session.localResult().score > 0);
});

// ---------------------------------------------------------------------------
// Moves, co-op and views
// ---------------------------------------------------------------------------

check("broken, early and foreign moves are refused", () => {
  const state = setupState(warpriest, seedFromNumber("WP", 3), {});
  const bad = [
    null, 4, [], {}, { k: "go" }, { k: "go", t: 1 }, { k: "go", t: 1, g: 0 }, { k: "go", t: 1, g: 1, n: RULES_VERSION }, { k: "go", t: -1, g: 0, n: RULES_VERSION }, { k: "go", t: 1.5, g: 0, n: RULES_VERSION },
    { k: "go", t: 1, g: 0, n: 0 }, { k: "toString", t: 1, g: 0 }, { k: "foe", t: 1, g: 0, n: 0 }, { k: "go", t: 7200001, g: 0, n: RULES_VERSION },
    { k: "go", t: 1, g: 0, n: 1 }, { k: "go", t: 1, g: 0, n: 3 },
    { k: "bot", t: 1, g: 0, h: 0 }, { k: "bot", t: 1, g: 0, h: 9 },
  ];
  for (const action of bad) {
    assert.equal(warpriest.validAction(state, action), false, JSON.stringify(action));
  }
  const started = warpriest.apply(state, { k: "go", t: 1000, g: 0, n: RULES_VERSION });
  for (const action of [
    { k: "foe", t: 999, g: 0, n: 0 }, { k: "foe", t: 1030, g: 0, n: 0 }, { k: "foe", t: 1100, g: 0, n: 9 }, { k: "foe", t: 1100, g: 0, n: "0" },
    { k: "foe", t: 1100, g: 1, n: 0 }, { k: "go", t: 1100, g: 0, n: RULES_VERSION }, { k: "call", t: 1100, g: 0, n: 0 }, { k: "hide", t: 1100, g: 0, n: 0 },
    { k: "boss", t: 1100, g: 0 }, { k: "on", t: 1100, g: 0 }, { k: "pass", t: 1100, g: 0 }, { k: "run", t: 1100, g: 0, n: 0 },
  ]) {
    assert.equal(warpriest.validAction(started, action), false, JSON.stringify(action));
  }
  assert.equal(warpriest.validAction(started, { k: "foe", t: 1100, g: 0, n: 0 }), true);
});

check("every move survives the party's intent cleaner, and names stay off shared links", () => {
  for (const kind of warpriest.coop.allowedKinds) {
    const move = { k: kind };
    if (["go", "foe", "call", "run", "hide"].includes(kind)) {
      move.n = 2;
    }
    assert.deepEqual(stampIntent(cleanIntent(move), 1, 50), { ...move, t: 50, g: 1 });
  }
  assert.equal(warpriest.coop.allowedKinds.includes("w") || warpriest.coop.allowedKinds.includes("bot"), false);
  assert.deepEqual(warpriest.coop.sharedContext({ h: 3, n: TEAM }), { h: 3 });
  assert.equal(viewFor(setupState(warpriest, seedFromNumber("WP", 3), { h: 2 }), 0, 0).guardians[1].name, "Guardian 2");
});

check("a guest who leaves in any phase is played by a bot, and the rest still finish", () => {
  for (let seedNumber = 300; seedNumber < 330; seedNumber += 1) {
    const table = makeTable({ seedNumber, names: TEAM });
    const leaveAt = 1000 + (seedNumber - 300) * 5000;
    const memories = [{}, {}, {}];
    let nextAt = [0, 0, 0];
    while (!table.session.over && table.box.now < 600000) {
      if (table.box.now >= leaveAt && table.state.humans.length === 3) {
        assert.equal(table.act(0, warpriest.coop.leaveAction(1)), true);
        table.wait(100);
        assert.equal(table.act(1, { k: "on" }), false);
      }
      for (const guardian of table.state.humans) {
        if (!table.session.over && table.box.now >= nextAt[guardian]) {
          const move = chooseMove(table.view(guardian), memories[guardian]);
          if (move !== null && table.act(guardian, move)) {
            nextAt[guardian] = table.box.now + 300;
          }
        }
      }
      table.wait(50);
    }
    assert.equal(lastOutcome(table.state), "won", `seed ${seedNumber}: ${JSON.stringify(table.state.results)}`);
  }
});

check("a bot stands in for somebody in a party who stands still, until they make a move", () => {
  for (let seedNumber = 330; seedNumber < 360; seedNumber += 1) {
    // Only the first of them plays. The others never touch a thing.
    const names = TEAM.slice(0, 2 + (seedNumber % 2));
    const table = makeTable({ seedNumber, names });
    const memory = {};
    let nextAt = 0;
    while (!table.session.over && table.box.now < 600000) {
      if (table.box.now >= nextAt) {
        const move = chooseMove(table.view(0), memory);
        if (move !== null && table.act(0, move)) {
          nextAt = table.box.now + 300;
        }
      }
      table.wait(50);
    }
    assert.equal(lastOutcome(table.state), "won", `seed ${seedNumber}: ${JSON.stringify(table.state.results)}`);
    assert.deepEqual(table.state.isAway, [false, true, names.length === 3]);
    evaluate(warpriest, table.seed, table.context, table.session.finish(), { isStrict: true });
  }
});

check("whoever comes back has their guardian again, the last one there keeps theirs, and nobody is away alone", () => {
  const table = plainTeam();
  startToRead(table);
  table.wait(AWAY_MILLISECONDS - 5000);
  table.must(1, { k: "on" });
  table.wait(6000);
  assert.deepEqual(table.view(0).guardians.map((member) => { return member.isAway; }), [true, false, true]);
  table.must(0, { k: "call", n: CALL_NOTHING_LIT });
  assert.deepEqual(table.view(0).guardians.map((member) => { return member.isAway; }), [false, false, true]);
  assert.equal(table.now.botAt[0], null);
  const empty = plainTeam();
  startToRead(empty);
  empty.wait(READ_MILLISECONDS[0] + 200);
  assert.equal(empty.state.results[0].o, "wipe");
  assert.equal(empty.state.isAway.filter(Boolean).length, 2);
  const alone = makeTable({ seedNumber: 5 });
  alone.must(0, { k: "go", n: RULES_VERSION });
  alone.wait(AWAY_MILLISECONDS + 5000);
  assert.deepEqual(alone.now.isAway, [false, false, false]);
});

// Every key used anywhere in a value.
function keysOf(value, found = new Set()) {
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (!Array.isArray(value)) {
        found.add(key);
      }
      keysOf(value[key], found);
    }
  }
  return found;
}

// The state with everything changed that this guardian can't know: the order of the plates
// behind what they see, where later Blightguards come, later rounds and the bots' seed.
function withOtherSecrets(state, guardian) {
  const other = cloneState(state);
  other.fixed = JSON.parse(JSON.stringify(state.fixed));
  other.fixed.botSeed += 1;
  other.fixed.rounds.forEach((round, index) => {
    if (index > state.round) {
      round.homes.reverse();
      round.orders.reverse();
    }
    round.guardCoin = 1 - round.guardCoin;
    if (index !== state.round || state.read === null) {
      return;
    }
    round.orders.forEach((order, attempt) => {
      if (attempt !== state.read.attempt) {
        order.reverse();
        return;
      }
      const held = state.read.held.length;
      const canSee = state.guardians[guardian].plate !== null;
      if (held < 2 && !canSee) {
        [order[held], order[held + 1]] = [order[held + 1], order[held]];
      } else if (held === 0) {
        [order[1], order[2]] = [order[2], order[1]];
      }
    });
  });
  if (state.guardSides !== null && state.guard === null && state.brand !== null) {
    other.guardSides.reverse();
  }
  if (state.brand !== null && state.brand.holder !== guardian) {
    other.brand.endsAt += 777;
  }
  other.botAt = [null, null, null];
  return other;
}

check("no view holds anything its guardian couldn't see, in any moment of ten whole games", () => {
  const allowed = new Set([
    "v", "you", "t", "round", "rounds", "phase", "timer", "endsAt", "kind", "boss", "health", "fullHealth", "gate", "monoliths",
    "isSpent", "guardians", "name", "colour", "isHuman", "isAway", "isYou", "isAlive", "side", "to", "arriveAt", "isOnPlate", "hiddenAt",
    "hasBrand", "hasClaimer", "foes", "index", "hits", "read", "heldSides", "isStarted", "fails", "failsLeft", "opensAt", "sees",
    "isLit", "plateBlock", "damage", "holder", "claims", "claimsLeft", "guard", "claimerAt", "isInAura", "canTake", "isClaimCalled",
    "calls", "from", "words", "at", "news", "code", "guardian", "hint", "result", "isWon", "outcome", "base", "reason",
  ]);
  const seenHints = new Set();
  let compared = 0;
  for (let seedNumber = 400; seedNumber < 410; seedNumber += 1) {
    const table = makeTable({ seedNumber, names: TEAM.slice(0, 1 + (seedNumber % 3)) });
    playWhole(table);
    for (const step of table.session.path) {
      for (const guardian of [0, 1, 2]) {
        const time = step.state.t;
        const view = viewFor(step.state, guardian, time);
        const text = JSON.stringify(view);
        assert.ok(text.length < 8000, `a view of ${text.length} characters`);
        for (const key of keysOf(view)) {
          assert.ok(allowed.has(key), `the view holds "${key}"`);
        }
        assert.deepEqual(JSON.parse(JSON.stringify(viewFor(withOtherSecrets(step.state, guardian), guardian, time))), JSON.parse(text));
        compared += 1;
        assert.ok(view.hint === null || HINT_CODES.includes(view.hint), view.hint);
        seenHints.add(view.hint);
        for (const entry of view.news) {
          assert.ok(NEWS_CODES.includes(entry.code), entry.code);
        }
        if (view.read !== null && view.read.plateBlock !== null) {
          assert.ok(PLATE_BLOCK_CODES.includes(view.read.plateBlock));
        }
        if (view.damage !== null && view.damage.holder !== guardian) {
          assert.equal(view.damage.endsAt, null);
          assert.equal(view.timer, null);
        }
      }
    }
  }
  assert.ok(compared > 5000 && seenHints.size > 15, `${compared} views, ${seenHints.size} hints`);
});

// ---------------------------------------------------------------------------
// Attempts to break it
// ---------------------------------------------------------------------------

check("monoliths used up early bring the last stand early, and he can be killed in it", () => {
  const table = plainTeam();
  startToRead(table);
  readPlainOrder(table);
  changeState(table, { spent: [true, true, true], round: 2, health: 60 });
  assert.equal(table.view(0).boss.gate, 0);
  table.must(2, { k: "boss" });
  assert.equal(table.state.phase, "damage");
  table.wait(700);
  table.must(2, { k: "boss" });
  assert.equal(table.session.over, true);
  assert.equal(table.view(0).result.isWon, true);
  assert.equal(table.state.results[2].b, 1000);
  // The round that was never needed is never paid out.
  assert.equal(warpriest.turnOutcome(table.state, 3).base, 0);
});

check("someone who stepped off without calling is told to call, and the call gets things going", () => {
  const table = makeTable({ game: patched({ homes: [1, 0, 2], orders: [[0, 2, 1], [0, 1, 2], [0, 1, 2]], guardCoin: 0 }) });
  table.must(0, { k: "go", n: RULES_VERSION });
  table.waitFor((state) => { return state.phase === "read"; }, "the reading");
  table.must(0, { k: "on" });
  table.must(0, { k: "off" });
  assert.equal(table.view(0).hint, "callIt");
  table.wait(6000);
  assert.equal(table.now.read.held.length, 0);
  table.must(0, { k: "call", n: LEFT });
  assert.equal(table.view(0).hint, "workItOut");
  table.waitFor((state) => { return state.read.held.length === 2; }, "the bots' plates");
});

check("a reader who leaves before telling anyone doesn't lock the team out", () => {
  const table = makeTable({ names: TEAM, game: patched({ ...PLAIN_ROUND, homes: [0, 1, 2] }) });
  startToRead(table);
  table.must(1, { k: "on" });
  table.must(1, { k: "off" });
  assert.equal(table.act(0, warpriest.coop.leaveAction(1)), true);
  table.waitFor((state) => { return state.calls.length > 0; }, "the bot reading the middle again");
  assert.equal(table.view(0).calls[0].words, LEFT);
  // Once it has been called there is no second look.
  const told = makeTable({ names: TEAM, game: patched({ ...PLAIN_ROUND, homes: [0, 1, 2] }) });
  startToRead(told);
  told.must(1, { k: "on" });
  told.must(1, { k: "call", n: LEFT });
  told.must(1, { k: "off" });
  assert.equal(told.act(0, warpriest.coop.leaveAction(1)), true);
  assert.equal(told.state.read.isStarted, true);
});

check("the Oculus always leaves time to run right across the room, with a moment to think", () => {
  for (let round = 0; round < 3; round += 1) {
    assert.ok(OCULUS_MILLISECONDS[round] - RUN_MILLISECONDS[2] >= 3000, `round ${round}`);
  }
});

check("somebody who needs two seconds to think each time still wins, holding the button to shoot", () => {
  for (let seedNumber = 500; seedNumber < 530; seedNumber += 1) {
    const table = makeTable({ seedNumber });
    const memory = {};
    let lastSituation = "";
    let nextAt = 0;
    while (!table.session.over) {
      const view = table.view(0);
      const situation = `${view.phase} ${view.round} ${view.hint}`;
      if (situation !== lastSituation) {
        lastSituation = situation;
        nextAt = Math.max(nextAt, table.box.now + 2000);
      }
      if (table.box.now >= nextAt) {
        const move = chooseMove(view, memory);
        if (move !== null && table.act(0, move)) {
          const holdGaps = { boss: 720, guard: 240, foe: 700 };
          let gap = 2000;
          if (holdGaps[move.k] !== undefined) {
            gap = holdGaps[move.k];
          }
          nextAt = table.box.now + gap;
        }
      }
      table.wait(50);
    }
    assert.equal(table.state.health, 0, `seed ${seedNumber}: ${JSON.stringify(table.state.results)}`);
  }
});

// A cheap repeatable source of "random" numbers from 0 to 1 for the button mashers.
function mashingSource(start) {
  let value = start;
  return () => {
    value = (value * 48271) % 2147483647;
    return value / 2147483647;
  };
}

check("mashing: any legal nonsense keeps the state sound, always ends, and never scores like solving it", () => {
  const kinds = ["foe", "foe", "foe", "on", "off", "call", "run", "boss", "boss", "guard", "grab", "take", "pass", "hide"];
  let best = 0;
  let wins = 0;
  for (let seedNumber = 600; seedNumber < 720; seedNumber += 1) {
    const random = mashingSource(seedNumber);
    let names = null;
    if (seedNumber % 3 !== 0) {
      names = TEAM.slice(0, 1 + (seedNumber % 3));
    }
    const table = makeTable({ seedNumber, names });
    table.act(0, { k: "go", n: RULES_VERSION });
    // Some of them put the phone down after a while. The timers have to end the run anyway.
    const stopAt = 5000 + random() * 200000;
    while (!table.session.over) {
      assert.ok(table.box.now < 700000, `seed ${seedNumber} never ended`);
      if (table.box.now < stopAt) {
        const move = { k: kinds[Math.floor(random() * kinds.length)] };
        if (["foe", "call", "run", "hide"].includes(move.k)) {
          move.n = Math.floor(random() * 9);
        }
        table.act(table.state.humans[Math.floor(random() * table.state.humans.length)], move);
      }
      const state = table.state;
      assert.ok(state.health >= 0 && state.health <= FULL_HEALTH && Number.isInteger(state.health));
      if (state.phase === "damage") {
        assert.ok(state.brand !== null && state.brand.endsAt > state.t && state.guardians[state.brand.holder].isAlive);
        assert.ok(state.guardians.filter((member) => { return member.hasClaimer; }).length <= 1);
      }
      for (const guardian of [0, 1, 2]) {
        assert.ok(HINT_CODES.includes(table.view(guardian).hint) || table.view(guardian).hint === null);
      }
      table.wait(80 + random() * 200);
    }
    for (const entry of table.state.results) {
      assert.ok(entry === null || (entry.b >= 0 && entry.b <= 1000));
    }
    evaluate(warpriest, table.seed, table.context, table.session.finish(), { isStrict: true });
    best = Math.max(best, table.session.localResult().score);
    if (table.state.health === 0) {
      wins += 1;
    }
  }
  assert.ok(best < 1500, `a masher scored ${best}`);
  console.log(`     120 mashers: ${wins} wins, best score ${best}`);
});

check("extreme values: nothing odd is ever taken or thrown on, and stamps never go back", () => {
  const start = warpriest.apply(setupState(warpriest, seedFromNumber("WP", 3), {}), { k: "go", t: 1000, g: 0, n: RULES_VERSION });
  const odd = [NaN, Infinity, -Infinity, -1, 1.5, 1e308, 2 ** 53, "1", "", true, null, undefined, [], [1], {}, () => { return 1; }];
  for (const value of odd) {
    for (const action of [
      { k: "foe", t: value, g: 0, n: 0 }, { k: "foe", t: 2000, g: value, n: 0 }, { k: "foe", t: 2000, g: 0, n: value },
      { k: value, t: 2000, g: 0 }, { k: "bot", t: 2000, g: 0, h: value }, { k: "w", t: value, g: 0 },
    ]) {
      assert.equal(warpriest.validAction(start, action), false, String(value));
    }
  }
  assert.equal(warpriest.validAction(start, { k: "constructor", t: 2000, g: 0 }), false);
  assert.equal(warpriest.validAction(start, JSON.parse('{"k":"on","t":2000,"__proto__":0}')), false);
  // The latest stamp there is just runs the timers out.
  const last = warpriest.apply(start, { k: "w", t: 7200000, g: 0 });
  assert.equal(last.phase, "done");
  for (const context of [null, undefined, 5, [], { h: 99 }, { h: -4 }, { h: "2" }, { h: 2, n: [5, null] }, { h: 1, n: ["x".repeat(9999)] }]) {
    const state = setupState(warpriest, seedFromNumber("WP", 3), context);
    assert.ok(state.humans.length >= 1 && state.humans.length <= 3);
    assert.ok(state.fixed.names.every((name) => { return name.length > 0 && name.length <= 20; }));
  }
});

// ---------------------------------------------------------------------------
// The server's checks
// ---------------------------------------------------------------------------

// A finished solo log, and what the server says to a changed copy of it.
function serverSays(log, context = {}) {
  const seed = seedFromNumber("WP", 5);
  const { traceResult } = evaluate(warpriest, seed, context, log, { isStrict: true });
  try {
    checkWarpriestRun(warpriest, traceResult);
  } catch (error) {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 409);
    return error.code;
  }
  return null;
}

check("the server refuses logs whose stamps don't add up", () => {
  const table = makeTable({ seedNumber: 5 });
  playWhole(table);
  const log = table.session.finish();
  const copyOf = () => { return JSON.parse(JSON.stringify(log)); };
  assert.equal(serverSays(copyOf()), null);
  const early = copyOf();
  early[4][0] = early[4][2].t - 1;
  assert.equal(serverSays(early), "stamp");
  const late = copyOf();
  for (const entry of late) {
    entry[0] += 1001;
  }
  assert.equal(serverSays(late), "stamp");
  const lateStart = copyOf();
  for (const entry of lateStart) {
    entry[0] += 300;
  }
  assert.equal(serverSays(lateStart), "stamp");
  const bunched = copyOf();
  bunched[2][0] = bunched[2][2].t + 200;
  bunched[1][0] = bunched[2][0] - 10;
  assert.equal(serverSays(bunched), "too_fast");
  // Shots with honest gaps in their stamps that came in together.
  const first = log.findIndex((entry, index) => { return entry[2].k === "boss" && log[index + 1][2].k === "boss"; });
  const rapid = copyOf();
  rapid[first][0] = rapid[first + 1][0] - 100;
  assert.equal(serverSays(rapid), "too_fast");
  checkWarpriestRun({ id: "oracles" }, null);
});

check("the server refuses a co-op log in a ranked run", () => {
  const table = makeTable({ seedNumber: 5, names: TEAM });
  playWhole(table);
  assert.equal(serverSays(table.session.finish(), table.context), "coop");
  assert.equal(checkStampedLog({ frames: [
    { kind: "start", state: { humans: [0] } }, { kind: "a", entry: [5, "a", { k: "bot", t: 5, g: 0, h: 1 }] },
  ] }).code, "coop");
});

check("every file of the game is there offline", () => {
  const worker = readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
  for (const folder of ["js/games", "js/play"]) {
    const files = readdirSync(new URL(`../main-site/${folder}/`, import.meta.url)).filter((name) => {
      return name.startsWith("warpriest");
    });
    assert.ok(files.length > 0);
    for (const name of files) {
      assert.ok(worker.includes(`"/${folder}/${name}"`), `sw.js leaves out /${folder}/${name}`);
    }
  }
  for (const quality of ["high", "medium", "low"]) {
    const address = clayAddress(quality);
    assert.ok(worker.includes(`"${address}"`), `sw.js leaves out ${address}`);
    readFileSync(new URL("../main-site" + address, import.meta.url));
  }
});

check("the baked shapes of the room can be read, and every shape the room asks for is there", () => {
  // Just enough of Three.js to hold what comes out.
  const THREE = {
    BufferAttribute: class { constructor(array, size) { this.array = array; this.count = array.length / size; } },
    BufferGeometry: class { constructor() { this.attributes = {}; this.userData = {}; } setAttribute(name, value) { this.attributes[name] = value; } },
  };
  const code = ["boss", "hall"].map((name) => { return readFileSync(new URL(`../main-site/js/play/warpriest-scene-${name}.js`, import.meta.url), "utf8"); }).join("");
  const names = Array.from(code.matchAll(/kit\.clay\("(\w+)"\)|addBrokenRock\(kit, \w+, "(\w+)"/g), (found) => { return found[1] ?? found[2]; });
  assert.ok(names.length >= 14);
  for (const quality of ["high", "medium", "low"]) {
    const file = readFileSync(new URL("../main-site" + clayAddress(quality), import.meta.url));
    const makeShape = readClay(THREE, file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
    for (const name of names) {
      let whole = name;
      if (["splinter", "rubble", "slab", "boulder"].includes(name)) {
        whole = name + "0";
      }
      const shape = makeShape(whole);
      assert.ok(shape.attributes.position.count > 30, whole);
      assert.ok(shape.attributes.normal.array.every((value) => { return Number.isFinite(value) && Math.abs(value) <= 1.0001; }), whole);
      assert.equal(shape.userData.tones.length, shape.attributes.position.count);
    }
    assert.throws(() => { makeShape("nothing"); });
  }
});

check("runs saved under rules version 1 play back as they were, and no new run can use those rules", () => {
  const runs = JSON.parse(readFileSync(new URL("./fixtures/warpriest-rules-1.json", import.meta.url), "utf8"));
  for (const run of runs) {
    const seed = seedFromNumber("WP", run.seedNumber);
    const { traceResult, result } = evaluate(warpriest, seed, run.context, run.log);
    assert.equal(result.score, run.score);
    const last = traceResult.path.at(-1).state;
    assert.equal(last.rules, 1);
    assert.equal(viewFor(last, 0, last.t).result.isWon, true);
    for (const frame of traceResult.frames) {
      if (frame.entry !== null) {
        assert.notEqual(describeAction(frame.entry[2]), "A move");
      }
    }
    assert.throws(() => { evaluate(warpriest, seed, run.context, run.log, { isStrict: true }); });
    // An old log that claims to be a new one doesn't get its old bots.
    const dressedUp = JSON.parse(JSON.stringify(run.log));
    dressedUp[0][2].n = RULES_VERSION;
    assert.throws(() => { evaluate(warpriest, seed, run.context, dressedUp, { isStrict: true }); });
  }
  assert.ok(runs[0].log.filter((entry) => { return entry[2].k === "pass"; }).length === 4);
  const table = makeTable({ seedNumber: 5 });
  table.refuse(0, { k: "go" });
  assert.equal(warpriest.rulesVersion, 2);
});

check("captions for every move", () => {
  assert.equal(describeAction({ k: "go", n: RULES_VERSION }), "Started the fight");
  assert.equal(describeAction({ k: "take" }), "Took the Brand with the Claimer");
  assert.equal(describeAction({ k: "foe", n: 5 }), "Shot a Knight");
  assert.equal(describeAction({ k: "hide", n: 0 }), "Hid behind the left monolith");
  assert.equal(describeAction({ k: "run", n: 1 }), "Ran to the middle");
  assert.equal(describeAction({ k: "call", n: 3 }), "Called that nothing's lit");
  assert.equal(describeAction({ k: "call", n: 40 }), "A move");
  assert.equal(describeAction(null), "A move");
});

console.log(`\n${passed} checks passed`);
