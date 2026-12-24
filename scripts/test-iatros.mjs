// Checks the rules of Iatros (main-site/js/games/iatros*.js) and the server's clock check
// (main-site/api/_lib/verify-iatros.js). Real GameSessions run with a fake clock, a pretend
// player reads only what viewFor() gives it, and the server's judge replays the logs.
// Run: node scripts/test-iatros.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate } from "../main-site/js/engine/rules.js";
import { randomSource, seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkIatrosRun } from "../main-site/api/_lib/verify-iatros.js";
import { cleanIntent, createCoopHost } from "../main-site/js/play/coop-core.js";
import { lastFour } from "../main-site/js/games/iatros-beat.js";
import {
  AWAY_MILLISECONDS, BREAK_MILLISECONDS, CHRONON_MILLISECONDS, CLIMB_LIMIT_MILLISECONDS, EXTENSION_MILLISECONDS, GATHER_MILLISECONDS, GRAB_MILLISECONDS,
  IMP_STRIKE_MILLISECONDS, KNOCKED_MILLISECONDS, MISS_DRAIN_MILLISECONDS, NEOMUTATION_MILLISECONDS, OPEN_MILLISECONDS, PARTY_WAIT_MILLISECONDS, PLATE_LIMIT_MILLISECONDS,
  SAND_MILLISECONDS, SHAKY_DRAIN_MILLISECONDS, SLAM_WARNING_MILLISECONDS, SOLO_ROUND_HITS,
} from "../main-site/js/games/iatros-ops.js";
import iatros, {
  advanceTo, autoAction, BEAT_MILLISECONDS, BEAT_SKEW_MILLISECONDS, beatTime, checkStampedLog, cleanLag, COUNT_MILLISECONDS, describeAction, gradeOf, HINT_CODES, isFour,
  JUMP_WINDOW_MILLISECONDS, lagFromTaps, MOST_LAG_MILLISECONDS, nearestBeat, nearestFour, SHOT_WINDOW_MILLISECONDS, THROWN_MILLISECONDS, viewFor,
} from "../main-site/js/games/iatros.js";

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

function lastOf(list) {
  return list[list.length - 1];
}

function copyOf(value) {
  return JSON.parse(JSON.stringify(value));
}

// ---------------------------------------------------------------------------
// A game on a fake clock
// ---------------------------------------------------------------------------

function party(...names) {
  return iatros.coop.contextFor(names);
}

// A game on a fake clock. `context` is {} alone, or a party's context.
function makeTable(seedNumber, context = {}) {
  const box = { now: 0 };
  const seed = seedFromNumber("IT", seedNumber);
  const session = new GameSession(iatros, seed, context, { clock: () => { return box.now; } });
  const table = {
    box,
    seed,
    context,
    session,
    // The state as it is now, with everything that came due since the last move.
    get now() { return advanceTo(session.state, box.now); },
    view(seat = 0) {
      return viewFor(session.state, seat, box.now);
    },
    // Moves the clock on in steps of at most 200 ms, acting what the game asks for by itself.
    wait(milliseconds) {
      table.waitUntil(box.now + milliseconds);
    },
    waitUntil(until) {
      while (box.now < until && !session.over) {
        box.now = Math.min(until, box.now + 200);
        const action = autoAction(session.state, box.now);
        if (action !== null) {
          assert.equal(session.act(action), true);
        }
      }
    },
    // Tries a move now; returns whether it was taken.
    act(action, seat = 0) {
      const stamped = { ...action, t: box.now, g: seat };
      if (table.now.fixed.isParty && (action.k === "cube" || action.k === "jump") && action.b === undefined) {
        stamped.b = box.now - table.now.beatAt;
      }
      return session.act(stamped);
    },
    // Waits for the seat to be free, then makes a move that must be legal.
    must(action, seat = 0) {
      table.waitUntil(table.view(seat).readyAt);
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
    },
    // Waits for the seat to be free, then makes a move that must be refused.
    mustNot(action, seat = 0) {
      table.waitUntil(table.view(seat).readyAt);
      assert.equal(table.act(action, seat), false, `${JSON.stringify(action)} was allowed`);
    },
    // Waits for the next "four" that is at least 400 ms away (or, with `isAny`, the next beat
    // nobody has used), and `error` ms past it.
    toBeat(isAny = false, error = 0) {
      const state = table.now;
      let beat = Math.max(0, nearestBeat(state.beatAt, box.now + 380));
      while (beatTime(state.beatAt, beat) < box.now + 400 || (!isAny && !isFour(beat)) || beat <= state.lastBeat) {
        beat += 1;
      }
      table.waitUntil(beatTime(state.beatAt, beat) + error);
      return beat;
    },
  };
  return table;
}

// A fresh table with its game started.
function started(seedNumber, context = {}, lag = 0) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go", o: lag }), true);
  return table;
}

// ---------------------------------------------------------------------------
// A pretend player who only sees views
// ---------------------------------------------------------------------------

// Numbers that look like a person's timing: a bell curve with this spread.
function wobble(seedNumber, spread) {
  const random = randomSource(seedNumber);
  return () => {
    let sum = 0;
    for (let index = 0; index < 12; index += 1) {
      sum += random() / 4294967296;
    }
    return Math.round((sum - 6) * spread);
  };
}

// What a player who does as the hint says does next, or null to wait: { move, isOnBeat }.
function moveFromView(view) {
  const plain = (move) => { return { move, isOnBeat: false }; };
  const simple = ["take", "ring", "crystal", "plate", "imps", "grab", "dodge", "fire", "back"];
  if (simple.includes(view.hint)) {
    return plain({ k: view.hint });
  }
  if (view.hint === "run") {
    return plain({ k: "walk", a: view.hintArea });
  }
  if (view.hint === "minotaur") {
    return plain({ k: "minotaur", n: view.minotaurs.find((minotaur) => { return minotaur.isHere; }).index });
  }
  if (view.hint === "cube") {
    return { move: { k: "cube" }, isOnBeat: true };
  }
  if (view.hint === "jump") {
    const next = view.platforms.find((platform) => { return !platform.isReached; });
    return { move: { k: "jump", l: next.lane }, isOnBeat: true };
  }
  return null;
}

// Plays one seat from views until the game is over. habits: pause (thinking before a plain move),
// lead (the least time before a beat they aim for), spread and mean (how they hit the beat),
// everyBeats (jump on every so many beats), lag (what the device adds), `ownLag` what it's set to.
function makePlayer(table, seat, habits = {}) {
  const { pause = 0, lead = 150, spread = 0, mean = 0, everyBeats = 1, lag = 0, everyFours = 1, seedNumber = 1 } = habits;
  const nextError = wobble(seedNumber, spread);
  let plan = null;
  let failedAt = 0;
  let landsAt = -1;
  let airborneFrom = Infinity;
  return {
    // When this player wants to press next. Looks at the view again at least every 100 ms.
    step() {
      const view = table.view(seat);
      const wish = moveFromView(view);
      if (view.lastEvent !== null && ["missing", "tooEarly", "tooLate", "stumble", "fell"].includes(view.lastEvent.kind)) {
        failedAt = view.lastEvent.at;
      }
      if (wish === null || table.box.now < view.readyAt) {
        if (view.hint === "waitLand") {
          // They get ready in the air, and take hold once they've landed.
          plan = null;
          landsAt = view.thrownUntil;
          airborneFrom = Math.min(airborneFrom, table.box.now);
          return view.thrownUntil;
        }
        plan = null;
        return Math.min(table.box.now + 100, Math.max(table.box.now + 10, view.readyAt));
      }
      const key = `${view.round}:${view.level}:${view.step}:${failedAt}:${JSON.stringify(wish.move)}`;
      if (plan === null || plan.key !== key) {
        plan = { key, at: table.box.now + pause };
        if (wish.isOnBeat) {
          let beat = Math.max(0, nearestBeat(view.beat.startAt, table.box.now - lag));
          const isWanted = () => {
            if (beatTime(view.beat.startAt, beat) + lag < table.box.now + lead) {
              return false;
            }
            if (wish.move.k === "cube") {
              return isFour(beat) && beat >= view.volley.goBeat && ((beat - 3) / 4) % everyFours === 0;
            }
            return beat % everyBeats === 0;
          };
          while (!isWanted()) {
            beat += 1;
          }
          plan.at = beatTime(view.beat.startAt, beat) + lag + mean + nextError();
        } else if (wish.move.k === "grab" && landsAt === table.box.now) {
          plan.at = Math.max(table.box.now, airborneFrom + pause);
        } else if (wish.move.k === "fire" || wish.move.k === "minotaur" || wish.move.k === "imps") {
          plan.at = table.box.now + pause / 6;
        }
        plan.at = Math.round(plan.at);
        airborneFrom = Infinity;
      }
      if (plan.at > table.box.now) {
        return plan.at;
      }
      const move = { ...wish.move };
      if (wish.isOnBeat && view.isParty) {
        move.b = table.box.now - lag - view.beat.startAt;
      }
      plan = null;
      table.act(move, seat);
      return table.box.now + 1;
    },
  };
}

