// Checks the Oracles rules (main-site/js/games/oracles.js) and the server's
// clock check (main-site/api/_lib/verify-oracles.js). A pretend player drives
// real GameSessions with a fake clock, the way the play page will, and the
// logs are replayed by the server's judge. Run: node scripts/test-oracles.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { parseSeed, seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkOraclesRun } from "../main-site/api/_lib/verify-oracles.js";
import { HttpError } from "../main-site/api/_lib/http.js";
import oracles, {
  APPEAR_GAP_MILLISECONDS, BREAK_MILLISECONDS, CLEANSE_MILLISECONDS, LEAD_IN_MILLISECONDS, MIN_SHOT_GAP_MILLISECONDS,
  PASS_GAP_MILLISECONDS, SPOTS, SPOT_NUMBERS, STEP_MILLISECONDS, WAVE_SIZES, WINDOW_MILLISECONDS,
  autoAction, checkStampedLog, describeAction, liveSpots, oraclesPractice, oracleStatus, previewSchedule,
} from "../main-site/js/games/oracles.js";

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

// A session with a clock the test moves by hand, plus helpers to act at the
// current time the way the play page does.
function makePlayer(definition, seedNumber) {
  const seed = seedFromNumber(definition.code, seedNumber);
  const box = { now: 1000 };
  const session = new GameSession(definition, seed, {}, { clock: () => { return box.now; } });
  const player = {
    box,
    session,
    seed,
    // Moves the clock forward, acting any automatic action that falls due.
    wait(milliseconds) {
      box.now += milliseconds;
      player.tick();
    },
    // Acts the automatic action for the current time, if there is one.
    tick() {
      const action = autoAction(session.state, session.elapsed());
      if (action) {
        assert.equal(session.act(action), true, `auto action ${JSON.stringify(action)} refused`);
      }
    },
    // Acts a player's move stamped with the current time.
    act(action) {
      return session.act({ ...action, t: session.elapsed() });
    },
    // The order of the wave being played.
    order() {
      return session.state.waves[Math.min(session.state.wave, 4)];
    },
  };
  return player;
}

// Plays from "Start" through the preview until the oracles are up.
function startWave(player) {
  const state = player.session.state;
  if (state.phase === "intro" && !state.isAutoStart) {
    assert.equal(player.act({ k: "go" }), true);
  } else {
    player.wait(Math.max(0, state.phaseAt + state.waitMilliseconds - player.session.elapsed()));
  }
  assert.equal(player.session.state.phase, "preview");
  const schedule = previewSchedule(player.session.state);
  player.wait(schedule.appearAt - player.session.elapsed());
  assert.equal(player.session.state.phase, "active");
}

// Shoots the current wave in the right order, one shot every 300 ms.
function clearWave(player) {
  startWave(player);
  for (const spot of player.order().slice()) {
    player.wait(300);
    assert.equal(player.act({ k: "s", n: spot }), true);
  }
}

// A whole perfect run.
function perfectRun(player) {
  for (let wave = 0; wave < 5; wave += 1) {
    clearWave(player);
  }
}

// What the server does with a finished session's log.
function serverJudge(definition, player) {
  const log = player.session.finish();
  return judge(definition, player.seed, {}, log, player.box.now - 1000 + 2000);
}

check("definitions are wired as the plan says", () => {
  assert.equal(oracles.id, "oracles");
  assert.equal(oracles.code, "OR");
  assert.equal(oracles.variantLabel, "Ranked");
  assert.deepEqual(oracles.variants, ["oracles", "oracles-practice"]);
  assert.equal(oracles.variantLegend, "Mode");
  assert.equal(oracles.art, "/images/games/oracles.webp");
  assert.equal(oracles.turnName, "wave");
  assert.equal(oracles.minTurnMilliseconds, 0);
  assert.equal(oracles.canUndo(), false);
  assert.equal(oracles.unranked, undefined);
  assert.equal(oraclesPractice.id, "oracles-practice");
  assert.equal(oraclesPractice.code, "ORP");
  assert.equal(oraclesPractice.variantOf, "oracles");
  assert.equal(oraclesPractice.variantLabel, "Practice");
  assert.equal(oraclesPractice.unranked, true);
  assert.equal(oraclesPractice.turnTargetMilliseconds, 6000);
  assert.deepEqual(WAVE_SIZES, [3, 4, 5, 6, 7]);
});

