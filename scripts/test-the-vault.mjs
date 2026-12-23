// Checks The Vault's rules (main-site/js/games/the-vault*.js) and the server's clock
// check (main-site/api/_lib/verify-the-vault.js). Real GameSessions run with a fake
// clock the way the play page will run them. A pretend player that reads only what
// viewFor() gives it plays whole games, and the server's own replay checks the logs.
// Run: node scripts/test-the-vault.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { checkTheVaultRun } from "../main-site/api/_lib/verify-the-vault.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { HttpError } from "../main-site/api/_lib/http.js";
import { GAMES } from "../main-site/js/games/index.js";
import { cleanIntent, createCoopHost, viewKey } from "../main-site/js/play/coop-core.js";
import theVault, {
  advanceTo, autoAction, AUTO_START_MILLISECONDS, BREAK_MILLISECONDS, checkStampedLog, describeAction, DOWN_MILLISECONDS,
  ESSENCE_GROUND_MILLISECONDS, ESSENCE_STACKS, EYE_HITS, FIRST_EYE_SOLO_MILLISECONDS, FIRST_EYE_TEAM_MILLISECONDS, HINT_CODES,
  IDLE_DROP_MILLISECONDS, KNIGHT_HITS, KNIGHT_WALK_MILLISECONDS, MIN_SHOT_GAP_MILLISECONDS, NEXT_EYE_MILLISECONDS,
  ROUND_MILLISECONDS, SIT_OUT_MILLISECONDS, STAB_MILLISECONDS, STACK_MILLISECONDS, SYMBOL_IDS, SYMBOL_NAMES, viewFor, WALK_MILLISECONDS,
} from "../main-site/js/games/the-vault.js";
import { familyOf, fillThirdNeed, twinOf, workOutNeeds } from "../main-site/js/games/the-vault-symbols.js";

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
// A table to play on, and a player who reads only their view
// ---------------------------------------------------------------------------

// A session on a fake clock. context is {} alone, or { h, n } for a team.
function makeTable(seedNumber, context = {}) {
  const box = { now: 0 };
  const seed = seedFromNumber("TV", seedNumber);
  const session = new GameSession(theVault, seed, context, { clock: () => { return box.now; } });
  const table = {
    box,
    seed,
    context,
    session,
    // The state as it is now (walks ended, Eyes come), whatever was last logged.
    get state() { return advanceTo(session.state, box.now); },
    get round() { return table.state.fixed.rounds[Math.min(2, table.state.round)]; },
    view(seat = 0) {
      return viewFor(session.state, seat, box.now);
    },
    // Moves the clock on in steps, letting the game do what time makes due, as the page does.
    wait(milliseconds) {
      const end = box.now + milliseconds;
      while (box.now < end) {
        box.now = Math.min(end, box.now + 200);
        const due = autoAction(session.state, box.now);
        if (due !== null) {
          assert.equal(session.act(due), true, JSON.stringify(due));
        }
      }
    },
    act(action, seat = 0) {
      return session.act({ ...action, t: box.now, g: seat });
    },
    must(action, seat = 0) {
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
      table.wait(300);
    },
    refuse(action, seat = 0) {
      const before = session.log.length;
      assert.equal(table.act(action, seat), false, `${JSON.stringify(action)} was taken`);
      assert.equal(session.log.length, before);
    },
    goTo(place, seat = 0) {
      if (table.state.guardians[seat].at !== place) {
        table.must({ k: "move", p: place }, seat);
        table.wait(WALK_MILLISECONDS);
      }
    },
    // Reads every plate, ending with the first Eye at its doorway.
    readAll() {
      table.goTo(1);
      table.goTo(2);
      table.wait(FIRST_EYE_SOLO_MILLISECONDS);
    },
    // Goes to the Eye, beats it and picks the essence up (it may look at the state to be quick).
    fetchEssence(seat = 0) {
      table.wait(0);
      const eye = table.state.eye;
      assert.ok(eye !== null, "no Eye is up");
      table.goTo(eye.room, seat);
      while (table.state.eye !== null) {
        table.must({ k: "hit", n: 0 }, seat);
      }
      table.must({ k: "take" }, seat);
    },
    // Beats every knight on the way, standing at each room until it is clear.
    clearKnights() {
      for (let guard = 0; guard < 200; guard += 1) {
        const knights = table.state.knights;
        if (knights.length === 0) {
          return;
        }
        table.goTo(knights[0].room);
        if (!table.act({ k: "hit", n: knights[0].id })) {
          table.wait(200);
        }
        table.wait(300);
      }
      assert.fail("the knights never ended");
    },
    // A plate that needs (or does not need) what seat 0 carries and is not cleansed.
    plateFor(isRight) {
      const kind = table.state.guardians[0].kind;
      return table.round.needs.findIndex((need, plate) => {
        return (need === kind) === isRight && !table.state.cleansed[plate];
      });
    },
  };
  return table;
}

// A careful player who knows only what the view has shown them. Each call looks at the
// view and gives a move, or null to wait. `memory` is what they remember of this round.
function choosePlayerMove(view, memory) {
  if (view.phase === "intro") {
    if (view.t >= view.canStartAt) {
      return { k: "go" };
    }
    return null;
  }
  if (memory.round !== view.round) {
    memory.round = view.round;
    memory.locks = [null, null, null];
    memory.litAt = [null, null, null];
  }
  // When each place lit up on the radar, so the one that has waited longest goes first.
  memory.litAt = view.radar.map((isLit, place) => {
    if (!isLit) {
      return null;
    }
    if (memory.litAt[place] !== null) {
      return memory.litAt[place];
    }
    return view.t;
  });
  const at = view.place.at;
  if (view.lock !== null) {
    memory.locks[at] = { l: view.lock.left, m: view.lock.middle, r: view.lock.right };
  }
  if (view.lock === null) {
    return null;
  }
  const here = view.places[at];
  const middles = memory.locks.map((lock) => {
    if (lock === null) {
      return null;
    }
    return lock.m;
  });
  const needs = workOutNeeds(memory.locks, middles);
  const unmarked = needs.findIndex((need, plate) => { return need !== null && view.marks[plate] !== need; });
  if (here.knights.length > 0) {
    return { k: "hit", n: here.knights[0].id };
  }
  const stabbed = view.stabs.findIndex((time) => { return time !== null; });
  if (stabbed >= 0) {
    return { k: "move", p: stabbed };
  }
  if (view.carrying !== null) {
    const wanted = [at, 0, 1, 2].find((plate) => {
      return !view.cleansed[plate] && needs[plate] === view.carrying.kind;
    });
    if (wanted === at) {
      return { k: "use" };
    }
    return { k: "move", p: wanted };
  }
  const unread = memory.locks.indexOf(null);
  if (unread >= 0) {
    return { k: "move", p: unread };
  }
  if (unmarked >= 0) {
    return { k: "mark", p: unmarked, s: needs[unmarked] };
  }
  if (here.eye !== null) {
    return { k: "hit", n: 0 };
  }
  if (here.hasEssence) {
    return { k: "take" };
  }
  const threatened = [0, 1, 2].filter((place) => { return view.radar[place] && place !== at; });
  threatened.sort((first, second) => { return memory.litAt[first] - memory.litAt[second]; });
  if (threatened.length > 0) {
    return { k: "move", p: threatened[0] };
  }
  return null;
}