// Plays a table with some players until it is over.
function playOut(table, players) {
  const nextAt = players.map(() => { return table.box.now; });
  for (let step = 0; step < 200000 && !table.session.over; step += 1) {
    const first = nextAt.indexOf(Math.min(...nextAt));
    table.waitUntil(nextAt[first]);
    if (!table.session.over) {
      nextAt[first] = players[first].step();
    }
  }
  assert.equal(table.session.over, true, "the game ends");
  return table;
}

// A whole run alone.
function playAlone(seedNumber, habits = {}, setLag = 0) {
  const table = started(seedNumber, {}, setLag);
  return playOut(table, [makePlayer(table, 0, { seedNumber: seedNumber + 1, ...habits })]);
}

function basesOf(table) {
  return table.session.state.results.map((result) => { return result.base; });
}

function outcomes(table) {
  return table.session.state.results.map((result) => { return result.outcome; });
}

const ALL_WON = ["won", "won", "won"];

if (process.argv.includes("--measure")) {
  const report = (name, tables) => {
    for (const table of tables) {
      const { score } = table.session.localResult();
      const rows = table.session.state.results.map((result) => { return `${result.base}(${result.beat}/${result.climb}/${result.sand}/${result.damage} h${result.hits} ${result.reason})`; });
      console.log(name, `${Math.round(table.box.now / 1000)}s`, score, rows.join(" "), table.session.state.health);
    }
  };
  const seeds = [1, 2, 3, 4];
  const many = (habits) => { return seeds.map((number) => { return playAlone(number, habits); }); };
  report("perfect", many({}));
  report("quick human", many({ pause: 250, spread: 35, mean: 10 }));
  report("casual", many({ pause: 700, spread: 60, mean: 20, everyBeats: 2 }));
  report("slow right", many({ pause: 1200, everyBeats: 4, everyFours: 2, spread: 10 }));
  report("clumsy", many({ pause: 1500, everyBeats: 2, spread: 130 }));
  for (const names of [["Ana"], ["Ana", "Ben"], ["Ana", "Ben", "Cal"], ["Ana", "Ben", "Cal", "Dee"]]) {
    const played = seeds.slice(0, 3).map((number) => {
      const table = started(number, party(...names));
      return playOut(table, names.map((name, seat) => { return makePlayer(table, seat, { pause: 500, spread: 45, seedNumber: number * 10 + seat }); }));
    });
    report(`party ${names.length}`, played);
  }
  const idle = started(1);
  idle.wait(600000);
  report("idle", [idle]);
  const besideBots = started(1, party("Ana"));
  besideBots.wait(900000);
  report("idle beside bots", [besideBots]);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// The beat
// ---------------------------------------------------------------------------

check("the count of four is counted right, and every press gets its name", () => {
  assert.equal(nearestBeat(1000, 1000), 0);
  assert.equal(nearestBeat(1000, 1000 + BEAT_MILLISECONDS * 5 - 300), 5);
  assert.deepEqual([3, 7, 11].map(isFour), [true, true, true]);
  assert.deepEqual([-1, 0, 4, 6].map(isFour), [false, false, false, false]);
  assert.equal(nearestFour(0, 0), 3, "never before the first four");
  assert.equal(nearestFour(0, beatTime(0, 5) - 1), 3);
  assert.equal(nearestFour(0, beatTime(0, 5) + 1), 7);
  assert.equal(lastFour(0, beatTime(0, 3) - 1), null);
  assert.equal(lastFour(0, beatTime(0, 3)), 3);
  assert.equal(lastFour(0, beatTime(0, 7) - 1), 3);
  assert.equal(lastFour(0, beatTime(0, 7)), 7);
  const grades = [0, 80, -80, 81, -170, 171, -171, 300, -300, 301, -301].map((error) => { return gradeOf(error, SHOT_WINDOW_MILLISECONDS); });
  assert.deepEqual(grades, ["perfect", "perfect", "perfect", "good", "good", "late", "early", "late", "early", "off", "off"]);
  assert.ok(JUMP_WINDOW_MILLISECONDS < BEAT_MILLISECONDS / 2, "a jump always belongs to one beat");
});

check("the lag test takes the middle tap, and gives up on wild ones", () => {
  assert.equal(lagFromTaps([100, 90, 110, 105, 95, 700, 102, 98]), 102);
  assert.equal(lagFromTaps([100, 90, 110]), null, "too few taps");
  assert.equal(lagFromTaps([-300, 300, -200, 250, 0, 150, -280, 90]), null, "no beat in them");
  assert.equal(lagFromTaps(new Array(8).fill(2000)), MOST_LAG_MILLISECONDS);
  assert.equal(cleanLag(NaN), 0);
  assert.equal(cleanLag("90"), 0);
  assert.equal(cleanLag(12.6), 13);
});

// ---------------------------------------------------------------------------
// The draw and whole runs
// ---------------------------------------------------------------------------

check("every seed gives three rounds with one plate each, six Minotaurs and climbable platforms", () => {
  const seen = new Set();
  for (let number = 0; number < 300; number += 1) {
    const { rounds } = makeTable(number).session.state.fixed;
    assert.deepEqual(rounds.map((round) => { return round.lit; }).sort(), [0, 1, 2]);
    for (const round of rounds) {
      assert.equal(round.minotaurs.length, 6);
      assert.equal(new Set(round.minotaurs).size, 3, "some in every area, so that every round is as much running");
      for (const lanes of round.lanes) {
        assert.equal(lanes.length, 3);
        assert.ok(new Set(lanes).size > 1);
      }
    }
    seen.add(JSON.stringify(rounds));
    assert.deepEqual(makeTable(number).session.state.fixed.rounds, rounds);
  }
  assert.equal(seen.size, 300);
});

const perfectScores = [];

check("a perfect run from views alone scores near 1000 a round on every seed, in under three minutes", () => {
  for (let number = 0; number < 12; number += 1) {
    const table = playAlone(number);
    assert.deepEqual(outcomes(table), ALL_WON);
    for (const base of basesOf(table)) {
      assert.ok(base >= 990, `seed ${number}: ${base}`);
    }
    assert.equal(table.view().isBossDown, true);
    assert.ok(table.box.now < 180000);
    perfectScores.push(table.session.localResult().score);
  }
  assert.ok(Math.max(...perfectScores) < Math.min(...perfectScores) * 1.03, "no seed is worth much more than another");
});

check("an ordinary player finishes in three to five minutes, a slow one still finishes for clearly less", () => {
  for (let number = 0; number < 6; number += 1) {
    const casual = playAlone(number, { pause: 700, spread: 60, mean: 20, everyBeats: 2 });
    assert.deepEqual(outcomes(casual), ALL_WON);
    assert.ok(casual.box.now > 180000 && casual.box.now < 300000, `${casual.box.now}`);
    const slow = playAlone(number, { pause: 1200, spread: 10, everyBeats: 4, everyFours: 2 });
    assert.deepEqual(outcomes(slow), ALL_WON);
    assert.ok(Math.max(...basesOf(slow)) < 850);
    assert.ok(slow.session.localResult().score < perfectScores[number] * 0.7);
    assert.ok(casual.session.localResult().score > slow.session.localResult().score);
  }
});

check("the hints send nobody round for Chronons for ever, however slowly they play", () => {
  for (let number = 0; number < 24; number += 1) {
    const everyFours = 1 + (number % 3);
    const table = playAlone(number, { pause: 900 + number * 35, spread: 40, everyBeats: 1 + (number % 4), everyFours });
    for (const result of table.session.state.results) {
      assert.equal(result.outcome, "won", `seed ${number}: ${JSON.stringify(result)}`);
    }
  }
  // One trip a climb is advised while the sand is low, and after that only Neomutation calls.
  const table = climbUntil(started(1), "buff");
  const player = makePlayer(table, 0);
  table.waitUntil(table.view().sand.endsAt - 14000);
  assert.ok(["run", "minotaur", "take"].includes(table.view().hint));
  while (table.now.toppedLevel !== 0) {
    table.waitUntil(player.step());
  }
  table.waitUntil(table.view().sand.endsAt - 5000);
  assert.equal(table.view().hint, "cube");
  table.waitUntil(table.view().sand.endsAt);
  assert.notEqual(table.view().hint, "cube");
});

check("somebody who is all over the place still gets to the end, and keeps what they earned", () => {
  for (let number = 0; number < 6; number += 1) {
    const table = playAlone(number, { pause: 1500, spread: 200, everyBeats: 2 });
    for (const result of table.session.state.results) {
      assert.equal(result.base, result.beat + result.climb + result.sand + result.damage);
      assert.ok(result.base > 0 && result.base < 950);
    }
  }
});

check("standing idle for ten minutes ends the game with nothing, and is cheap to work out", () => {
  const table = started(3);
  const before = performance.now();
  const late = advanceTo(table.session.state, 600000);
  assert.ok(performance.now() - before < 50);
  assert.equal(late.phase, "done");
  assert.deepEqual(late.results.map((result) => { return [result.outcome, result.reason, result.base]; }), new Array(3).fill(["lost", "gather", 0]));
  table.wait(600000);
  assert.equal(table.session.over, true);
  assert.equal(table.session.localResult().score, 0);
  // Before "go" nothing ever happens by itself.
  const waiting = makeTable(3);
  waiting.wait(600000);
  assert.equal(waiting.view().phase, "intro");
  assert.equal(waiting.act({ k: "go", o: 0 }), true);
  // Somebody who starts the count and then stops loses the round as well.
  for (const [stopAt, reason] of [["climb", "late"], ["buff", "sand"], ["formed", "sand"]]) {
    const stopped = started(3);
    climbUntil(stopped, stopAt);
    stopped.wait(600000);
    assert.equal(stopped.session.over, true);
    assert.equal(stopped.session.state.results[0].reason, reason);
  }
});

check("a replay gives exactly the same result", () => {
  for (const [context, names] of [[{}, ["Ana"]], [party("Ana", "Ben"), ["Ana", "Ben"]]]) {
    const table = started(8, context);
    playOut(table, names.map((name, seat) => { return makePlayer(table, seat, { pause: 400, spread: 70, seedNumber: seat + 5 }); }));
    const replayed = evaluate(iatros, table.seed, context, copyOf(table.session.log), { isStrict: true });
    assert.deepEqual(lastOf(replayed.traceResult.path).state, table.session.state);
    assert.deepEqual(replayed.result, table.session.localResult());
  }
});

// ---------------------------------------------------------------------------
// Rule by rule. These helpers look into the state, because they only set things up
// ---------------------------------------------------------------------------

function roundOf(table) {
  return table.now.fixed.rounds[table.now.round];
}

// Follows the hints alone until the round has got as far as `goal`: "full", "climb" (the count
// has begun), "buff", "formed", "top" (third platform), "clear" (no swarm) or "damage".
function climbUntil(table, goal, level = 0) {
  const isThere = {
    full: (state) => { return state.poured === 6; },
    climb: (state) => { return state.phase === "climb"; },
    buff: (state) => { return state.hasBuff && state.level === level; },
    formed: (state) => { return state.isFormed && state.level === level; },
    top: (state) => { return state.step === 3 && state.level === level && state.isFormed; },
    clear: (state) => { return state.step === 3 && state.level === level && state.imps !== null && state.imps.hits === 0; },
    damage: (state) => { return state.phase === "damage"; },
  }[goal];
  const player = makePlayer(table, 0);
  for (let step = 0; step < 5000 && !isThere(table.now); step += 1) {
    table.waitUntil(player.step());
  }
  assert.ok(isThere(table.now), goal);
  table.waitUntil(table.view().readyAt);
  return table;
}

check("gathering: you only shoot and take what is in your area, and alone you carry three", () => {
  const table = started(1);
  const first = roundOf(table).minotaurs;
  const away = first.findIndex((area) => { return area !== 0; });
  table.mustNot({ k: "minotaur", n: away });
  table.mustNot({ k: "take" });
  table.mustNot({ k: "ring" });
  table.mustNot({ k: "crystal" });
  table.mustNot({ k: "walk", a: 0 });
  first.forEach((area, index) => {
    if (table.view().area !== area) {
      table.must({ k: "walk", a: area });
    }
    table.must({ k: "minotaur", n: index });
    table.must({ k: "minotaur", n: index });
    table.mustNot({ k: "minotaur", n: index });
  });
  assert.deepEqual(table.view().drops, [0, 1, 2].map((area) => { return first.filter((other) => { return other === area; }).length; }));
  for (let area = 0; area < 3; area += 1) {
    if (table.view().area !== area) {
      table.must({ k: "walk", a: area });
    }
    if (table.view().can.take) {
      table.must({ k: "take" });
      assert.ok(table.view().carried <= table.view().mostCarried);
    }
  }
  assert.equal(table.view().carried, 3);
  table.must({ k: "ring" });
  assert.equal(table.view().sand.poured, 3);
  assert.ok(["run", "take"].includes(table.view().hint));
});

check("the plate starts nothing before the crystal, and only from its own area", () => {
  const table = started(2);
  table.mustNot({ k: "plate" });
  climbUntil(table, "climb");
  assert.equal(table.view().isPlateLit, true);
  const { lit } = table.view();
  if (table.view().area === lit) {
    table.must({ k: "walk", a: (lit + 1) % 3 });
  }
  table.mustNot({ k: "plate" });
  table.mustNot({ k: "cube" });
  table.must({ k: "walk", a: lit });
  table.must({ k: "plate" });
  table.mustNot({ k: "plate" });
  assert.equal(table.view().hasBuff, true);
  assert.equal(table.view().hint, "cube");
});

check("a cube shot on the four builds platforms; early and late cost sand; off the beat it breaks nothing", () => {
  for (const [error, grade, drain] of [[0, "perfect", 0], [-160, "good", 0], [-290, "early", SHAKY_DRAIN_MILLISECONDS], [290, "late", SHAKY_DRAIN_MILLISECONDS]]) {
    const table = climbUntil(started(4), "buff");
    const { endsAt } = table.view().sand;
    table.toBeat(false, error);
    assert.equal(table.act({ k: "cube" }), true);
    const view = table.view();
    assert.equal(view.lastEvent.kind, "formed");
    assert.equal(view.lastEvent.grade, grade);
    assert.equal(view.platforms.length, 3);
    assert.equal(view.sand.endsAt, endsAt - drain);
    assert.equal(view.lastEvent.lost, drain, "the screen can say what it cost");
    assert.deepEqual(view.pillars.map((pillar) => { return pillar.broken; }), [1, 1, 1]);
    assert.equal(table.act({ k: "cube" }), false, "the next cube has to wait for the climb");
  }
  for (const [error, kind] of [[-320, "tooEarly"], [320, "tooLate"]]) {
    const table = climbUntil(started(4), "buff");
    const { endsAt } = table.view().sand;
    const beat = table.toBeat(false, error);
    assert.equal(table.act({ k: "cube" }), true);
    assert.equal(table.view().lastEvent.kind, kind);
    assert.equal(table.view().platforms, null);
    assert.equal(table.view().sand.endsAt, endsAt - MISS_DRAIN_MILLISECONDS);
    assert.equal(table.view().lastEvent.lost, MISS_DRAIN_MILLISECONDS);
    // That four is gone: hammering on doesn't save it, and doesn't cost more either.
    table.wait(400);
    assert.equal(table.act({ k: "cube" }), false);
    assert.equal(table.view().sand.endsAt, endsAt - MISS_DRAIN_MILLISECONDS);
    table.waitUntil(beatTime(table.now.beatAt, beat + 4));
    assert.equal(table.act({ k: "cube" }), true);
    assert.equal(table.view().lastEvent.kind, "formed");
  }
});

check("you jump on any beat, once a beat; off the beat you stumble, to the wrong side you fall", () => {
  const table = climbUntil(started(5), "formed");
  const lanes = roundOf(table).lanes[0];
  const wrong = (lane) => { return (lane + 1) % 3; };
  table.toBeat(true);
  assert.equal(table.act({ k: "jump", l: lanes[0] }), true);
  assert.equal(table.view().step, 1);
  assert.equal(table.view().lastEvent.grade, "perfect");
  assert.equal(table.act({ k: "jump", l: lanes[1] }), false);
  table.toBeat(true, 330);
  assert.equal(table.act({ k: "jump", l: lanes[1] }), true);
  assert.equal(table.view().lastEvent.kind, "stumble");
  assert.equal(table.view().step, 1);
  table.waitUntil(table.view().readyAt);
  table.toBeat(true, 200);
  assert.equal(table.act({ k: "jump", l: lanes[1] }), true);
  assert.equal(table.view().step, 2);
  assert.equal(table.view().lastEvent.grade, "late");
  table.toBeat(true);
  assert.equal(table.act({ k: "jump", l: wrong(lanes[2]) }), true);
  assert.equal(table.view().step, 1);
  assert.equal(table.view().lastEvent.kind, "fell");
  table.waitUntil(table.view().readyAt);
  table.toBeat(true);
  assert.equal(table.act({ k: "jump", l: lanes[1] }), true);
  assert.equal(table.now.marks[0].jumps[1], "late", "jumping it again doesn't wash off the first try");
  assert.deepEqual(table.view().platforms.map((platform) => { return platform.isReached; }), [true, true, false]);
  assert.equal(table.act({ k: "jump", l: 3 }), false);
  // Off to the ground: the platforms stay, and the climb begins again below them.
  table.must({ k: "walk", a: (table.view().area + 1) % 3 });
  assert.equal(table.view().step, 0);
  assert.equal(table.view().platforms.length, 3);
  assert.equal(table.view().can.jump, false);
  assert.equal(table.view().hint, "run");
});

check("the four throws you off your feet: no hold in the air, unless you jumped on it", () => {
  const table = climbUntil(started(6), "clear");
  const four = nearestFour(table.now.beatAt, table.box.now + COUNT_MILLISECONDS / 2);
  table.waitUntil(beatTime(table.now.beatAt, four) + 50);
  assert.equal(table.view().thrownUntil, beatTime(table.now.beatAt, four) + THROWN_MILLISECONDS);
  assert.equal(table.view().can.grab, false);
  assert.equal(table.view().hint, "waitLand");
  assert.equal(table.act({ k: "grab" }), false);
  table.waitUntil(table.view().thrownUntil);
  assert.equal(table.view().can.grab, true);
  assert.equal(table.view().hint, "grab");
  assert.equal(table.view().thrownUntil, null);
  assert.equal(table.act({ k: "grab" }), true);
  assert.equal(table.view().hint, "holding");
  const jumper = climbUntil(started(6), "formed");
  const lanes = roundOf(jumper).lanes[0];
  for (const lane of [lanes[0], lanes[1]]) {
    jumper.toBeat(true);
    assert.equal(jumper.act({ k: "jump", l: lane }), true);
  }
  jumper.toBeat(false);
  assert.equal(jumper.act({ k: "jump", l: lanes[2] }), true);
  assert.equal(jumper.view().thrownUntil, null);
});

check("the swarm resets your hold, three hits clear it, and any other move lets go", () => {
  const table = climbUntil(started(7), "top");
  const { strikeAt } = table.view().imps;
  assert.equal(table.view().hint, "imps");
  table.waitUntil(Math.max(table.box.now, table.view().thrownUntil));
  assert.equal(table.act({ k: "grab" }), true);
  assert.ok(table.view().grabUntil > strikeAt, "it strikes before the hold is done");
  table.waitUntil(strikeAt);
  assert.equal(table.view().grabUntil, null);
  assert.equal(table.view().lastEvent.kind, "stung");
  assert.equal(table.view().imps.strikeAt, strikeAt + IMP_STRIKE_MILLISECONDS);
  for (let hit = 0; hit < 3; hit += 1) {
    table.must({ k: "imps" });
  }
  table.mustNot({ k: "imps" });
  assert.equal(table.view().imps, null);
  const grabNow = () => {
    table.wait(20);
    while (table.view().thrownUntil !== null) {
      table.wait(20);
    }
    table.waitUntil(table.view().readyAt);
    assert.equal(table.act({ k: "grab" }), true);
  };
  grabNow();
  assert.equal(table.act({ k: "drop" }), true);
  assert.equal(table.view().grabUntil, null);
  assert.equal(table.act({ k: "drop" }), false);
  grabNow();
  table.wait(GRAB_MILLISECONDS - 1);
  assert.equal(table.view().level, 0);
  table.wait(1);
  assert.equal(table.view().level, 1);
  assert.equal(table.view().hint, "cube");
});

check("the climber stays up on the old platforms until the next cubes break, and comes down for Chronons", () => {
  const table = climbUntil(started(7), "buff");
  assert.equal(table.view().platforms, null);
  const player = makePlayer(table, 0);
  while (table.now.level === 0) {
    table.waitUntil(player.step());
  }
  const lanesOf = (view) => { return view.platforms.map((platform) => { return platform.lane; }); };
  const old = table.view();
  assert.deepEqual([old.areOldPlatforms, old.step, old.seats[0].isClimbing, old.can.jump, old.can.grab], [true, 3, true, false, false]);
  assert.deepEqual(lanesOf(old), roundOf(table).lanes[0]);
  assert.ok(old.platforms.every((platform) => { return platform.isReached; }));
  // They hang there however long it takes, and a miss doesn't bring them down.
  table.toBeat(false, 320);
  assert.equal(table.act({ k: "cube" }), true);
  assert.equal(table.view().lastEvent.kind, "tooLate");
  assert.equal(table.view().step, 3);
  table.toBeat();
  assert.equal(table.act({ k: "cube" }), true);
  const fresh = table.view();
  assert.deepEqual([fresh.areOldPlatforms, fresh.step, fresh.can.jump], [false, 0, true]);
  assert.deepEqual(lanesOf(fresh), roundOf(table).lanes[1]);

  // Chronons lie on the ground: whoever picks them up from the top has come down.
  const thirsty = climbUntil(started(7), "top");
  while (thirsty.now.drops[thirsty.now.areas[0]] === 0 && thirsty.now.round === 0) {
    const here = thirsty.view().minotaurs.find((minotaur) => { return minotaur.isHere; });
    if (here !== undefined) {
      thirsty.act({ k: "minotaur", n: here.index });
    }
    thirsty.wait(100);
  }
  assert.equal(thirsty.view().step, 3);
  assert.equal(thirsty.view().can.take, true);
  thirsty.must({ k: "take" });
  assert.equal(thirsty.view().step, 0);
  assert.equal(thirsty.view().can.grab, false);
});

check("an empty hourglass gives you twelve seconds, and a Chronon calls it off", () => {
  const table = climbUntil(started(9), "buff");
  const { endsAt } = table.view().sand;
  table.waitUntil(endsAt);
  assert.equal(table.view().wipeAt, endsAt + NEOMUTATION_MILLISECONDS);
  const player = makePlayer(table, 0);
  while (table.view().wipeAt !== null && table.view().round === 0) {
    table.waitUntil(player.step());
  }
  assert.equal(table.view().round, 0);
  assert.ok(table.view().sand.endsAt - table.box.now <= CHRONON_MILLISECONDS * 3 && table.view().sand.endsAt > table.box.now);
  table.waitUntil(table.view().sand.endsAt + NEOMUTATION_MILLISECONDS);
  assert.equal(table.now.round, 1);
  assert.equal(table.now.results[0].reason, "sand");
  assert.equal(table.now.openAt, table.now.t + BREAK_MILLISECONDS);
  const fresh = climbUntil(started(9), "climb").view();
  assert.equal(fresh.sand.endsAt - fresh.lastEvent.at, SAND_MILLISECONDS, "six Chronons fill it");
});

check("pouring sand for ever doesn't help: the plate and the climb have their own limits", () => {
  for (const [goal, limit] of [["climb", PLATE_LIMIT_MILLISECONDS], ["buff", CLIMB_LIMIT_MILLISECONDS]]) {
    const table = climbUntil(started(10), goal);
    const from = table.now.limitAt - limit;
    while (table.now.round === 0) {
      const view = table.view();
      const here = view.minotaurs.find((minotaur) => { return minotaur.isHere; });
      const there = view.minotaurs.find((minotaur) => { return minotaur.area !== null; });
      if (view.can.ring) {
        table.act({ k: "ring" });
      } else if (view.can.take) {
        table.act({ k: "take" });
      } else if (here !== undefined) {
        table.act({ k: "minotaur", n: here.index });
      } else if (there !== undefined) {
        table.act({ k: "walk", a: there.area });
      }
      table.wait(100);
    }
    assert.equal(table.now.results[0].reason, "late");
    assert.ok(table.now.openAt - BREAK_MILLISECONDS - from <= limit);
  }
});

check("Iatros is open for 18 seconds, walks on after 9, and Chronons add 5 seconds up to three times", () => {
  const table = climbUntil(started(11), "damage");
  const { lit } = roundOf(table);
  const { boss } = table.view();
  const openedAt = boss.endsAt - OPEN_MILLISECONDS;
  assert.equal(boss.area, lit);
  assert.equal(boss.isHere, true);
  table.must({ k: "fire" });
  table.waitUntil(boss.moveAt);
  const next = [1, 0, 1][lit];
  assert.equal(table.view().boss.area, next);
  table.mustNot({ k: "fire" });
  assert.equal(table.view().hint, "run");
  table.must({ k: "walk", a: next });
  table.must({ k: "fire" });
  assert.equal(table.view().health.thisRound, 2);
  table.waitUntil(openedAt + OPEN_MILLISECONDS - 1);
  assert.equal(table.now.phase, "damage");
  table.wait(1);
  assert.equal(table.now.results[0].outcome, "won");
  assert.equal(table.now.results[0].hits, 2);

  const feeder = climbUntil(started(11), "damage");
  const start = feeder.view().boss.endsAt;
  let poured = 0;
  while (feeder.now.round === 0) {
    const view = feeder.view();
    const target = view.minotaurs.find((minotaur) => { return minotaur.area !== null; });
    if (view.can.ring) {
      if (feeder.act({ k: "ring" })) {
        poured += view.carried;
        assert.equal(feeder.view().boss.endsAt, start + EXTENSION_MILLISECONDS * Math.min(3, poured));
      }
    } else if (view.can.take) {
      feeder.act({ k: "take" });
    } else if (target !== undefined && target.isHere) {
      feeder.act({ k: "minotaur", n: target.index });
    } else if (target !== undefined) {
      feeder.act({ k: "walk", a: target.area });
    }
    feeder.wait(50);
  }
  assert.ok(poured >= 1);
});

check("Iatros keeps walking for as long as he's open: red to blue, blue to white, white to blue", () => {
  for (let number = 0; number < 6; number += 1) {
    const table = climbUntil(started(number), "damage");
    const openedAt = table.now.boss.endsAt - OPEN_MILLISECONDS;
    // As if three Chronons had been poured in, so that he stays for 33 seconds.
    const long = copyOf(table.now);
    long.boss.endsAt += EXTENSION_MILLISECONDS * 3;
    long.sandEndsAt += 60000;
    const seen = [0, 9, 18, 27].map((seconds) => { return viewFor(long, 0, openedAt + seconds * 1000 + 10).boss.area; });
    assert.deepEqual(seen, { 0: [0, 1, 0, 1], 1: [1, 0, 1, 0], 2: [2, 1, 0, 1] }[long.fixed.rounds[0].lit]);
  }
});

check("his slam is told ahead: step back or walk off, or it has you on the ground", () => {
  const ready = () => {
    const table = climbUntil(started(11), "damage");
    const { slamAt } = table.now.boss;
    assert.equal(table.view().boss.slam, null);
    assert.equal(table.view().can.dodge, false);
    table.mustNot({ k: "dodge" });
    table.waitUntil(slamAt - SLAM_WARNING_MILLISECONDS);
    assert.deepEqual(table.view().boss.slam, { at: slamAt, isClear: false });
    assert.equal(table.view().hint, "dodge");
    return { table, slamAt };
  };
  const hit = ready();
  assert.equal(hit.table.act({ k: "fire" }), true, "you may keep shooting until it comes");
  hit.table.waitUntil(hit.slamAt);
  assert.equal(hit.table.view().lastEvent.kind, "slam");
  assert.equal(hit.table.view().knockedUntil, hit.slamAt + KNOCKED_MILLISECONDS);
  assert.equal(hit.table.view().step, 0, "it throws you off the platforms");
  assert.equal(hit.table.act({ k: "fire" }), false);
  hit.table.wait(KNOCKED_MILLISECONDS);
  assert.equal(hit.table.view().knockedUntil, null);
  assert.equal(hit.table.act({ k: "fire" }), true);

  const clear = ready();
  assert.equal(clear.table.act({ k: "dodge" }), true);
  assert.deepEqual(clear.table.view().boss.slam, { at: clear.slamAt, isClear: true });
  assert.equal(clear.table.view().hint, "fire");
  clear.table.mustNot({ k: "dodge" });
  clear.table.waitUntil(clear.slamAt);
  assert.equal(clear.table.view().knockedUntil, null);
  assert.equal(clear.table.act({ k: "fire" }), true);

  const gone = ready();
  gone.table.must({ k: "walk", a: (gone.table.view().area + 1) % 3 });
  gone.table.waitUntil(gone.slamAt);
  assert.equal(gone.table.view().knockedUntil, null);
});

check("with a Chronon in hand and no time to lose, the hint says ring and not one more Minotaur", () => {
  // A copy each time, because the rules never expect a state to change under their hands.
  const hintOf = (state) => { return viewFor(copyOf(state), 0, state.t).hint; };
  // Alone, Neomutation running, one Chronon carried and a Minotaur right here.
  const table = climbUntil(started(9), "buff");
  const wiping = copyOf(table.now);
  wiping.wipeAt = wiping.t + 1500;
  wiping.sandEndsAt = wiping.t;
  wiping.carried[0] = 1;
  wiping.minotaurs[0] = { area: wiping.areas[0], hits: 2, backAt: null };
  assert.equal(hintOf(wiping), "ring");
  wiping.drops[wiping.areas[0]] = 1;
  assert.equal(hintOf(wiping), "ring");
  wiping.carried[0] = 0;
  assert.equal(hintOf(wiping), "take");
  // The same while Iatros is open.
  const open = copyOf(climbUntil(started(9), "damage").now);
  open.carried[0] = 1;
  open.minotaurs[0] = { area: open.areas[0], hits: 2, backAt: null };
  assert.equal(hintOf(open), "ring");
  open.boss.extensions = 3;
  assert.equal(hintOf(open), "fire", "a fourth one adds nothing");
  // With time in hand you do fill up.
  const calm = started(1);
  const { minotaurs } = calm.now;
  const shared = [0, 1, 2].find((area) => { return minotaurs.filter((minotaur) => { return minotaur.area === area; }).length > 1; });
  const gathering = copyOf(calm.now);
  gathering.areas[0] = shared;
  gathering.carried[0] = 1;
  assert.equal(hintOf(gathering), "minotaur");
});

check("one opening takes a third of his health at most, and the last one can finish him", () => {
  const table = playAlone(12);
  assert.deepEqual(table.session.state.results.map((result) => { return result.hits; }), [SOLO_ROUND_HITS, SOLO_ROUND_HITS, SOLO_ROUND_HITS]);
  assert.equal(table.session.state.lastEvent.kind, "down");
  // Whoever was slow in the first two rounds may still make up for it in the last.
  const comeback = started(12);
  const slow = makePlayer(comeback, 0);
  while (comeback.now.round < 2) {
    if (comeback.now.phase === "damage" && comeback.now.hits >= SOLO_ROUND_HITS - 6) {
      comeback.wait(200);
    } else {
      comeback.waitUntil(slow.step());
    }
  }
  assert.equal(comeback.now.health, SOLO_ROUND_HITS + 12);
  playOut(comeback, [makePlayer(comeback, 0)]);
  assert.equal(comeback.session.state.results[2].hits, SOLO_ROUND_HITS + 12);
  assert.equal(comeback.session.state.results[2].damage, 200);
  assert.equal(comeback.view().isBossDown, true);
});

// ---------------------------------------------------------------------------
// Devices that lag
// ---------------------------------------------------------------------------

check("a lagging device plays like any other once its lag is set, and badly before", () => {
  for (const lag of [-120, 90, 240, MOST_LAG_MILLISECONDS]) {
    const set = playAlone(14, { spread: 30, lag }, lag);
    assert.ok(Math.min(...basesOf(set)) >= 930, `${lag}: ${basesOf(set)}`);
  }
  const unset = playAlone(14, { spread: 30, lag: 0, mean: 240 }, 0);
  assert.ok(Math.max(...basesOf(unset)) < 850);
});

check("the lag is fixed at the start, and alone nobody can say when they pressed", () => {
  const table = makeTable(1);
  for (const lag of [undefined, null, "90", 1.5, -151, 351]) {
    assert.equal(table.act({ k: "go", o: lag }), false);
  }
  assert.equal(table.act({ k: "go" }), false);
  assert.equal(table.act({ k: "go", o: 90 }), true);
  assert.equal(table.view().lag, 90);
  assert.equal(table.act({ k: "go", o: 0 }), false, "not a second time");
  climbUntil(table, "buff");
  table.toBeat();
  assert.equal(table.act({ k: "cube", b: 0 }), false);
  assert.equal(table.act({ k: "cube", o: 0 }), false);
});

// ---------------------------------------------------------------------------
// Parties and their bots
// ---------------------------------------------------------------------------

check("people take turns at the jobs, and every round has one climber, three builders and two runners", () => {
  for (const names of [["Ana"], ["Ana", "Ben"], ["Ana", "Ben", "Cal"], ["Ana", "Ben", "Cal", "Dee"]]) {
    const table = started(2, party(...names));
    const climbed = new Set();
    for (let round = 0; round < 3; round += 1) {
      const { seats } = table.view();
      assert.equal(seats.length, 6);
      assert.equal(seats.filter((seat) => { return seat.isHuman; }).length, names.length);
      assert.deepEqual(seats.map((seat) => { return seat.role; }).sort(), ["builder", "builder", "builder", "climber", "runner", "runner"]);
      assert.deepEqual(seats.map((seat) => { return seat.pillar; }).filter((pillar) => { return pillar !== null; }), [0, 1, 2]);
      const climber = seats.findIndex((seat) => { return seat.role === "climber"; });
      if (names.length > 1) {
        assert.ok(climber < names.length, "a person climbs");
        climbed.add(climber);
      }
      while (table.now.round === round && !table.session.over) {
        table.wait(1000);
      }
    }
    if (names.length > 1) {
      assert.ok(climbed.size >= 2);
    }
  }
});

check("parties of one to four finish well, with bots that aren't perfect", () => {
  const grades = new Set();
  for (const names of [["Ana"], ["Ana", "Ben"], ["Ana", "Ben", "Cal"], ["Ana", "Ben", "Cal", "Dee"]]) {
    for (let number = 20; number < 24; number += 1) {
      const table = started(number, party(...names));
      playOut(table, names.map((name, seat) => { return makePlayer(table, seat, { pause: 500, spread: 45, seedNumber: number * 10 + seat }); }));
      assert.deepEqual(outcomes(table), ALL_WON, `${names.length} people, seed ${number}`);
      assert.ok(table.box.now < 300000);
      const { traceResult } = evaluate(iatros, table.seed, table.context, table.session.log, { isStrict: true });
      for (const { state } of traceResult.frames) {
        for (const mark of state.marks) {
          grades.add(mark.shot);
        }
      }
    }
  }
  assert.ok(grades.has("perfect") && grades.has("good") && (grades.has("early") || grades.has("late")));
});

check("bots go on without a person who does nothing, on 60 seeds, and never get stuck", () => {
  let wins = 0;
  for (let number = 0; number < 60; number += 1) {
    const late = advanceTo(started(number, party("Ana")).session.state, 1200000);
    assert.equal(late.phase, "done");
    // Ana climbs in the first round and nobody waits for her. She builds in the second, and from
    // when she's missed there a bot has her seat.
    assert.equal(late.results[0].cubes, 0);
    assert.equal(late.isAway[0], true);
    if (late.results[1].outcome === "won") {
      wins += 1;
    }
    assert.ok(late.results[1].beat < 400);
  }
  assert.ok(wins >= 50, `${wins} of 60`);
});

// A party where seat 0 climbs and seat 1 builds, up to the first volley.
function readyPair(seedNumber) {
  const table = started(seedNumber, party("Ana", "Ben"));
  const players = [makePlayer(table, 0), makePlayer(table, 1)];
  const nextAt = [0, 0];
  while (!(table.now.hasBuff && table.view(1).hint === "cube")) {
    const first = nextAt.indexOf(Math.min(...nextAt));
    table.waitUntil(nextAt[first]);
    nextAt[first] = players[first].step();
  }
  return table;
}

check("a guest's press counts from when they made it, not from when it arrived", () => {
  const table = readyPair(30);
  const { goBeat } = table.view(1).volley;
  const four = beatTime(table.now.beatAt, goBeat);
  table.waitUntil(four + 600);
  const pressedAt = (time) => { return time - table.now.beatAt; };
  assert.equal(table.act({ k: "cube", b: pressedAt(four + 900) }, 1), false, "from the future");
  assert.equal(table.act({ k: "cube", b: pressedAt(four - 700) }, 1), false, "too long ago");
  assert.equal(table.act({ k: "cube", b: 0.5 }, 1), false);
  assert.equal(table.session.act({ k: "cube", t: table.box.now, g: 1 }), false, "without saying when");
  assert.equal(table.act({ k: "cube", b: pressedAt(four + 20) }, 0), false, "not the climber's job");
  assert.equal(table.act({ k: "cube", b: pressedAt(four + 20) }, 1), true);
  assert.equal(table.view().lastEvent.kind, "formed", "the bots fire along");
});

check("bots never start a volley before a person who builds, unless they're away", () => {
  const table = readyPair(31);
  const opened = table.now.volley.openAt;
  table.waitUntil(Math.max(opened, table.now.actedAt[1]) + AWAY_MILLISECONDS - 1);
  assert.equal(table.now.isFormed, false);
  assert.equal(table.now.marks[0].misses, 0);
  table.wait(COUNT_MILLISECONDS * 2);
  assert.ok(table.now.isFormed || table.now.level > 0);
});

// Plays a party in which some seats never do a thing.
function playWithIdle(seedNumber, names, idleSeats) {
  const table = started(seedNumber, party(...names));
  const players = names.map((name, seat) => {
    if (idleSeats.includes(seat)) {
      return { step() { return table.box.now + 500; } };
    }
    return makePlayer(table, seat, { pause: 400, spread: 30, seedNumber: seedNumber * 10 + seat });
  });
  return playOut(table, players);
}

check("one person who has gone away doesn't cost the others a round, whatever their job was", () => {
  for (let number = 0; number < 4; number += 1) {
    for (const names of [["Ana", "Ben"], ["Ana", "Ben", "Cal"], ["Ana", "Ben", "Cal", "Dee"]]) {
      for (let idle = 0; idle < names.length; idle += 1) {
        const table = playWithIdle(number, names, [idle]);
        assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}, ${names.length} people, seat ${idle} idle: ${JSON.stringify(table.session.state.results)}`);
        const misses = table.session.state.results.map((result) => { return result.misses; });
        assert.ok(misses.reduce((sum, count) => { return sum + count; }, 0) <= 6, `${misses}`);
        const replayed = evaluate(iatros, table.seed, table.context, table.session.log, { isStrict: true });
        assert.deepEqual(lastOf(replayed.traceResult.path).state, table.session.state);
      }
    }
  }
});

check("with everybody else gone quiet, one person and the bots still bring Iatros down", () => {
  for (let number = 1; number <= 3; number += 1) {
    for (const names of [["Ana", "Ben"], ["Ana", "Ben", "Cal", "Dee"]]) {
      const present = number % names.length;
      const idle = names.map((name, seat) => { return seat; }).filter((seat) => { return seat !== present; });
      const table = playWithIdle(number, names, idle);
      assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}, only seat ${present} of ${names.length} plays`);
      assert.equal(table.session.state.health, 0, `seed ${number}, only seat ${present} of ${names.length} plays`);
      assert.ok(idle.every((seat) => { return table.session.state.isAway[seat]; }), "bots cover for all of them");
    }
  }
});