check("the numbers run front to back, left before right, and the spot order never moves", () => {
  // Saved logs hold indexes into SPOTS, so its order is fixed for good.
  assert.deepEqual(SPOTS, ["L1", "L2", "L3", "M", "R1", "R2", "R3"]);
  const spotsByNumber = [1, 2, 3, 4, 5, 6, 7].map((number) => {
    return SPOTS[SPOT_NUMBERS.indexOf(number)];
  });
  assert.deepEqual(spotsByNumber, ["M", "L1", "R1", "L2", "R2", "L3", "R3"]);
});

check("setup is deterministic and waves have distinct spots", () => {
  for (let seedNumber = 1; seedNumber <= 40; seedNumber += 1) {
    const seed = seedFromNumber("OR", seedNumber);
    const first = setupState(oracles, seed, {});
    const second = setupState(oracles, seed, {});
    assert.deepEqual(first, second);
    assert.deepEqual(first.waves.map((wave) => { return wave.length; }), WAVE_SIZES);
    for (const wave of first.waves) {
      assert.equal(new Set(wave).size, wave.length);
      assert.ok(wave.every((spot) => { return spot >= 0 && spot <= 6; }));
    }
  }
  const differentSeeds = new Set();
  for (let seedNumber = 1; seedNumber <= 40; seedNumber += 1) {
    differentSeeds.add(JSON.stringify(setupState(oracles, seedFromNumber("OR", seedNumber), {}).waves));
  }
  assert.ok(differentSeeds.size > 30);
  let practiceSeed = parseSeed("ORP-ABCD-EFGH");
  if (!practiceSeed) {
    practiceSeed = seedFromNumber("ORP", 5);
  }
  const practice = setupState(oraclesPractice, practiceSeed, {});
  assert.equal(practice.mode, "practice");
});

check("preview schedule and status follow the plan", () => {
  const player = makePlayer(oracles, 7);
  assert.equal(player.act({ k: "go" }), true);
  const state = player.session.state;
  const start = state.phaseAt;
  const schedule = previewSchedule(state);
  const size = 3;
  assert.equal(schedule.flashes.length, 2 * size);
  assert.equal(schedule.flashes[0].at, start + LEAD_IN_MILLISECONDS);
  assert.equal(schedule.flashes[1].at, start + LEAD_IN_MILLISECONDS + STEP_MILLISECONDS);
  assert.equal(schedule.flashes[3].at, start + LEAD_IN_MILLISECONDS + size * STEP_MILLISECONDS + PASS_GAP_MILLISECONDS);
  assert.equal(schedule.appearAt, start + LEAD_IN_MILLISECONDS + 2 * size * STEP_MILLISECONDS + PASS_GAP_MILLISECONDS + APPEAR_GAP_MILLISECONDS);
  assert.deepEqual(schedule.flashes.slice(0, 3).map((flash) => { return flash.spot; }), state.waves[0]);
  assert.deepEqual(schedule.flashes.slice(3).map((flash) => { return flash.spot; }), state.waves[0]);
  const status = oracleStatus(state, 2000);
  assert.equal(status.phase, "preview");
  assert.equal(status.size, 3);
  assert.equal(status.windowEndsAt, null);
  assert.deepEqual(liveSpots(state), []);
});

check("nothing can be shot before the oracles appear", () => {
  const player = makePlayer(oracles, 8);
  assert.equal(player.act({ k: "s", n: 0 }), false);
  player.act({ k: "go" });
  player.wait(3000);
  assert.equal(player.session.state.phase, "preview");
  for (let spot = 0; spot < 7; spot += 1) {
    assert.equal(player.act({ k: "s", n: spot }), false);
  }
  assert.equal(player.act({ k: "r" }), false);
});

check("a ranked perfect run wins, the judge agrees and the score is real", () => {
  const player = makePlayer(oracles, 11);
  perfectRun(player);
  assert.equal(player.session.over, true);
  const state = player.session.state;
  assert.equal(state.endReason, "won");
  assert.deepEqual(state.cleared, [true, true, true, true, true]);
  assert.equal(oracleStatus(state, 0).size, 7);
  const verdict = serverJudge(oracles, player);
  assert.ok(verdict.result.score > 0);
  assert.equal(verdict.result.turns.length, 5);
  assert.ok(verdict.result.turns.every((turn) => { return turn.base === 1000; }));
  checkOraclesRun(oracles, verdict.traceResult);
  // Only the shooting time counts: a turn is about 300 ms per shot.
  assert.ok(verdict.result.turns[0].ms < 2000);
});