// Plays a whole run alone from the views: `pace` milliseconds of thought after each move,
// and a shot every `shotPace`. A guesser uses the essence on any plate it has not failed on.
function playAlone(seedNumber, pace, isGuessing = false, shotPace = 400) {
  const table = makeTable(seedNumber);
  const memory = { round: -1 };
  while (!table.session.over) {
    const view = table.view();
    let move = choosePlayerMove(view, memory);
    if (isGuessing && view.carrying !== null && move !== null && ["use", "move"].includes(move.k) && view.stabs.every((time) => { return time === null; })) {
      const at = view.place.at;
      const plate = [at, 0, 1, 2].find((place) => { return !view.cleansed[place] && view.blown[place] !== view.carrying.kind; });
      move = { k: "use" };
      if (plate !== at) {
        move = { k: "move", p: plate };
      }
    }
    if (move !== null) {
      assert.equal(table.act(move), true, JSON.stringify(move));
    }
    if (move !== null && move.k === "hit") {
      table.wait(shotPace);
    } else {
      table.wait(pace);
    }
    assert.ok(table.box.now < 600000, "the run never ended");
  }
  return table;
}

// Runs the engine's judge on a finished table as the finish endpoint would.
function scoreOf(table) {
  return judge(theVault, table.seed, table.context, table.session.log, table.box.now + 500);
}

// ---------------------------------------------------------------------------
// The lock
// ---------------------------------------------------------------------------

check("the definition is whole and its id and code are free", () => {
  assert.equal(theVault.id, "the-vault");
  assert.equal(theVault.code, "TV");
  assert.equal(theVault.title, "The Vault");
  for (const game of GAMES) {
    if (game.id !== "the-vault") {
      assert.notEqual(game.code, "TV");
    }
  }
  assert.equal(SYMBOL_NAMES.length, 16);
  assert.equal(new Set(SYMBOL_IDS).size, 16);
});

check("2,001 locks: one duplicate beside each plate's own symbol, two and one, never three the same", () => {
  const patterns = new Set();
  for (let number = 1; number <= 667; number += 1) {
    const state = setupState(theVault, seedFromNumber("TV", number), {});
    state.fixed.rounds.forEach((round, roundIndex) => {
      const middles = round.locks.map((lock) => { return lock.m; });
      const all = round.locks.flatMap((lock) => { return [lock.l, lock.m, lock.r]; });
      assert.equal(new Set(middles).size, 3);
      // Three middles, each shown once more beside another plate's, and three decoys: six symbols.
      assert.equal(new Set(all).size, 6);
      const owners = [];
      round.locks.forEach((lock, plate) => {
        const isLeft = middles.includes(lock.l);
        const isRight = middles.includes(lock.r);
        assert.notEqual(isLeft, isRight);
        let duplicate = lock.r;
        let decoy = lock.l;
        let need = "A";
        if (isLeft) {
          duplicate = lock.l;
          decoy = lock.r;
          need = "P";
        }
        assert.equal(round.needs[plate], need);
        assert.notEqual(duplicate, lock.m);
        owners.push(middles.indexOf(duplicate));
        if (roundIndex === 0) {
          assert.notEqual(familyOf(decoy), familyOf(duplicate));
        } else if (roundIndex === 1) {
          assert.equal(familyOf(decoy), familyOf(duplicate));
        } else {
          assert.equal(decoy, twinOf(duplicate));
        }
      });
      assert.equal(new Set(owners).size, 3);
      assert.equal(new Set(round.needs).size, 2);
      patterns.add(round.needs.join(""));
      assert.deepEqual(workOutNeeds(round.locks, middles), round.needs);
    });
  }
  assert.equal(patterns.size, 6);
});

check("two plates that need the same essence give the third away", () => {
  assert.deepEqual(fillThirdNeed(["P", null, "P"]), ["P", "A", "P"]);
  assert.deepEqual(fillThirdNeed(["A", "A", null]), ["A", "A", "P"]);
  assert.deepEqual(fillThirdNeed(["A", "P", null]), ["A", "P", null]);
});

check("the same seed gives the same game", () => {
  const seed = seedFromNumber("TV", 4242);
  assert.deepEqual(setupState(theVault, seed, {}), setupState(theVault, seed, {}));
  assert.notDeepEqual(setupState(theVault, seed, {}).fixed.rounds, setupState(theVault, seedFromNumber("TV", 4243), {}).fixed.rounds);
});

// ---------------------------------------------------------------------------
// Whole runs alone
// ---------------------------------------------------------------------------

check("a perfect run from the views alone: three beams, full bases, 3 to 6 minutes, and the judge agrees", () => {
  const table = playAlone(11, 600);
  assert.deepEqual(table.state.results.map((result) => { return [result.o, result.b]; }), [["won", 1000], ["won", 1000], ["won", 1000]]);
  const view = table.view();
  assert.equal(view.outcome, "won");
  assert.equal(view.beams, 3);
  const { result } = scoreOf(table);
  assert.equal(result.score, table.session.localResult().score);
  assert.deepEqual(result.turns.map((turn) => { return turn.base; }), [1000, 1000, 1000]);
  assert.doesNotThrow(() => { return checkTheVaultRun(theVault, scoreOf(table).traceResult); });
});