check("whoever comes back has their seat again at once", () => {
  // Ana climbs and is away; Ben builds.
  const table = started(3, party("Ana", "Ben"));
  const ben = makePlayer(table, 1);
  assert.equal(table.act({ k: "back" }), false, "not while you're here");
  while (!table.now.isAway[0]) {
    table.waitUntil(ben.step());
  }
  assert.equal(table.view(0).isAway, true);
  assert.equal(table.view(0).hint, "back");
  assert.equal(table.view(1).seats[0].isAway, true);
  assert.ok(table.now.botAt[0] !== null, "a bot goes on for her");
  assert.equal(table.act({ k: "back" }), true);
  assert.equal(table.view(0).isAway, false);
  assert.equal(table.now.botAt[0], null);
  assert.notEqual(table.view(0).hint, "back");
  playOut(table, [makePlayer(table, 0), ben]);
  assert.deepEqual(outcomes(table), ALL_WON);
  // Any other move does it as well.
  const walker = started(3, party("Ana", "Ben"));
  const other = makePlayer(walker, 1);
  while (!walker.now.isAway[0]) {
    walker.waitUntil(other.step());
  }
  walker.must({ k: "walk", a: (walker.view(0).area + 1) % 3 });
  assert.equal(walker.view(0).isAway, false);
  // Alone there is nothing to come back from.
  const alone = started(3);
  alone.wait(60000);
  assert.equal(alone.act({ k: "back" }), false);
});