check("breaks between waves: the next wave waits, then starts by itself", () => {
  const player = makePlayer(oracles, 12);
  clearWave(player);
  const state = player.session.state;
  assert.equal(state.phase, "intro");
  assert.equal(state.wave, 1);
  assert.equal(autoAction(state, state.phaseAt + BREAK_MILLISECONDS - 1), null);
  assert.equal(player.act({ k: "go" }), false);
  assert.deepEqual(autoAction(state, state.phaseAt + BREAK_MILLISECONDS), { k: "go", t: state.phaseAt + BREAK_MILLISECONDS });
  assert.equal(oracleStatus(state, 0).waitEndsAt, state.phaseAt + BREAK_MILLISECONDS);
});

check("the first go is the player's: autoAction never starts wave one", () => {
  const player = makePlayer(oracles, 13);
  assert.equal(autoAction(player.session.state, 999999), null);
});

check("ranked: a wrong shot ends the run, later waves score 0", () => {
  const player = makePlayer(oracles, 14);
  clearWave(player);
  startWave(player);
  const order = player.order();
  const wrong = order[1];
  player.wait(300);
  assert.equal(player.act({ k: "s", n: wrong }), true);
  assert.equal(player.session.over, true);
  assert.equal(player.session.state.endReason, "wrong");
  const verdict = serverJudge(oracles, player);
  assert.equal(verdict.result.turns[0].base, 1000);
  assert.deepEqual(verdict.result.turns.slice(1).map((turn) => { return turn.base; }), [0, 0, 0, 0]);
  assert.ok(verdict.result.score > 0);
});

check("ranked: running out of time ends the run", () => {
  const player = makePlayer(oracles, 15);
  startWave(player);
  const opened = player.session.elapsed();
  player.wait(WINDOW_MILLISECONDS);
  assert.equal(player.session.state.phase, "active");
  assert.equal(autoAction(player.session.state, opened + WINDOW_MILLISECONDS), null);
  player.wait(1);
  assert.equal(player.session.over, true);
  assert.equal(player.session.state.endReason, "slow");
  const verdict = serverJudge(oracles, player);
  assert.equal(verdict.result.score, 0);
});

check("a shot after the window is refused, a shot on the last millisecond is taken", () => {
  const player = makePlayer(oracles, 16);
  startWave(player);
  const opened = player.session.elapsed();
  player.box.now = opened + WINDOW_MILLISECONDS;
  assert.equal(player.act({ k: "s", n: player.order()[0] }), true);
  const late = makePlayer(oracles, 16);
  startWave(late);
  late.box.now = late.session.elapsed() + WINDOW_MILLISECONDS + 1000 + 1;
  assert.equal(late.act({ k: "s", n: late.order()[0] }), false);
  assert.equal(late.act({ k: "x" }), true);
});

check("spots that are not up are ignored, with no penalty", () => {
  const player = makePlayer(oracles, 17);
  startWave(player);
  const order = player.order();
  const absent = [0, 1, 2, 3, 4, 5, 6].find((spot) => { return !order.includes(spot); });
  assert.equal(player.act({ k: "s", n: absent }), false);
  assert.equal(player.session.state.phase, "active");
  player.wait(200);
  assert.equal(player.act({ k: "s", n: order[0] }), true);
  player.wait(200);
  assert.equal(player.act({ k: "s", n: order[0] }), false);
  assert.equal(player.session.state.phase, "active");
  assert.deepEqual(liveSpots(player.session.state), order.slice(1));
  assert.equal(player.act({ k: "s", n: 9 }), false);
  assert.equal(player.act({ k: "s", n: -1 }), false);
  assert.equal(player.act({ k: "s", n: 1.5 }), false);
  assert.equal(player.act({ k: "s", n: "1" }), false);
});

check("shots too close together are refused, not punished", () => {
  const player = makePlayer(oracles, 18);
  startWave(player);
  const order = player.order();
  player.wait(300);
  assert.equal(player.act({ k: "s", n: order[0] }), true);
  player.wait(MIN_SHOT_GAP_MILLISECONDS - 1);
  assert.equal(player.act({ k: "s", n: order[1] }), false);
  assert.equal(player.session.state.phase, "active");
  player.wait(1);
  assert.equal(player.act({ k: "s", n: order[1] }), true);
});