check("60 runs alone at a person's pace are all winnable", () => {
  const times = [];
  for (let number = 100; number < 160; number += 1) {
    const table = playAlone(number, 2000);
    assert.equal(table.view().outcome, "won", `seed ${number}`);
    times.push(table.box.now / 1000);
  }
  const middle = times.sort((first, second) => { return first - second; })[30];
  assert.ok(middle > 180 && middle < 360, `the middle run took ${middle} s`);
  console.log(`     (a steady run takes ${Math.round(times[0])} to ${Math.round(times[59])} s, ${Math.round(middle)} s in the middle)`);
});

check("guessing plates never pays: no full marks to count on, and well under a solver's score", () => {
  let guessed = 0;
  let solved = 0;
  let perfectRuns = 0;
  for (let number = 200; number < 230; number += 1) {
    const table = playAlone(number, 600, true);
    guessed += table.session.localResult().score;
    solved += playAlone(number, 600).session.localResult().score;
    if (table.state.results.every((result) => { return result !== null && result.b === 1000; })) {
      perfectRuns += 1;
    }
  }
  assert.ok(guessed < solved * 0.7, `guessing earned ${guessed} against ${solved}`);
  assert.ok(perfectRuns <= 4, `${perfectRuns} of 30 guessed runs were perfect`);
});

check("somebody slow on a phone can still win: 3 seconds before every move, a shot every 700 ms", () => {
  let wins = 0;
  for (let number = 400; number < 420; number += 1) {
    if (playAlone(number, 3000, false, 700).view().outcome === "won") {
      wins += 1;
    }
  }
  assert.ok(wins >= 18, `only ${wins} of 20`);
});

check("a log replays to the very same state, frame by frame", () => {
  const table = playAlone(77, 700);
  const first = evaluate(theVault, table.seed, {}, table.session.log);
  const second = evaluate(theVault, table.seed, {}, JSON.parse(JSON.stringify(table.session.log)));
  assert.deepEqual(first, second);
  assert.deepEqual(first.traceResult.path[first.traceResult.path.length - 1].state, table.session.state);
});

check("how often the page looks at the clock changes nothing", () => {
  const table = makeTable(5);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  const start = table.state;
  let stepped = start;
  for (let time = table.box.now; time <= table.box.now + 12000; time += 37) {
    stepped = advanceTo(stepped, time);
  }
  assert.deepEqual(advanceTo(start, stepped.t), stepped);
});

check("moves never change the state they are given", () => {
  const table = makeTable(6);
  table.must({ k: "go" });
  const before = JSON.stringify(table.state);
  const action = { k: "move", p: 1, t: table.box.now, g: 0 };
  assert.equal(theVault.validAction(table.state, action), true);
  theVault.apply(table.state, action);
  viewFor(table.state, 0, table.box.now + 9000);
  assert.equal(JSON.stringify(table.state), before);
});

// ---------------------------------------------------------------------------
// The flow of a round
// ---------------------------------------------------------------------------

check("alone, the first Eye waits until all three plates are read", () => {
  const table = makeTable(8);
  table.must({ k: "go" });
  table.wait(30000);
  assert.equal(table.state.eye, null);
  assert.deepEqual(table.view().radar, [false, false, false]);
  table.readAll();
  assert.equal(table.view().radar.filter(Boolean).length, 1);
});

check("the essence is a mystery until it is picked up, then the room seals, the next opens and knights set off", () => {
  const table = makeTable(9);
  table.must({ k: "go" });
  table.readAll();
  const room = table.state.eye.room;
  table.goTo(room);
  for (let shot = 0; shot < EYE_HITS.solo; shot += 1) {
    table.must({ k: "hit", n: 0 });
  }
  const before = table.view();
  assert.equal(before.places[room].hasEssence, true);
  assert.equal(before.places[room].isOpen, true);
  assert.ok(!JSON.stringify(before).includes("kind"));
  table.must({ k: "take" });
  const after = table.view();
  assert.ok(["P", "A"].includes(after.carrying.kind));
  assert.equal(after.places[room].isOpen, false);
  assert.equal(table.state.knights.length, 1);
});

check("one, two, then three knights, from different rooms, and rooms open one way round", () => {
  const table = makeTable(10);
  table.must({ k: "go" });
  table.readAll();
  const rooms = [];
  for (let count = 1; count <= 3; count += 1) {
    rooms.push(table.state.eye.room);
    table.fetchEssence();
    assert.equal(table.state.knights.length, count);
    assert.equal(new Set(table.state.knights.map((knight) => { return knight.room; })).size, count);
    table.clearKnights();
    table.goTo(table.plateFor(true));
    table.must({ k: "use" });
    if (count < 3) {
      table.wait(NEXT_EYE_MILLISECONDS);
    }
  }
  assert.equal(new Set(rooms).size, 3);
  assert.equal(table.state.results[0].b, 1000);
  assert.equal(table.state.phase, "intro");
  assert.equal(table.state.round, 1);
  assert.equal(table.view().beams, 1);
});

check("the next round starts by hand after a breath, or by itself", () => {
  const winRoundOne = () => {
    const table = makeTable(10);
    table.must({ k: "go" });
    table.readAll();
    for (let count = 1; count <= 3; count += 1) {
      table.fetchEssence();
      table.clearKnights();
      table.goTo(table.plateFor(true));
      assert.equal(table.act({ k: "use" }), true);
      if (count < 3) {
        table.wait(NEXT_EYE_MILLISECONDS + 100);
      }
    }
    return table;
  };
  const table = winRoundOne();
  table.wait(BREAK_MILLISECONDS - 100);
  table.refuse({ k: "go" });
  table.wait(100);
  table.must({ k: "go" });
  assert.equal(table.state.phase, "play");
  assert.equal(table.view().place.at, 0);
  const left = winRoundOne();
  left.wait(AUTO_START_MILLISECONDS + 200);
  assert.equal(left.state.phase, "play");
  assert.equal(left.state.round, 1);
});