check("two people who shoot on different fours only lose a little sand", () => {
  const table = started(32, party("Ana", "Ben", "Cal", "Dee"));
  const players = [0, 1, 2, 3].map((seat) => { return makePlayer(table, seat); });
  const nextAt = [0, 0, 0, 0];
  while (!(table.now.hasBuff && table.view(1).hint === "cube" && table.view(3).hint === "cube")) {
    const first = nextAt.indexOf(Math.min(...nextAt));
    table.waitUntil(nextAt[first]);
    nextAt[first] = players[first].step();
  }
  assert.deepEqual(table.view(1).volley, table.view(3).volley, "both are told the same four");
  const { goBeat } = table.view(1).volley;
  const { endsAt } = table.view().sand;
  table.waitUntil(beatTime(table.now.beatAt, goBeat));
  assert.equal(table.act({ k: "cube" }, 1), true);
  assert.equal(table.view(3).volley.isBegun, true);
  assert.equal(table.act({ k: "cube" }, 1), false);
  table.wait(SHOT_WINDOW_MILLISECONDS + PARTY_WAIT_MILLISECONDS);
  assert.equal(table.view().lastEvent.kind, "missing");
  assert.equal(table.view().sand.endsAt, endsAt - SHAKY_DRAIN_MILLISECONDS);
  table.waitUntil(beatTime(table.now.beatAt, goBeat + 4));
  assert.equal(table.act({ k: "cube" }, 1), true);
  assert.equal(table.act({ k: "cube" }, 3), true);
  assert.equal(table.view().platforms.length, 3);
});