check("action stamps: wrong shapes, going back in time and far futures are refused", () => {
  const player = makePlayer(oracles, 19);
  const state = player.session.state;
  assert.equal(oracles.validAction(state, { k: "go" }), false);
  assert.equal(oracles.validAction(state, { k: "go", t: 1.5 }), false);
  assert.equal(oracles.validAction(state, { k: "go", t: -1 }), false);
  assert.equal(oracles.validAction(state, { k: "go", t: 7200001 }), false);
  assert.equal(oracles.validAction(state, { k: "go", t: 5, extra: 1 }), false);
  assert.equal(oracles.validAction(state, { k: "nope", t: 5 }), false);
  assert.equal(oracles.validAction(state, null), false);
  assert.equal(oracles.validAction(state, 5), false);
  assert.equal(oracles.validAction(state, [1]), false);
  assert.equal(oracles.validAction(state, { k: "go", t: 5 }), true);
  player.wait(500);
  player.act({ k: "go" });
  assert.equal(oracles.validAction(player.session.state, { k: "r", t: 100 }), false);
});

check("apply never changes the state it is given", () => {
  const player = makePlayer(oracles, 20);
  clearWave(player);
  const frozen = JSON.stringify(player.session.state);
  const state = player.session.state;
  const next = oracles.apply(state, { k: "go", t: state.phaseAt + BREAK_MILLISECONDS });
  assert.notEqual(next, state);
  assert.equal(JSON.stringify(state), frozen);
});

check("undo is not allowed", () => {
  const player = makePlayer(oracles, 21);
  player.act({ k: "go" });
  assert.equal(player.session.undo(), false);
});

check("practice: a mistake marks the player and replays the same order", () => {
  const player = makePlayer(oraclesPractice, 22);
  clearWave(player);
  startWave(player);
  const order = player.order().slice();
  const wrong = [0, 1, 2, 3, 4, 5, 6].find((spot) => { return spot !== order[0] && order.includes(spot); });
  player.wait(200);
  assert.equal(player.act({ k: "s", n: wrong }), true);
  const state = player.session.state;
  assert.equal(player.session.over, false);
  assert.equal(state.phase, "intro");
  assert.equal(state.wave, 1);
  assert.equal(state.marks, 1);
  assert.equal(state.fails[1], 1);
  assert.equal(state.hits, 0);
  assert.equal(state.isAutoStart, true);
  assert.deepEqual(player.order(), order);
  assert.equal(autoAction(state, state.phaseAt + CLEANSE_MILLISECONDS - 1), null);
  assert.ok(autoAction(state, state.phaseAt + CLEANSE_MILLISECONDS));
  assert.equal(oracleStatus(state, 0).waitEndsAt, state.phaseAt + CLEANSE_MILLISECONDS);
  startWave(player);
  assert.deepEqual(previewSchedule(player.session.state).flashes.slice(0, 4).map((flash) => { return flash.spot; }), order);
});

check("practice: a timeout also marks, and a fail on wave one needs the cleanse before go", () => {
  const player = makePlayer(oraclesPractice, 23);
  startWave(player);
  player.wait(WINDOW_MILLISECONDS + 1);
  const state = player.session.state;
  assert.equal(state.phase, "intro");
  assert.equal(state.wave, 0);
  assert.equal(state.marks, 1);
  assert.equal(autoAction(state, state.phaseAt), null);
  assert.equal(player.act({ k: "go" }), false);
});

check("practice: a full run with two marks scores less than a clean one, and both judge fine", () => {
  const clean = makePlayer(oraclesPractice, 24);
  perfectRun(clean);
  const cleanVerdict = serverJudge(oraclesPractice, clean);
  assert.ok(cleanVerdict.result.turns.every((turn) => { return turn.base === 1000; }));
  const messy = makePlayer(oraclesPractice, 24);
  clearWave(messy);
  startWave(messy);
  messy.wait(300);
  messy.act({ k: "s", n: messy.order().find((spot) => { return spot !== messy.order()[0]; }) });
  startWave(messy);
  messy.wait(300);
  messy.act({ k: "s", n: messy.order().find((spot) => { return spot !== messy.order()[0]; }) });
  clearWave(messy);
  clearWave(messy);
  clearWave(messy);
  clearWave(messy);
  assert.equal(messy.session.over, true);
  assert.equal(messy.session.state.marks, 2);
  const messyVerdict = serverJudge(oraclesPractice, messy);
  assert.equal(messyVerdict.result.turns[1].base, 500);
  assert.equal(messyVerdict.result.turns[0].base, 1000);
  assert.ok(messyVerdict.result.score < cleanVerdict.result.score);
  checkOraclesRun(oraclesPractice, messyVerdict.traceResult);
});