check("alone you may cleanse again and again in a round; in a team a runner who cleansed sits out", () => {
  const table = makeTable(10);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  table.clearKnights();
  table.goTo(table.plateFor(true));
  table.must({ k: "use" });
  assert.equal(table.view().canCarry, true);
  const team = makeTable(10, { h: 3, n: ["Ana", "Zavala", "Drifter"] });
  team.must({ k: "go" });
  team.wait(FIRST_EYE_TEAM_MILLISECONDS);
  team.fetchEssence(0);
  team.goTo(team.plateFor(true));
  team.must({ k: "use" });
  assert.equal(team.view(0).canCarry, false);
  for (const knight of team.state.knights.slice()) {
    team.goTo(knight.room, 2);
    for (let shot = 0; shot < KNIGHT_HITS.team; shot += 1) {
      team.must({ k: "hit", n: knight.id }, 2);
    }
  }
  team.wait(1000);
  const room = advanceTo(team.state, team.box.now).eye.room;
  team.goTo(room, 0);
  for (let shot = 0; shot < EYE_HITS.team; shot += 1) {
    team.must({ k: "hit", n: 0 }, 0);
  }
  team.refuse({ k: "take" }, 0);
  // Once it has lain there long enough anybody may take it, even someone who sat out.
  const lying = team.state;
  const freeAt = lying.essence.goneAt - ESSENCE_GROUND_MILLISECONDS + SIT_OUT_MILLISECONDS;
  assert.equal(theVault.validAction(lying, { k: "take", t: freeAt - 1, g: 0 }), false);
  assert.equal(theVault.validAction(lying, { k: "take", t: freeAt, g: 0 }), true);
  team.goTo(room, 1);
  team.must({ k: "take" }, 1);
  assert.equal(team.view(1).canCarry, false, "nor while carrying");
});

check("in a team, a runner who does nothing drops the essence for the others, with its kind and no new knights", () => {
  const team = makeTable(10, { h: 2, n: ["Ana", "Zavala"] });
  team.must({ k: "go" });
  team.wait(FIRST_EYE_TEAM_MILLISECONDS);
  team.fetchEssence(0);
  const kind = team.state.guardians[0].kind;
  const place = team.state.guardians[0].at;
  const pickups = team.state.pickups;
  const lastMoveAt = team.state.lastMoveAt[0];
  assert.equal(team.view(0).carrying.dropsAt, lastMoveAt + IDLE_DROP_MILLISECONDS);
  assert.equal(team.view(0).isEssenceDropped, false);
  assert.equal(advanceTo(team.state, lastMoveAt + IDLE_DROP_MILLISECONDS - 1).guardians[0].kind, kind);
  const dropped = advanceTo(team.state, lastMoveAt + IDLE_DROP_MILLISECONDS);
  assert.equal(dropped.guardians[0].kind, null);
  assert.equal(dropped.guardians[0].backAt, null, "nobody goes down for it");
  assert.equal(dropped.lostCount, 0);
  assert.deepEqual([dropped.essence.room, dropped.essence.kind], [place, kind]);
  const view = viewFor(dropped, 1, dropped.t);
  assert.deepEqual([view.essenceAt, view.isEssenceDropped, view.canCarry], [place, true, true]);
  assert.equal(JSON.stringify(view).includes('"kind"'), false, "nobody's told which one it is");
  assert.equal(viewFor(dropped, 0, dropped.t).canCarry, false, "whoever dropped it waits");
  const taker = structuredClone(dropped);
  taker.guardians[1].at = place;
  taker.guardians[1].to = null;
  taker.guardians[1].arriveAt = null;
  taker.guardians[1].hasCleansed = true;
  const taken = theVault.apply(taker, { k: "take", t: dropped.t + 100, g: 1 });
  assert.equal(taken.guardians[1].kind, kind);
  assert.equal(taken.pickups, pickups);
  assert.equal(taken.knights.length, dropped.knights.length);
  // Any move at all keeps it in your hands, and alone nobody drops it.
  team.wait(5000);
  team.must({ k: "mark", p: 0, s: "P" }, 0);
  assert.ok(team.view(0).carrying.dropsAt > lastMoveAt + IDLE_DROP_MILLISECONDS);
  const table = makeTable(10);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  assert.equal(table.view().carrying.dropsAt, null);
});

check("one player can win every round with a friend who takes the essence and freezes, and another who stands still", () => {
  for (let seedNumber = 40; seedNumber < 46; seedNumber += 1) {
    const team = makeTable(seedNumber, { h: 3, n: ["Ana", "Zavala", "Drifter"] });
    team.must({ k: "go" });
    let frozenRound = -1;
    while (team.state.phase !== "done" && team.box.now < 900000) {
      const state = team.state;
      const guardian = state.guardians[0];
      const here = guardian.at;
      const round = state.fixed.rounds[Math.min(2, state.round)];
      const stand = state.phase === "play" && guardian.to === null && guardian.backAt === null;
      const other = state.guardians[1];
      if (state.phase === "play" && frozenRound !== state.round && state.essence !== null && other.to === null) {
        let move = { k: "take" };
        if (other.at !== state.essence.room) {
          move = { k: "move", p: state.essence.room };
        }
        if (team.act(move, 1) && move.k === "take") {
          frozenRound = state.round;
        }
      } else if (stand) {
        const knight = state.knights.find((one) => { return one.spawnAt <= state.t; });
        const wanted = [here, 0, 1, 2].find((plate) => { return round.needs[plate] === guardian.kind && !state.cleansed[plate]; });
        const place = [knight?.room, state.eye?.room, state.essence?.room].find((one) => { return one !== undefined; });
        if (knight?.room === here) {
          team.act({ k: "hit", n: knight.id });
        } else if (guardian.kind !== null) {
          if (!team.act({ k: "move", p: wanted })) {
            team.act({ k: "use" });
          }
        } else if (state.eye?.room === here) {
          team.act({ k: "hit", n: 0 });
        } else if (state.essence?.room === here && team.act({ k: "take" })) {
          team.wait(300);
        } else if (place !== undefined) {
          team.act({ k: "move", p: place });
        }
      }
      team.wait(400);
    }
    assert.deepEqual(team.state.results.map((result) => { return result.o; }), ["won", "won", "won"], `seed ${seedNumber}`);
  }
});