check("somebody who leaves is replaced by a bot with the same job, and the last person can't be", () => {
  const table = readyPair(33);
  assert.equal(table.act({ k: "bot", h: 1 }, 1), false, "only the host writes that");
  assert.equal(table.act({ k: "bot", h: 1 }), true);
  assert.equal(table.view().seats[1].isHuman, false);
  assert.equal(table.view().seats[1].role, "builder");
  assert.equal(table.act({ k: "bot", h: 0 }), false);
  assert.equal(table.act({ k: "bot", h: 4 }), false);
  playOut(table, [makePlayer(table, 0, { pause: 300, spread: 20 })]);
  assert.deepEqual(outcomes(table), ALL_WON);
});

check("over the real party code, with a slow line, a guest builds on the beat", () => {
  const table = makeTable(34, party("Ana", "Ben"));
  const line = 250;
  const inbox = [];
  const outbox = [];
  const players = [{ pid: "a", name: "Ana", host: true }, { pid: "b", name: "Ben" }];
  const host = createCoopHost({
    definition: iatros, session: table.session, players, me: "a", tag: "T", now: () => { return table.box.now; }, broadcast: () => {},
    sendToPlayer: (pid, message) => { inbox.push({ at: table.box.now + line, message: copyOf(message) }); },
  });
  assert.equal(host.localIntent({ k: "go", o: 0 }), true);
  const climber = makePlayer(table, 0);
  let nextClimb = 0;
  let view = null;
  let viewAt = 0;
  let shotFor = null;
  while (table.now.results[0] === null) {
    table.box.now += 10;
    if (table.box.now % 200 === 0) {
      host.tick();
    }
    while (inbox.length > 0 && inbox[0].at <= table.box.now) {
      ({ view } = inbox.shift().message);
      viewAt = table.box.now;
    }
    while (outbox.length > 0 && outbox[0].at <= table.box.now) {
      host.onMessage("b", { kind: "intent", seed: "T", action: outbox.shift().action });
    }
    if (table.box.now >= nextClimb) {
      nextClimb = climber.step();
    }
    if (view === null || table.box.now % 50 !== 0) {
      continue;
    }
    // Ben's screen: his clock runs on from the last view, so it's a line's delay behind.
    const guestTime = view.t + table.box.now - viewAt;
    const wish = moveFromView(view);
    if (wish === null || guestTime < view.readyAt) {
      continue;
    }
    if (!wish.isOnBeat) {
      if (table.box.now % 700 === 0) {
        outbox.push({ at: table.box.now + line, action: wish.move });
      }
      continue;
    }
    const beat = nearestBeat(view.beat.startAt, guestTime);
    const isNow = beat >= view.volley.goBeat && isFour(beat) && Math.abs(guestTime - beatTime(view.beat.startAt, beat)) <= 40;
    if (isNow && shotFor !== beat) {
      shotFor = beat;
      outbox.push({ at: table.box.now + line, action: { ...wish.move, b: guestTime - view.beat.startAt } });
    }
  }
  host.destroy();
  const [result] = table.now.results;
  assert.equal(result.cubes, 3);
  assert.equal(result.misses, 0);
  assert.ok(result.beat >= 250);
});