check("practice: many marks never take a cleared wave below 250", () => {
  const state = { mode: "practice", cleared: [true, false, false, false, false], fails: [9, 0, 0, 0, 0] };
  assert.equal(oraclesPractice.turnOutcome(state, 0).base, 250);
  assert.equal(oraclesPractice.turnOutcome(state, 1).base, 0);
});

check("practice: giving up ends the run; ranked cannot give up", () => {
  const practice = makePlayer(oraclesPractice, 25);
  clearWave(practice);
  assert.equal(practice.act({ k: "q" }), true);
  assert.equal(practice.session.over, true);
  assert.equal(practice.session.state.endReason, "quit");
  const verdict = serverJudge(oraclesPractice, practice);
  assert.equal(verdict.result.turns[0].base, 1000);
  const ranked = makePlayer(oracles, 25);
  assert.equal(ranked.act({ k: "q" }), false);
});

check("a different game's seed or mode is not mixed up", () => {
  const seed = seedFromNumber("OR", 3);
  const rankedState = setupState(oracles, seed, {});
  assert.equal(rankedState.mode, "ranked");
  assert.throws(() => { return setupState(oraclesPractice, seed, {}); });
});

check("describeAction gives short captions", () => {
  assert.equal(describeAction({ k: "s", n: 1, t: 5 }), "Shot L2");
  assert.equal(describeAction({ k: "s", n: 3, t: 5 }), "Shot M");
  assert.equal(describeAction({ k: "x", t: 5 }), "Out of time");
  assert.equal(describeAction({ k: "go", t: 5 }), "Wave starts");
  assert.equal(describeAction({ k: "r", t: 5 }), "Oracles appear");
  assert.equal(describeAction({ k: "q", t: 5 }), "Gave up");
  assert.equal(SPOTS.length, 7);
});

check("checkOraclesRun ignores other games and accepts honest logs", () => {
  const player = makePlayer(oracles, 26);
  perfectRun(player);
  const verdict = serverJudge(oracles, player);
  checkOraclesRun({ id: "timeline" }, { frames: [] });
  checkOraclesRun(oracles, verdict.traceResult);
});

// Rebuilds a log with a change to each entry and judges it, returning the
// error the server would send, or null when the server accepts it.
function judgeChanged(definition, player, change) {
  const log = player.session.finish().map((entry) => {
    return [entry[0], entry[1], { ...entry[2] }];
  });
  change(log);
  try {
    const verdict = judge(definition, player.seed, {}, log, player.box.now + 5000);
    checkOraclesRun(definition, verdict.traceResult);
    return null;
  } catch (error) {
    return error;
  }
}

check("server refuses stamps that disagree with the log's own times", () => {
  const player = makePlayer(oracles, 27);
  perfectRun(player);
  // A stamp later than the entry time.
  const later = judgeChanged(oracles, player, (log) => {
    const shot = log.findIndex((entry) => { return entry[2].k === "s"; });
    log[shot][0] = log[shot][2].t - 5;
  });
  assert.ok(later instanceof HttpError, "late stamp was accepted");
  // A stamp far earlier than the entry time: shift every entry 5 s later.
  const earlier = judgeChanged(oracles, player, (log) => {
    const shot = log.findIndex((entry) => { return entry[2].k === "s"; });
    log[shot][0] = log[shot][2].t + 1500;
    for (let index = shot + 1; index < log.length; index += 1) {
      log[index][0] = log[index][0] + 1500;
    }
  });
  assert.ok(earlier instanceof HttpError, "early stamp was accepted");
  assert.equal(earlier.status, 409);
  assert.equal(earlier.code, "stamp");
  // The untouched log is fine.
  assert.equal(judgeChanged(oracles, player, () => {}), null);
});