// ---------------------------------------------------------------------------
// Every kind of mistake
// ---------------------------------------------------------------------------

check("a wrong plate blows up: you go down, the essence is gone, 400 comes off and another Eye comes", () => {
  const table = makeTable(12);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  table.clearKnights();
  const kind = table.state.guardians[0].kind;
  const plate = table.plateFor(false);
  table.goTo(plate);
  table.must({ k: "use" });
  const view = table.view();
  assert.equal(view.carrying, null);
  assert.equal(view.wrongCount, 1);
  assert.equal(view.blown[plate], kind);
  assert.equal(view.lock, null);
  assert.deepEqual(view.places, [null, null, null]);
  assert.equal(view.hint, "getUp");
  table.refuse({ k: "move", p: (plate + 1) % 3 });
  table.wait(DOWN_MILLISECONDS);
  assert.notEqual(table.view().lock, null);
  for (let count = 0; count < 3; count += 1) {
    table.fetchEssence();
    table.clearKnights();
    table.goTo(table.plateFor(true));
    table.must({ k: "use" });
    if (count < 2) {
      table.wait(NEXT_EYE_MILLISECONDS);
    }
  }
  assert.equal(table.state.results[0].b, 600);
});

check("in a team the blast takes anyone standing there too, and coming back clears the sit out", () => {
  const table = makeTable(12, { h: 3, n: [] });
  table.must({ k: "go" });
  table.wait(FIRST_EYE_TEAM_MILLISECONDS);
  table.fetchEssence(0);
  const plate = table.plateFor(false);
  table.goTo(plate, 0);
  table.must({ k: "use" });
  const down = table.state.guardians.map((guardian) => { return guardian.backAt !== null; });
  assert.equal(down[0], true);
  assert.equal(down[plate], true, "the guardian of that plate stood there");
  const other = [1, 2].find((seat) => { return seat !== plate; });
  if (other !== undefined) {
    assert.equal(down[other], false);
  }
});

check("an essence held to ten stacks kills its runner and costs 100", () => {
  const table = makeTable(13);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  const diesAt = table.view().carrying.diesAt;
  assert.equal(diesAt - table.view().carrying.pickedAt, ESSENCE_STACKS * STACK_MILLISECONDS[0]);
  table.clearKnights();
  table.wait(diesAt - table.box.now - 10);
  assert.notEqual(table.view().carrying, null);
  table.wait(10);
  assert.equal(table.view().carrying, null);
  assert.equal(table.view().lostCount, 1);
  assert.notEqual(table.view().place.backAt, null);
});

check("an essence left on the ground fades after 45 seconds and an Eye comes back to the same room", () => {
  const table = makeTable(13);
  table.must({ k: "go" });
  table.readAll();
  const room = table.state.eye.room;
  table.goTo(room);
  for (let shot = 0; shot < EYE_HITS.solo; shot += 1) {
    table.must({ k: "hit", n: 0 });
  }
  table.wait(ESSENCE_GROUND_MILLISECONDS);
  table.refuse({ k: "take" });
  assert.equal(table.view().lostCount, 1);
  table.wait(NEXT_EYE_MILLISECONDS);
  assert.equal(table.state.eye.room, room);
});

check("a knight's stab can be stopped for 50 points, or it wipes the team to the millisecond", () => {
  const begin = () => {
    const table = makeTable(14);
    table.must({ k: "go" });
    table.readAll();
    table.fetchEssence();
    return table;
  };
  const saved = begin();
  const knight = saved.state.knights[0];
  assert.equal(knight.arriveAt - knight.spawnAt, KNIGHT_WALK_MILLISECONDS[0]);
  saved.wait(knight.arriveAt - saved.box.now);
  assert.equal(saved.view().stabs[knight.room], knight.wipeAt);
  assert.equal(saved.view().hint, "stopStab");
  saved.clearKnights();
  assert.deepEqual(saved.view().stabs, [null, null, null]);
  assert.equal(saved.view().stabCount, 1);
  const lost = begin();
  assert.equal(knight.wipeAt - knight.arriveAt, STAB_MILLISECONDS[0]);
  assert.equal(advanceTo(lost.state, knight.wipeAt - 1).phase, "play");
  lost.wait(knight.wipeAt - lost.box.now);
  assert.equal(lost.session.over, true);
  assert.equal(lost.view().outcome, "wipe");
  assert.equal(lost.view().wipeReason, "stab");
  assert.equal(lost.state.results[0].b, 0);
  assert.equal(scoreOf(lost).result.turns[1].base, 0);
});

check("the three minute clock wipes the team, and plates cleansed still earn a little", () => {
  const table = makeTable(15);
  table.must({ k: "go" });
  table.readAll();
  table.fetchEssence();
  table.clearKnights();
  table.goTo(table.plateFor(true));
  table.must({ k: "use" });
  assert.equal(advanceTo(table.state, ROUND_MILLISECONDS - 1).phase, "play");
  table.wait(ROUND_MILLISECONDS);
  assert.equal(table.session.over, true);
  assert.equal(table.view().wipeReason, "timer");
  assert.equal(table.state.results[0].b, 100);
  assert.equal(table.session.log[table.session.log.length - 1][2].k, "w");
  assert.equal(scoreOf(table).result.turns[0].base, 100);
});