// ---------------------------------------------------------------------------
// What a player may see
// ---------------------------------------------------------------------------

check("a view is the same whatever the things are that you can't know", () => {
  const hints = new Set();
  let compared = 0;
  for (const context of [{}, party("Ana", "Ben", "Cal")]) {
    for (let number = 40; number < 43; number += 1) {
      const table = started(number, context);
      const seats = table.now.humans;
      playOut(table, seats.map((seat) => { return makePlayer(table, seat, { pause: 400, spread: 60, seedNumber: seat }); }));
      const { frames } = evaluate(iatros, table.seed, context, table.session.log, { isStrict: true }).traceResult;
      for (const { state } of frames) {
        const other = copyOf(state);
        other.fixed.botSeed = 1;
        other.fixed.rounds.forEach((round, index) => {
          const isCurrent = index === state.round && state.phase !== "intro" && state.t >= state.openAt;
          if (!isCurrent && index >= state.round) {
            round.lit = (round.lit + 1) % 3;
            round.minotaurs.reverse();
            round.lanes.reverse();
          }
          if (isCurrent) {
            round.later = round.later.map((area, later) => {
              if (later < state.laterCount) { return area; }
              return (area + 1) % 3;
            });
            round.lanes = round.lanes.map((lanes, level) => {
              if (level < state.level || (level === state.level && state.isFormed)) { return lanes; }
              return [9, 9, 9];
            });
          }
        });
        if (state.phase !== "intro" && state.t < state.openAt) {
          other.minotaurs = other.minotaurs.map((minotaur) => { return { ...minotaur, area: (minotaur.area + 1) % 3 }; });
        }
        for (const seat of seats) {
          const view = viewFor(state, seat, state.t);
          assert.deepEqual(viewFor(other, seat, state.t), view);
          assert.deepEqual(copyOf(view), view, "plain JSON");
          assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
          hints.add(view.hint);
          compared += 1;
        }
      }
    }
  }
  assert.ok(compared > 1500);
  // "grab" shows only for a blink in these few games, and is checked by itself further up.
  for (const hint of HINT_CODES) {
    assert.ok(hints.has(hint) || ["grab", "waitMinotaur", "waitTeam", "holding", "waitPlate", "waitBuilders", "waitClimb", "waitLand", "back"].includes(hint), `never saw "${hint}"`);
  }
  const text = JSON.stringify(climbUntil(started(4), "buff").view());
  for (const secret of ["fixed", "botSeed", "lanes", "later", "marks"]) {
    assert.ok(!text.includes(`"${secret}":`), secret);
  }
  const first = makeTable(1).view();
  for (let number = 2; number < 30; number += 1) {
    assert.deepEqual(makeTable(number).view(), first, "every seed looks the same before the start");
  }
});