check("server refuses shots recorded together with stretched stamps", () => {
  const player = makePlayer(oracles, 28);
  startWave(player);
  const order = player.order();
  player.wait(300);
  player.act({ k: "s", n: order[0] });
  player.wait(200);
  player.act({ k: "s", n: order[1] });
  player.wait(200);
  player.act({ k: "s", n: order[2] });
  assert.equal(player.session.state.wave, 1);
  const log = player.session.finish();
  // An unfinished game cannot be judged, so check the trace directly.
  const honest = evaluate(oracles, player.seed, {}, log, { isStrict: true });
  assert.equal(checkStampedLog(honest.traceResult), null);
  // Squeeze the log times 10 ms apart while the stamps keep the full gap.
  const shotIndexes = [];
  log.forEach((entry, index) => {
    if (entry[2].k === "s") {
      shotIndexes.push(index);
    }
  });
  assert.equal(shotIndexes.length, 3);
  const squeezed = log.map((entry) => { return [entry[0], entry[1], { ...entry[2] }]; });
  squeezed[shotIndexes[1]][0] = squeezed[shotIndexes[0]][0] + 10;
  squeezed[shotIndexes[2]][0] = squeezed[shotIndexes[1]][0] + 10;
  squeezed[shotIndexes[2]][2].t = log[shotIndexes[2]][2].t;
  // Make the stamps fit under the squeezed entry times without breaking the gap rule.
  const base = squeezed[shotIndexes[0]][0];
  squeezed[shotIndexes[0]][2].t = base - 200;
  squeezed[shotIndexes[1]][2].t = base - 200 + MIN_SHOT_GAP_MILLISECONDS;
  squeezed[shotIndexes[2]][2].t = base - 200 + 2 * MIN_SHOT_GAP_MILLISECONDS;
  const trace = evaluate(oracles, player.seed, {}, squeezed, { isStrict: true });
  const problem = checkStampedLog(trace.traceResult);
  assert.ok(problem, "squeezed shots were accepted");
  assert.equal(problem.code, "too_fast");
  assert.throws(() => { return checkOraclesRun(oracles, trace.traceResult); }, HttpError);
});

check("server refuses a wave shot the instant the oracles appear", () => {
  const player = makePlayer(oracles, 30);
  startWave(player);
  const order = player.order();
  player.act({ k: "s", n: order[0] });
  player.wait(MIN_SHOT_GAP_MILLISECONDS);
  player.act({ k: "s", n: order[1] });
  player.wait(MIN_SHOT_GAP_MILLISECONDS);
  player.act({ k: "s", n: order[2] });
  const log = player.session.finish();
  const trace = evaluate(oracles, player.seed, {}, log, { isStrict: true });
  const problem = checkStampedLog(trace.traceResult);
  assert.ok(problem, "instant shots were accepted");
  assert.equal(problem.code, "too_fast");
});

check("the engine's own trace keeps one frame per move", () => {
  const player = makePlayer(oracles, 29);
  clearWave(player);
  const log = player.session.finish();
  const evaluated = evaluate(oracles, player.seed, {}, log, { isStrict: true });
  assert.equal(evaluated.traceResult.frames.length, log.length + 1);
  assert.equal(evaluated.summary.over, false);
});

// A whole ranked run on one seed, each wave's first shot `reaction` ms after the
// oracles appear and each later shot `gap` ms after the one before. Returns the
// judged score, or the error code when the judge refuses the log.
function scriptedRun(reaction, gap) {
  const player = makePlayer(oracles, 7);
  for (let wave = 0; wave < 5; wave += 1) {
    startWave(player);
    const order = player.order().slice();
    player.wait(reaction);
    for (let index = 0; index < order.length; index += 1) {
      if (index > 0) {
        player.wait(gap);
      }
      assert.equal(player.act({ k: "s", n: order[index] }), true);
    }
  }
  const log = player.session.finish();
  try {
    return judge(oracles, player.seed, {}, log, player.session.elapsed() + 500).result.score;
  } catch (error) {
    return error.code;
  }
}

check("server refuses a scripted run at reflexes no person has, and takes a very quick keyboard run", () => {
  assert.equal(scriptedRun(250, 120), "too_fast");
  assert.equal(scriptedRun(300, 150), "too_fast");
  const quick = scriptedRun(300, 200);
  assert.equal(typeof quick, "number");
  const steady = scriptedRun(500, 350);
  assert.ok(quick > steady);
});

console.log(`${passed} checks passed`);