check("moves that make no sense are refused", () => {
  const table = makeTable(16);
  table.refuse({ k: "move", p: 1 });
  table.must({ k: "go" });
  table.refuse({ k: "go" });
  table.refuse({ k: "w" });
  table.refuse({ k: "bot", h: 0 });
  table.refuse({ k: "call", n: 3 });
  table.refuse({ k: "take" });
  table.refuse({ k: "use" });
  table.refuse({ k: "hit", n: 0 });
  table.refuse({ k: "hit", n: 1 });
  table.refuse({ k: "move", p: 0 });
  table.refuse({ k: "move", p: 3 });
  table.refuse({ k: "move", p: "1" });
  table.refuse({ k: "move" });
  table.refuse({ k: "move", p: 1, x: 1 });
  table.refuse({ k: "mark", p: 1, s: "Q" });
  table.refuse({ k: "mark", p: 1, s: "N" });
  table.refuse({ k: "constructor" });
  table.refuse({ k: "move", p: 1 }, 1);
  for (const value of [null, [], "go", 4, {}]) {
    assert.equal(theVault.validAction(table.state, value), false);
  }
  assert.equal(theVault.validAction(table.state, { k: "move", p: 1, g: 0, t: 0 }), false, "back in time");
  assert.equal(theVault.validAction(table.state, { k: "move", p: 1, g: 0, t: 500.5 }), false);
  table.must({ k: "mark", p: 1, s: "P" });
  table.must({ k: "mark", p: 1, s: "N" });
  table.must({ k: "move", p: 1 });
  table.refuse({ k: "move", p: 2 });
  assert.equal(table.view().lock, null, "nothing to read on the run");
});

check("shots have a smallest gap, and a double press costs nothing", () => {
  const table = makeTable(17);
  table.must({ k: "go" });
  table.readAll();
  table.goTo(table.state.eye.room);
  assert.equal(table.act({ k: "hit", n: 0 }), true);
  table.wait(MIN_SHOT_GAP_MILLISECONDS - 10);
  table.refuse({ k: "hit", n: 0 });
  table.wait(10);
  table.must({ k: "hit", n: 0 });
  table.must({ k: "move", p: (table.state.guardians[0].at + 1) % 3 });
});

check("huge, deep and odd values are refused without a crash, and applying them changes nothing", () => {
  const table = makeTable(18);
  table.must({ k: "go" });
  let deep = [];
  for (let level = 0; level < 20000; level += 1) {
    deep = [deep];
  }
  const now = table.box.now;
  const base = { k: "move", p: 1, t: now, g: 0 };
  const bad = [
    { ...base, p: deep }, { ...base, p: 1n }, { ...base, p: 1e300 }, { ...base, p: -1 }, { ...base, p: NaN }, { ...base, p: {} },
    { ...base, p: "1".repeat(100000) }, { ...base, g: -1 }, { ...base, g: 1e9 }, { ...base, g: "0" }, { ...base, g: null },
    { ...base, t: Infinity }, { ...base, t: NaN }, { ...base, t: -5 }, { ...base, t: "9" }, { ...base, t: 7200001 }, { ...base, t: 1n },
    { k: "hit", n: 1e300, t: now, g: 0 }, { k: "mark", p: 0, s: ["P"], t: now, g: 0 }, { k: "toString", t: now, g: 0 },
    { k: "__proto__", t: now, g: 0 }, null, undefined, 7, "go",
  ];
  bad.forEach((action, index) => {
    assert.equal(theVault.validAction(table.session.state, action), false, `value ${index}`);
    assert.equal(theVault.apply(table.session.state, action), table.session.state, `value ${index}`);
  });
  for (const context of [null, [], "x", { h: 1e9 }, { h: -4, n: "Ana" }, { h: 2, n: [null, {}] }, { h: 2.5 }]) {
    const state = setupState(theVault, table.seed, context);
    assert.ok(state.fixed.seatCount === 1 || state.fixed.seatCount === 3);
    assert.equal(state.fixed.names.length, state.fixed.seatCount);
  }
});

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

// Every key anywhere in a value.
function keysIn(value, found = new Set()) {
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (!Array.isArray(value)) {
        found.add(key);
      }
      keysIn(entry, found);
    }
  }
  return found;
}

// A copy of a state with everything a seat could not know changed: the locks of plates it
// is not standing on, the needs, what comes next, and what a teammate carries.
function scramble(state, seat) {
  const copy = JSON.parse(JSON.stringify(state));
  const round = copy.fixed.rounds[Math.min(2, copy.round)];
  const guardian = copy.guardians[seat];
  round.needs = ["A", "A", "P"];
  round.locks = round.locks.map((lock, plate) => {
    if (plate === guardian.at && guardian.to === null && guardian.backAt === null) {
      return lock;
    }
    return { l: 0, m: 1, r: 2 };
  });
  round.picks = round.picks.map((pick) => { return 5 - pick; });
  round.knightRooms = round.knightRooms.map((rooms) => { return rooms.slice().reverse(); });
  copy.fixed.botSeed = 1;
  copy.fixed.rounds = copy.fixed.rounds.map((other, index) => {
    if (index === Math.min(2, copy.round)) {
      return round;
    }
    return { locks: [], needs: [], picks: [], knightRooms: [] };
  });
  copy.guardians.forEach((other, index) => {
    if (index !== seat && other.kind === "P") {
      other.kind = "A";
    } else if (index !== seat && other.kind === "A") {
      other.kind = "P";
    }
  });
  copy.knights = copy.knights.filter((knight) => { return knight.spawnAt <= copy.t; });
  return copy;
}

check("a view never changes when something hidden does, for every seat, all through bot games", () => {
  let looks = 0;
  for (let number = 300; number < 306; number += 1) {
    const table = makeTable(number, { h: 1, n: ["Ana"] });
    table.must({ k: "go" });
    while (!table.session.over && table.box.now < 400000) {
      table.wait(700);
      const now = advanceTo(table.state, table.box.now);
      if (now.phase === "play") {
        for (let seat = 0; seat < 3; seat += 1) {
          assert.deepEqual(viewFor(scramble(now, seat), seat, now.t), viewFor(now, seat, now.t));
          looks += 1;
        }
      }
    }
  }
  assert.ok(looks > 1000, `only ${looks} looks`);
});

check("a view holds no seed, needs or picks, stays small, and only shows the lock you stand at", () => {
  const table = makeTable(21, { h: 3, n: ["Ana", "Zavala", "Drifter"] });
  assert.equal(table.view(0).lock, null, "nothing before the round starts");
  table.must({ k: "go" });
  const hidden = ["needs", "locks", "seed", "botSeed", "picks", "knightRooms", "firstRoom", "roomStep", "seen", "fixed", "eyeDueAt"];
  for (let seat = 0; seat < 3; seat += 1) {
    const view = table.view(seat);
    const keys = keysIn(view);
    for (const key of hidden) {
      assert.ok(!keys.has(key), key);
    }
    assert.ok(JSON.stringify(view).length < 4000);
    const lock = table.round.locks[seat];
    assert.deepEqual(view.lock, { left: lock.l, middle: lock.m, right: lock.r });
    assert.equal(view.answers, null);
    assert.deepEqual(view.places.map((place) => { return place !== null; }), [0, 1, 2].map((place) => { return place === seat; }));
    assert.deepEqual(JSON.parse(JSON.stringify(view)), view);
    assert.equal(viewKey(view), viewKey(viewFor(table.state, seat, table.box.now + 500)), "nothing but t moves with the clock");
  }
});