check("a hint always names something that can be done", () => {
  const actions = ["take", "ring", "crystal", "plate", "cube", "jump", "imps", "grab", "dodge", "fire"];
  const seen = new Set();
  for (const [context, seat] of [[{}, 0], [party("Ana", "Ben", "Cal", "Dee"), 0], [party("Ana", "Ben", "Cal", "Dee"), 2]]) {
    const table = started(45, context);
    const players = table.now.humans.map((human) => { return makePlayer(table, human, { pause: 300, spread: 90, everyBeats: 2 }); });
    const nextAt = players.map(() => { return 0; });
    while (!table.session.over) {
      const first = nextAt.indexOf(Math.min(...nextAt));
      table.waitUntil(nextAt[first]);
      nextAt[first] = players[first].step();
      const view = table.view(seat);
      seen.add(view.hint);
      if (actions.includes(view.hint)) {
        assert.equal(view.can[view.hint], true, view.hint);
      }
      if (view.hint === "minotaur") {
        assert.ok(view.minotaurs.some((minotaur) => { return minotaur.isHere; }));
      }
      if (view.hint === "run") {
        assert.notEqual(view.hintArea, view.area);
        assert.notEqual(view.hintArea, null);
      }
    }
  }
  for (const hint of ["holding", "waitPlate", "waitBuilders", "waitClimb", "dodge"]) {
    assert.ok(seen.has(hint), `never saw "${hint}"`);
  }
});

// ---------------------------------------------------------------------------
// Nonsense, and the server
// ---------------------------------------------------------------------------

check("nonsense moves are refused, and button mashing never breaks anything or pays", () => {
  const table = started(1);
  const bad = [
    null, 5, [], {}, { k: "x", t: 1, g: 0 }, { k: "walk", t: 1, g: 0 }, { k: "walk", a: 3, t: 1, g: 0 }, { k: "walk", a: 0.5, t: 1, g: 0 },
    { k: "walk", a: 1, t: 1, g: 1 }, { k: "walk", a: 1, t: "1", g: 0 }, { k: "walk", a: 1, t: 1, g: 0, z: 1 }, { k: "toString", t: 1, g: 0 },
    { k: "minotaur", n: 6, t: 1, g: 0 }, { k: "minotaur", n: "0", t: 1, g: 0 }, { k: "minotaur", n: -1, t: 1, g: 0 }, { k: "walk", a: 1, t: 99999999, g: 0 },
    { k: "walk", a: 1, t: -1, g: 0 }, { k: "bot", h: 0, t: 1, g: 0 }, { k: "jump", l: 0, t: 1, g: 0 }, { k: "cube", t: 1, g: 0 }, { k: "fire", t: 1, g: 0 },
    { k: "grab", t: 1, g: 0 }, { k: "drop", t: 1, g: 0 }, { k: "imps", t: 1, g: 0 }, { k: "minotaur", n: "length", t: 1, g: 0 },
  ];
  for (const action of bad) {
    assert.equal(iatros.validAction(table.session.state, action), false, JSON.stringify(action));
    assert.equal(typeof describeAction(action), "string");
  }
  const met = new Set();
  for (let number = 0; number < 16; number += 1) {
    let context = {};
    let seats = 1;
    if (number % 2 === 1) {
      context = party("Ana", "Ben");
      seats = 2;
    }
    const mashed = started(number, context);
    let roll = number * 7919 + 1;
    const pick = (count) => {
      roll = (roll * 48271) % 2147483647;
      return roll % count;
    };
    for (let step = 0; step < 20000 && !mashed.session.over; step += 1) {
      mashed.wait(pick(200));
      const seat = pick(seats);
      const view = mashed.view(seat);
      if (view.lastEvent !== null) {
        met.add(view.lastEvent.kind);
      }
      const moves = Object.keys(view.can).filter((key) => { return view.can[key]; }).map((key) => { return { k: key, l: pick(3) }; });
      moves.forEach((move) => {
        if (move.k !== "jump") {
          delete move.l;
        }
      });
      moves.push({ k: "walk", a: pick(3) }, { k: "minotaur", n: pick(6) }, { k: "minotaur", n: pick(6) }, { k: "drop" });
      mashed.act(moves[pick(moves.length)], seat);
      assert.ok(mashed.view(seat).step >= 0 && mashed.view(seat).step <= 3);
    }
    assert.equal(mashed.session.over, true);
    for (const result of mashed.session.state.results) {
      assert.ok(result.base >= 0 && result.base < 900);
    }
    const replayed = evaluate(iatros, mashed.seed, context, mashed.session.log, { isStrict: true });
    assert.deepEqual(lastOf(replayed.traceResult.path).state, mashed.session.state);
  }
  for (const kind of ["poured", "started", "buff", "tooEarly", "tooLate", "formed", "fell", "neomutation"]) {
    assert.ok(met.has(kind), `mashing never met "${kind}"`);
  }
});

// The server's verdict on a run.
function judgeIt(table, log = table.session.log, seed = table.seed, elapsed = table.box.now) {
  const judged = judge(iatros, seed, {}, log, elapsed);
  checkIatrosRun(iatros, judged.traceResult);
  return judged;
}

check("honest runs pass: beginners, drummers, slow screens and lagging phones", () => {
  for (let number = 0; number < 10; number += 1) {
    judgeIt(playAlone(number, { pause: 600, spread: 60 }));
    judgeIt(playAlone(number, { pause: 200, spread: 9, mean: -15 }));
    judgeIt(playAlone(number, { pause: 200, spread: 25, lag: 200 }, 200));
  }
  // The steadiest drummers there are, on a screen that only looks for touches 60 times a second.
  for (let number = 0; number < 12; number += 1) {
    const table = started(number);
    const player = makePlayer(table, 0, { pause: 150, spread: 8, seedNumber: number + 90 });
    while (!table.session.over) {
      const wanted = player.step();
      table.waitUntil(Math.ceil(Math.ceil(wanted / (1000 / 60)) * (1000 / 60)));
    }
    judgeIt(table);
  }
  // A page that hears of a press a little late may stamp it with the moment of the touch.
  const late = playAlone(3, { pause: 700, spread: 40 });
  const log = copyOf(late.session.log);
  log.forEach((entry) => {
    if (entry[2].k === "cube" || entry[2].k === "jump") {
      entry[0] += BEAT_SKEW_MILLISECONDS;
    }
  });
  judgeIt(late, log);
});