check("every hint is on the list and teammates see that you carry, not what", () => {
  const table = makeTable(22, { h: 3, n: [] });
  table.must({ k: "go" });
  table.wait(FIRST_EYE_TEAM_MILLISECONDS);
  table.fetchEssence(0);
  assert.equal(table.view(1).guardians[0].isCarrying, true);
  assert.equal(table.view(1).carrying, null);
  assert.ok(!JSON.stringify(table.view(1)).includes("\"kind\""));
  for (const seat of [0, 1, 2]) {
    assert.ok(HINT_CODES.includes(table.view(seat).hint));
  }
});

check("the answers are only shown once the run is over", () => {
  const table = makeTable(23);
  table.must({ k: "go" });
  table.wait(1000);
  assert.equal(table.view().answers, null);
  table.wait(ROUND_MILLISECONDS);
  assert.deepEqual(table.view().answers.map((answer) => { return answer.need; }), table.state.fixed.rounds[0].needs);
});

// ---------------------------------------------------------------------------
// Co-op
// ---------------------------------------------------------------------------

check("a party's context: names in, names out of a shared link, bots in the empty seats", () => {
  const context = theVault.coop.contextFor(["Ana", "Zavala"]);
  assert.deepEqual(context, { h: 2, n: ["Ana", "Zavala"] });
  assert.deepEqual(theVault.coop.sharedContext(context), { h: 2 });
  const table = makeTable(24, context);
  assert.deepEqual(table.view().guardians.map((guardian) => { return guardian.isHuman; }), [true, true, false]);
  const shared = setupState(theVault, table.seed, { h: 2 });
  assert.equal(shared.fixed.names[0], "Guardian 1");
  assert.deepEqual(shared.fixed.rounds, table.state.fixed.rounds);
  for (const kind of theVault.coop.allowedKinds) {
    assert.ok(!["w", "bot"].includes(kind));
  }
  assert.deepEqual(cleanIntent({ k: "mark", p: 1, s: "P", t: 5, g: 2 }), { k: "mark", p: 1, s: "P" });
});

check("the real co-op host plays it: each guest gets their own lock, and a leaver becomes a bot", () => {
  const table = makeTable(25, { h: 3, n: ["Ana", "Zavala", "Drifter"] });
  const views = {};
  const host = createCoopHost({
    definition: theVault,
    session: table.session,
    players: [{ pid: "a", name: "Ana", host: true }, { pid: "b", name: "Zavala" }, { pid: "c", name: "Drifter" }],
    me: "a",
    tag: "decoy",
    autoAction,
    now: () => { return table.box.now; },
    sendToPlayer(pid, message) {
      if (message.kind === "view") {
        views[pid] = message.view;
      }
    },
    broadcast() {},
  });
  assert.equal(host.localIntent({ k: "go" }), true);
  table.box.now += 300;
  assert.equal(host.onMessage("b", { kind: "intent", seed: "decoy", action: { k: "call", n: table.round.locks[1].m } }), true);
  host.tick();
  assert.equal(views.b.you, 1);
  assert.equal(views.b.lock.middle, table.round.locks[1].m);
  assert.equal(views.c.lock.middle, table.round.locks[2].m);
  assert.equal(views.c.calls[0].symbol, table.round.locks[1].m);
  assert.equal(host.onMessage("b", { kind: "intent", seed: "decoy", action: { k: "bot", h: 0 } }), false);
  assert.equal(host.playerLeft("c"), 2);
  assert.deepEqual(table.state.humans, [0, 1]);
  host.destroy();
});

// Plays a team game with nobody pressing anything. isEmpty hands every seat to a bot first.
function playBots(number, humanCount, isEmpty) {
  const table = makeTable(number, { h: humanCount });
  if (isEmpty) {
    table.must({ k: "go" });
    for (let seat = humanCount - 1; seat >= 0; seat -= 1) {
      table.must({ k: "bot", h: seat }, table.state.humans[0]);
    }
  } else {
    table.must({ k: "go" });
  }
  while (!table.session.over) {
    table.wait(200);
    assert.ok(table.box.now < 620000, `seed ${number} never ended`);
  }
  return table;
}

check("200 random seeds with bots alone: every game ends, replays the same and is almost always won cleanly", () => {
  let wins = 0;
  let longest = 0;
  for (let number = 1; number <= 200; number += 1) {
    const table = playBots(number * 7919, 1 + (number % 3), true);
    assert.deepEqual(table.state.humans, []);
    if (table.view().outcome === "won") {
      wins += 1;
      assert.equal(table.state.results.every((result) => { return result.x === 0; }), true, `seed ${number}: a bot guessed`);
    }
    longest = Math.max(longest, table.box.now);
    const again = evaluate(theVault, table.seed, table.context, table.session.log);
    assert.deepEqual(again.traceResult.path[again.traceResult.path.length - 1].state, table.session.state);
  }
  assert.ok(wins >= 196, `bots won ${wins} of 200`);
  console.log(`     (bots won ${wins} of 200, the longest took ${Math.round(longest / 1000)} s)`);
});

check("a person who does nothing can't block the team: after a wait, a bot runs again", () => {
  for (let number = 1; number <= 40; number += 1) {
    const table = playBots(number * 104729, 1, false);
    assert.equal(table.view().outcome, "won", `seed ${number}`);
    for (const result of table.state.results) {
      assert.equal(result.x + result.l, 0);
    }
  }
});