check("a phone that hangs for 240 ms now and then isn't taken for a cheat", () => {
  for (const every of [5000, 15000]) {
    for (let number = 0; number < 10; number += 1) {
      // When a press at this time reaches the page.
      const heardAt = (time) => {
        const into = time % every;
        if (into < 240) {
          return time - into + 240;
        }
        return time;
      };
      const table = started(number);
      const act = table.session.act.bind(table.session);
      table.session.act = (action) => {
        const isOnBeat = action.k === "cube" || action.k === "jump";
        if (!isOnBeat) {
          return act(action);
        }
        table.box.now = heardAt(table.box.now);
        return act({ ...action, t: Math.max(action.t, table.box.now - BEAT_SKEW_MILLISECONDS) });
      };
      playOut(table, [makePlayer(table, 0, { pause: 0, spread: 35, seedNumber: number })]);
      // The plain moves come out of the same hangs, several at once: shots pressed 250 ms apart
      // are then logged a few milliseconds apart.
      const log = copyOf(table.session.log);
      let closest = Infinity;
      log.forEach((entry, index) => {
        if (entry[2].k !== "cube" && entry[2].k !== "jump") {
          entry[0] = Math.max(entry[0], heardAt(entry[2].t));
        }
        if (index > 0) {
          entry[0] = Math.max(entry[0], log[index - 1][0]);
          closest = Math.min(closest, entry[0] - log[index - 1][0]);
        }
      });
      assert.ok(closest < 100);
      judgeIt(table, log, table.seed, table.box.now + 240);
    }
  }
});

// A log whose presses on the beat were stamped anew: as near to the beat as `most` allows, give or
// take some milliseconds. The log times stay.
function withBetterStamps(table, most, noiseSize, seedNumber) {
  const noise = wobble(seedNumber, noiseSize);
  const log = copyOf(table.session.log);
  const { frames } = evaluate(iatros, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
  log.forEach((entry, index) => {
    const { beatAt } = frames[index].state;
    if (entry[2].k === "cube" || entry[2].k === "jump") {
      const wanted = beatTime(beatAt, nearestBeat(beatAt, entry[2].t)) + noise();
      entry[2].t = Math.max(log[index - 1][2].t, entry[0] - most, Math.min(entry[0], wanted));
    }
  });
  return log;
}

check("moving the stamps nearer to the beat afterwards is refused, or hardly pays", () => {
  let accepted = 0;
  let refused = 0;
  for (let number = 0; number < 10; number += 1) {
    const sloppy = playAlone(number, { pause: 300, spread: 60, mean: 90 });
    const honest = judgeIt(sloppy).result.score;
    assert.throws(() => { judgeIt(sloppy, withBetterStamps(sloppy, 120, 12, number)); }, undefined, "by up to 120 ms");
    // By as much as a healthy page needs it can't be told from a slow phone. The same person gets
    // more out of the lag test, which is there for everybody.
    const withLagSet = judgeIt(playAlone(number, { pause: 300, spread: 60, mean: 90 }, 90)).result.score;
    try {
      const forged = judgeIt(sloppy, withBetterStamps(sloppy, BEAT_SKEW_MILLISECONDS, 12, number)).result.score;
      accepted += 1;
      assert.ok(forged < honest * 1.08, `${honest} became ${forged}`);
      assert.ok(forged <= withLagSet * 1.02, `${forged} against ${withLagSet}`);
    } catch (error) {
      if (error.code === "ERR_ASSERTION") {
        throw error;
      }
      refused += 1;
    }
  }
  assert.equal(accepted + refused, 10);
  assert.ok(accepted > 0, "this gap is known: see the comment above checkStampedLog");
});

check("a robot that stumbles now and then is still a robot", () => {
  for (const oddPresses of [1, 3, 6]) {
    for (let number = 0; number < 3; number += 1) {
      const table = started(number);
      const player = makePlayer(table, 0);
      const act = table.session.act.bind(table.session);
      let presses = 0;
      table.session.act = (action) => {
        if (action.k !== "cube" && action.k !== "jump") {
          return act(action);
        }
        presses += 1;
        if (presses % 5 === 2 && presses < oddPresses * 5) {
          table.box.now += 150;
          return act({ ...action, t: table.box.now });
        }
        return act(action);
      };
      playOut(table, [player]);
      assert.throws(() => { judgeIt(table); }, /evenly/, `${oddPresses} odd presses`);
    }
  }
});

check("exact times put in afterwards don't pass", () => {
  assert.throws(() => { judgeIt(playAlone(2)); }, /evenly/, "a program that always hits the beat");
  assert.throws(() => { judgeIt(playAlone(2, { mean: 37, spread: 1 })); }, /evenly/, "or always misses it by the same");
  const sloppy = playAlone(2, { pause: 600, spread: 90, mean: 60 });
  const moveStamps = (log) => {
    const { frames } = evaluate(iatros, sloppy.seed, {}, sloppy.session.log, { isStrict: true }).traceResult;
    log.forEach((entry, index) => {
      const { beatAt } = frames[index].state;
      if (entry[2].k === "cube" || entry[2].k === "jump") {
        entry[2].t = beatTime(beatAt, nearestBeat(beatAt, entry[2].t));
      }
    });
    return log;
  };
  assert.throws(() => { judgeIt(sloppy, moveStamps(copyOf(sloppy.session.log))); }, undefined, "new stamps on old log times");
  // Calling each press perfect isn't possible: there is nowhere to write it.
  const boasting = copyOf(sloppy.session.log);
  boasting.find((entry) => { return entry[2].k === "cube"; })[2].b = 0;
  assert.throws(() => { judgeIt(sloppy, boasting); }, /legal/);
});

check("the server refuses a party's log, and a wrong stamp", () => {
  const table = playAlone(2, { pause: 300, spread: 30 });
  const problemWith = (log) => {
    return checkStampedLog(evaluate(iatros, table.seed, {}, log, { isStrict: true }).traceResult);
  };
  assert.equal(problemWith(table.session.log), null);
  const context = party("Ana", "Ben");
  const played = started(1, context);
  const partyTrace = evaluate(iatros, played.seed, context, played.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(partyTrace).code, "coop");
  assert.throws(() => { checkIatrosRun(iatros, partyTrace); }, /alone/);
  checkIatrosRun({ id: "other" }, null);
  const shifted = (kind, by) => {
    const log = copyOf(table.session.log);
    log.find((entry) => { return entry[2].k === kind; })[0] += by;
    return problemWith(log);
  };
  assert.equal(shifted("cube", BEAT_SKEW_MILLISECONDS + 1).code, "stamp");
  assert.equal(shifted("cube", BEAT_SKEW_MILLISECONDS), null);
  assert.equal(shifted("plate", 251).code, "stamp");
  assert.equal(shifted("plate", 250), null);
  assert.equal(shifted("cube", -1).code, "stamp");
});

check("the server refuses a run that was changed", () => {
  const table = playAlone(2, { pause: 300, spread: 30 });
  judgeIt(table);
  const copy = () => { return copyOf(table.session.log); };
  assert.throws(() => { judgeIt(table, copy().slice(0, -1)); }, /played to the end/);
  for (const kind of ["walk", "plate", "cube", "jump", "grab"]) {
    const without = copy();
    without.splice(without.findIndex((entry) => { return entry[2].k === kind; }), 1);
    assert.throws(() => { judgeIt(table, without); }, undefined, `without a "${kind}"`);
  }
  assert.throws(() => { judgeIt(table, copy(), seedFromNumber("IT", 77)); }, undefined, "another seed");
  assert.throws(() => { judgeIt(table, copy(), table.seed, table.box.now / 2); }, /more time/);
  const undone = [...copy().slice(0, 3), [copy()[2][0], "u"], ...copy().slice(2)];
  assert.throws(() => { judgeIt(table, undone); }, /undo/);
});

check("a party's moves can be sent, even late in the evening, and a shared link leaves the names out", () => {
  for (const kind of iatros.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, l: 2, b: 250000, t: 5, g: 3 }), { k: kind, l: 2, b: 250000 });
  }
  assert.ok(!iatros.coop.allowedKinds.includes("w") && !iatros.coop.allowedKinds.includes("bot"));
  assert.deepEqual(iatros.coop.sharedContext(party("Ana", "Ben")), { h: 2 });
  // A party that starts after an hour in the lobby: `b` counts from the first beat, so it stays small.
  const table = makeTable(5, party("Ana"));
  table.box.now = 3600000;
  assert.equal(table.act({ k: "go", o: 0 }), true);
  playOut(table, [makePlayer(table, 0, { spread: 20 })]);
  assert.deepEqual(outcomes(table), ALL_WON);
  for (const entry of table.session.log) {
    assert.notEqual(describeAction(entry[2]), "A move");
    if (entry[2].b !== undefined) {
      assert.ok(entry[2].b < GATHER_MILLISECONDS + PLATE_LIMIT_MILLISECONDS + CLIMB_LIMIT_MILLISECONDS);
    }
  }
});

console.log(`${passed} checks passed`);