check("a team hears where essence lies and whose run it is, but not which kind", () => {
  const table = makeTable(41, { h: 1, n: ["Ana"] });
  table.must({ k: "go" });
  table.must({ k: "call", n: table.round.locks[0].m });
  const hints = new Set();
  while (table.state.round === 0) {
    table.wait(200);
    const view = table.view();
    const essence = table.state.essence;
    if (essence === null) {
      assert.equal(view.essenceAt, null);
    } else {
      assert.equal(view.essenceAt, essence.room);
      assert.ok(!JSON.stringify(view).includes("\"kind\""));
    }
    hints.add(view.hint);
  }
  assert.ok(hints.has("fetchEssence"), [...hints].join());
  assert.ok(hints.has("yourRun"), [...hints].join());
});

check("alone, the hint sends you to a place that shows red", () => {
  const table = makeTable(42);
  table.must({ k: "go" });
  table.readAll();
  const view = table.view();
  if (view.radar[view.place.at]) {
    table.goTo((view.place.at + 1) % 3);
  }
  assert.equal(table.view().hint, "goToRed");
});

check("bots believe a wrong call, but never cleanse the same wrong plate twice", () => {
  for (let number = 1; number <= 30; number += 1) {
    const table = makeTable(number, { h: 1 });
    table.must({ k: "go" });
    table.must({ k: "call", n: (table.round.locks[0].m + 5) % 16 });
    while (table.state.phase === "play" && table.state.round === 0) {
      table.wait(200);
    }
    const result = table.state.results[0];
    assert.ok(result.x <= 3, `seed ${number}: ${result.x} wrong plates`);
  }
});

// ---------------------------------------------------------------------------
// The server's check, and random play
// ---------------------------------------------------------------------------

check("the stamp check passes honest logs and catches the cheats", () => {
  const table = playAlone(31, 600);
  const traceOf = (log) => { return evaluate(theVault, table.seed, {}, log).traceResult; };
  const copyLog = () => { return JSON.parse(JSON.stringify(table.session.log)); };
  assert.equal(checkStampedLog(traceOf(table.session.log)), null);
  // Stamps ahead of the log's own clock: the moves claim time that had not passed.
  const early = copyLog();
  early[1][0] = early[1][2].t - 1;
  assert.equal(checkStampedLog(traceOf(early)).code, "stamp");
  // Every entry logged two seconds after its stamp.
  const late = copyLog().map((entry) => { return [entry[0] + 2000, entry[1], entry[2]]; });
  assert.equal(checkStampedLog(traceOf(late)).code, "stamp");
  // Only the round's start logged late, to shorten the round's time.
  const lateGo = copyLog();
  lateGo[0][0] = lateGo[0][2].t + 400;
  assert.equal(checkStampedLog(traceOf(lateGo)).code, "stamp");
  // Two moves recorded together under stamps that are spread out.
  const squeezed = copyLog();
  const index = squeezed.findIndex((entry, position) => { return position > 0 && entry[2].k === "hit" && squeezed[position - 1][2].k === "hit"; });
  squeezed[index - 1][0] = squeezed[index][0] - 10;
  assert.equal(checkStampedLog(traceOf(squeezed)).code, "too_fast");
  const shots = copyLog();
  shots[index - 1][0] = shots[index][0] - 100;
  assert.equal(checkStampedLog(traceOf(shots)).code, "too_fast");
  assert.throws(() => { checkTheVaultRun(theVault, traceOf(late)); }, (error) => {
    return error instanceof HttpError && error.status === 409 && error.code === "stamp";
  });
  assert.doesNotThrow(() => { checkTheVaultRun({ id: "verity" }, traceOf(late)); });
});

check("a co-op log is refused as a ranked run, and a changed log does not replay", () => {
  const team = playBots(3, 1, false);
  const trace = evaluate(theVault, team.seed, team.context, team.session.log).traceResult;
  assert.equal(checkStampedLog(trace).code, "coop");
  const table = playAlone(32, 600);
  const log = JSON.parse(JSON.stringify(table.session.log));
  const useIndex = log.findIndex((entry) => { return entry[2].k === "move"; });
  log.splice(useIndex, 1);
  assert.throws(() => { evaluate(theVault, table.seed, {}, log); });
  assert.throws(() => { judge(theVault, table.seed, {}, table.session.log, 1000); }, (error) => { return error.code === "clock"; });
});

check("150 runs of random presses never break the rules, and every one ends and replays", () => {
  let state = 12345;
  const draw = (limit) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * limit);
  };
  for (let number = 1; number <= 150; number += 1) {
    let context = {};
    if (number % 2 === 0) {
      context = { h: 1 + draw(3) };
    }
    const table = makeTable(number + 5000, context);
    const seats = table.state.humans.length;
    while (!table.session.over) {
      const kinds = ["go", "move", "move", "hit", "hit", "hit", "take", "use", "mark", "call"];
      const kind = kinds[draw(kinds.length)];
      const action = { k: kind };
      if (kind === "move" || kind === "mark") {
        action.p = draw(4);
      }
      if (kind === "mark") {
        action.s = ["P", "A", "N"][draw(3)];
      }
      if (kind === "hit" || kind === "call") {
        action.n = draw(6);
      }
      table.act(action, draw(seats));
      table.wait(100 + draw(500));
      const view = table.view(draw(table.state.fixed.seatCount));
      assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
      assert.ok(table.box.now < 700000);
    }
    for (const result of table.state.results) {
      if (result !== null) {
        assert.ok(result.b >= 0 && result.b <= 1000);
      }
    }
    assert.ok(evaluate(theVault, table.seed, context, table.session.log).result.score >= 0);
  }
});

check("every kind of move has a caption", () => {
  const captions = [
    { k: "go" }, { k: "w" }, { k: "bot", h: 1 }, { k: "move", p: 1 }, { k: "hit", n: 0 }, { k: "hit", n: 2 }, { k: "take" },
    { k: "use" }, { k: "mark", p: 0, s: "P" }, { k: "mark", p: 0, s: "A" }, { k: "mark", p: 0, s: "N" }, { k: "call", n: 8 },
  ].map((action) => { return describeAction(action); });
  assert.equal(new Set(captions).size, captions.length);
  for (const caption of captions) {
    assert.ok(!caption.includes("undefined") && caption !== "A move", caption);
  }
});

console.log(`${passed} checks passed`);
