// Checks the Crypt Security rules (main-site/js/games/crypt-security*.js) and the
// server's clock check (main-site/api/_lib/verify-crypt-security.js). Real
// GameSessions run with a fake clock, the way the play page will run them. The
// pretend players read only what viewFor() gives them.
// Run: node scripts/test-crypt-security.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkCryptSecurityRun } from "../main-site/api/_lib/verify-crypt-security.js";
import { createCoopHost } from "../main-site/js/play/coop-core.js";
import { AWAY_MILLISECONDS, AWAY_RUSH_MILLISECONDS } from "../main-site/js/games/crypt-security-ops.js";
import game, {
  advanceTo, autoAction, BASEMENT, BASEMENT_MILLISECONDS, BREAK_MILLISECONDS, checkStampedLog, DARK, describeAction, ESCAPE_MILLISECONDS,
  FIRE_MILLISECONDS, FIRE_STEP_MILLISECONDS, FUSE_GOALS, FUSE_HITS, HINT_CODES, LIGHT, LOOK_MILLISECONDS, MOVE_MILLISECONDS, SERVITOR_HITS,
  SHIELD_MILLISECONDS, SHOT_GAP_MILLISECONDS, viewFor, WINDOW_MILLISECONDS, WINDOW_PANELS, WRONG_FUSE_PAUSE_MILLISECONDS,
} from "../main-site/js/games/crypt-security.js";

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
// A table to play on: a session with a fake clock
// ---------------------------------------------------------------------------

function makeTable(seedNumber, context) {
  const box = { now: 0 };
  const session = new GameSession(game, seedFromNumber("CS", seedNumber), context, { clock: () => { return box.now; } });
  const table = {
    box,
    session,
    // The state brought up to now.
    current() {
      return advanceTo(session.state, box.now);
    },
    view(guardian) {
      return viewFor(session.state, guardian, box.now);
    },
    // Moves the clock on in the page's 200 ms steps, acting what autoAction gives.
    wait(milliseconds) {
      const target = box.now + milliseconds;
      while (box.now < target) {
        box.now = Math.min(target, box.now + 200);
        const auto = autoAction(session.state, box.now);
        if (auto !== null) {
          assert.equal(session.act(auto), true, "autoAction gave a move that was refused");
        }
      }
    },
    act(guardian, action) {
      return session.act({ ...action, t: box.now, g: guardian });
    },
    // A move that must be legal; `pause` passes after it.
    must(guardian, action, pause) {
      assert.equal(table.act(guardian, action), true, `${JSON.stringify(action)} was refused at ${box.now}`);
      table.wait(pause);
    },
    refuse(guardian, action) {
      const before = session.log.length;
      assert.equal(table.act(guardian, action), false, `${JSON.stringify(action)} was taken`);
      assert.equal(session.log.length, before);
      table.wait(100);
    },
    // Alone: goes to a place and waits until there.
    go(place) {
      if (table.view(0).place !== place) {
        table.must(0, { k: "move", p: place }, MOVE_MILLISECONDS);
      }
    },
  };
  return table;
}

// The right keypads of the cycle in play. Only for checks that need to be wrong on purpose.
function glowsOf(table) {
  return table.session.state.fixed.cycles[table.session.state.round].glows;
}

// Shoots the Hacker Vandal in a guardian's room until he drops the Scanner.
function dropVandal(table, guardian) {
  while (table.view(guardian).room.hasVandal) {
    table.must(guardian, { k: "vandal" }, SHOT_GAP_MILLISECONDS);
  }
}

// Alone: shoots every servitor there is.
function clearServitors(table) {
  for (const side of table.view(0).solo.servitorSides) {
    table.go(side);
    while (table.view(0).room.hasServitor) {
      table.must(0, { k: "serv" }, SHOT_GAP_MILLISECONDS);
    }
  }
}

// Alone: uses the terminal of a place, after any servitor that turns up on the way.
function useTerminal(table, place, action) {
  table.go(place);
  while (table.view(0).terminal.isBlocked) {
    clearServitors(table);
    table.go(place);
  }
  table.must(0, action, 200);
}

// Alone: finds the two glowing keypads of a room from the view alone.
function scanRoom(table) {
  const found = [];
  for (let windowNumber = 0; windowNumber < 4 && found.length < 2; windowNumber += 1) {
    table.must(0, { k: "look", n: windowNumber }, LOOK_MILLISECONDS + 500);
    found.push(...table.view(0).room.glows);
  }
  assert.equal(found.length, 2);
  return found;
}

// Alone: from the start of a cycle until the runner stands in the basement knowing all four.
function playScan(table) {
  const first = table.view(0).solo.vandalSide;
  const second = DARK + LIGHT - first;
  table.go(first);
  dropVandal(table, 0);
  const found = scanRoom(table);
  useTerminal(table, first, { k: "put" });
  useTerminal(table, second, { k: "get", a: "s" });
  found.push(...scanRoom(table));
  useTerminal(table, second, { k: "put" });
  table.go(BASEMENT);
  table.must(0, { k: "enter" }, 800);
  return found;
}

// Alone: shuts the cycle's fuses, reading each light below and shooting it upstairs.
function playFuses(table) {
  useTerminal(table, BASEMENT, { k: "put" });
  useTerminal(table, BASEMENT, { k: "get", a: "s" });
  while (table.view(0).phase === "fuses") {
    table.go(BASEMENT);
    const lit = table.view(0).basement.lights;
    assert.ok(Number.isInteger(lit));
    table.go(DARK + Math.floor(lit / 3));
    for (let shot = 0; shot < FUSE_HITS; shot += 1) {
      table.must(0, { k: "fire", n: lit }, SHOT_GAP_MILLISECONDS + 50);
    }
  }
}

// Alone: takes Operator upstairs and opens the door.
function playEscape(table) {
  useTerminal(table, DARK, { k: "get", a: "o" });
  table.must(0, { k: "free" }, 0);
}

// Alone: a whole clean cycle.
function playCycle(table) {
  for (const panel of playScan(table)) {
    table.must(0, { k: "shoot", n: panel }, 700);
  }
  playFuses(table);
  if (table.view(0).phase === "escape") {
    playEscape(table);
  }
}

function soloTable(seedNumber) {
  const table = makeTable(seedNumber, {});
  table.wait(400);
  table.must(0, { k: "go" }, 500);
  return table;
}

function playPerfectRun(seedNumber) {
  const table = soloTable(seedNumber);
  while (!table.session.over) {
    if (table.view(0).phase === "break") {
      table.wait(BREAK_MILLISECONDS);
    }
    playCycle(table);
  }
  return table;
}

// ---------------------------------------------------------------------------
// Setup and whole runs
// ---------------------------------------------------------------------------

check("setup: the same seed gives the same game, two keypads glow per side, every fuse comes once", () => {
  for (let number = 1; number <= 200; number += 1) {
    const state = setupState(game, seedFromNumber("CS", number), {});
    assert.deepEqual(state, setupState(game, seedFromNumber("CS", number), {}));
    assert.deepEqual(state.fixed.fuseOrder.slice().sort(), [0, 1, 2, 3, 4, 5]);
    assert.equal(state.fixed.cycles[0].vandalSide, DARK);
    state.fixed.cycles.forEach((cycle, round) => {
      assert.equal(new Set(cycle.glows).size, 4);
      assert.equal(cycle.glows.filter((panel) => { return panel < 5; }).length, 2);
      assert.equal(cycle.servitors.length, round);
    });
  }
  for (const side of [DARK, LIGHT]) {
    assert.equal(WINDOW_PANELS[side].flat().length, 5);
  }
  assert.notDeepEqual(setupState(game, seedFromNumber("CS", 1), {}).fixed, setupState(game, seedFromNumber("CS", 2), {}).fixed);
});

check("a perfect run from views alone: 1000 a cycle, all six fuses, accepted by the judge and the clock check", () => {
  for (const number of [3, 71, 1234, 88888]) {
    const table = playPerfectRun(number);
    assert.deepEqual(table.session.state.results.map((result) => { return [result.o, result.b]; }), [["won", 1000], ["won", 1000], ["won", 1000]]);
    assert.equal(table.session.state.shutCount, 6);
    const log = table.session.finish();
    const verdict = judge(game, table.session.seed, {}, log, table.box.now + 500);
    checkCryptSecurityRun(game, verdict.traceResult);
    assert.ok(verdict.result.score > 4500);
    assert.ok(log.length < 400);
    assert.ok(table.box.now > 60000 && table.box.now < 360000, `a run took ${table.box.now} ms`);
    if (number === 3) {
      console.log(`     ${log.length} log entries, ${Math.round(table.box.now / 1000)} s, score ${verdict.result.score}`);
    }
  }
});

check("replays: the same log gives the same state at every step", () => {
  const table = playPerfectRun(55);
  const log = table.session.finish();
  const first = evaluate(game, table.session.seed, {}, log, { isStrict: true });
  const second = evaluate(game, table.session.seed, {}, JSON.parse(JSON.stringify(log)), { isStrict: true });
  assert.deepEqual(first.result, second.result);
  assert.deepEqual(first.traceResult.frames, second.traceResult.frames);
  assert.deepEqual(first.traceResult.frames[log.length].state, table.session.state);
});

check("the state is never changed in place, and looking at a view changes nothing", () => {
  const table = soloTable(9);
  const before = JSON.stringify(table.session.state);
  viewFor(table.session.state, 0, 500000);
  advanceTo(table.session.state, 100000);
  game.validAction(table.session.state, { k: "vandal", t: 900, g: 0 });
  game.apply(table.session.state, { k: "vandal", t: 900, g: 0 });
  assert.equal(JSON.stringify(table.session.state), before);
});

// ---------------------------------------------------------------------------
// Mistakes
// ---------------------------------------------------------------------------

check("a wrong keypad starts the fire, another feeds it, and each costs 150 once; the four right ones put it out", () => {
  const table = soloTable(21);
  const found = playScan(table);
  const wrong = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((panel) => { return !found.includes(panel); });
  assert.equal(table.view(0).isBurning, false);
  const firstAt = table.box.now;
  table.must(0, { k: "shoot", n: wrong[0] }, 300);
  assert.equal(table.view(0).isBurning, true);
  assert.equal(table.view(0).burnsAt, firstAt + FIRE_MILLISECONDS);
  table.refuse(0, { k: "shoot", n: wrong[0] });
  assert.equal(table.view(0).burnsAt, firstAt + FIRE_MILLISECONDS);
  table.must(0, { k: "shoot", n: wrong[1] }, 300);
  assert.equal(table.view(0).burnsAt, firstAt + FIRE_MILLISECONDS - FIRE_STEP_MILLISECONDS);
  for (const panel of found) {
    table.must(0, { k: "shoot", n: panel }, 300);
  }
  assert.equal(table.view(0).phase, "fuses");
  assert.equal(table.view(0).burnsAt, null);
  assert.equal(table.view(0).isBurning, false);
  playFuses(table);
  playEscape(table);
  assert.equal(table.session.state.results[0].b, 700);
});

check("the fire kills the runner if the right keypads don't come in time, and the run ends", () => {
  const table = soloTable(22);
  const found = playScan(table);
  table.must(0, { k: "shoot", n: [0, 1, 2, 3, 4].find((panel) => { return !found.includes(panel); }) }, FIRE_MILLISECONDS + 200);
  assert.equal(table.session.over, true);
  assert.deepEqual([table.session.state.results[0].o, table.session.state.results[0].r], ["wipe", "burnt"]);
  assert.deepEqual(table.session.state.results.slice(1), [null, null]);
  const verdict = judge(game, table.session.seed, {}, table.session.finish(), table.box.now + 100);
  assert.equal(verdict.result.score, 0);
});

check("the basement burns after its minute even with no mistake", () => {
  const table = soloTable(23);
  playScan(table);
  table.wait(BASEMENT_MILLISECONDS[0] - 1200);
  assert.equal(table.session.over, false);
  table.wait(800);
  assert.equal(table.session.state.results[0].r, "burnt");
});

check("shields that never come down wipe the team", () => {
  const table = soloTable(24);
  table.wait(SHIELD_MILLISECONDS[0] - 700);
  assert.equal(table.session.over, false);
  table.wait(400);
  assert.equal(table.session.state.results[0].r, "shields");
});

// Alone: a table standing at the start of the fuse phase, Scanner below.
function tableAtFuses(seedNumber) {
  const table = soloTable(seedNumber);
  for (const panel of playScan(table)) {
    table.must(0, { k: "shoot", n: panel }, 700);
  }
  table.must(0, { k: "put" }, 200);
  table.must(0, { k: "get", a: "s" }, 200);
  return table;
}

check("a wrong fuse is a warning twice (100 each) and a wipe the third time", () => {
  for (const wrongCount of [2, 3]) {
    const table = tableAtFuses(25);
    const lit = table.view(0).basement.lights;
    const wrong = [0, 1, 2, 3, 4, 5].find((fuse) => { return fuse !== lit; });
    table.go(DARK + Math.floor(wrong / 3));
    for (let shot = 1; shot <= wrongCount; shot += 1) {
      table.must(0, { k: "fire", n: wrong }, 300);
      if (shot < wrongCount) {
        // Still holding the button: the fuse takes no more for a moment, so it's one mistake.
        table.refuse(0, { k: "fire", n: wrong });
        table.wait(WRONG_FUSE_PAUSE_MILLISECONDS);
      }
    }
    if (wrongCount === 3) {
      assert.equal(table.session.state.results[0].r, "fuse");
    } else {
      assert.equal(table.view(0).strikes, 2);
      table.go(DARK + Math.floor(lit / 3));
      for (let shot = 0; shot < FUSE_HITS; shot += 1) {
        table.must(0, { k: "fire", n: lit }, 300);
      }
      playEscape(table);
      assert.equal(table.session.state.results[0].b, 800);
    }
  }
});

check("shields back up early: no points for that cycle, its fuse is added to the next one's", () => {
  const table = tableAtFuses(26);
  table.wait(WINDOW_MILLISECONDS);
  assert.equal(table.view(0).phase, "escape");
  playEscape(table);
  assert.deepEqual([table.session.state.results[0].o, table.session.state.results[0].b], ["short", 0]);
  table.wait(BREAK_MILLISECONDS + 200);
  assert.equal(table.view(0).goal - table.view(0).shutCount, FUSE_GOALS[1]);
  playCycle(table);
  assert.equal(table.session.state.results[1].o, "won");
  assert.equal(table.session.state.shutCount, 3);
});

check("shields back up in the last cycle with fuses still open: the cores blow", () => {
  const table = soloTable(27);
  playCycle(table);
  table.wait(BREAK_MILLISECONDS + 200);
  playCycle(table);
  table.wait(BREAK_MILLISECONDS + 200);
  for (const panel of playScan(table)) {
    table.must(0, { k: "shoot", n: panel }, 700);
  }
  table.wait(WINDOW_MILLISECONDS + 200);
  assert.deepEqual(table.session.state.results.map((result) => { return result.r; }), [null, null, "cores"]);
  assert.equal(judge(game, table.session.seed, {}, table.session.finish(), table.box.now + 100).result.turns[2].base, 0);
});

check("a runner nobody lets out burns", () => {
  const table = tableAtFuses(28);
  const lit = table.view(0).basement.lights;
  table.go(DARK + Math.floor(lit / 3));
  for (let shot = 0; shot < FUSE_HITS; shot += 1) {
    table.must(0, { k: "fire", n: lit }, 300);
  }
  assert.equal(table.view(0).phase, "escape");
  table.refuse(0, { k: "free" });
  table.wait(ESCAPE_MILLISECONDS);
  assert.equal(table.session.state.results[0].r, "burnt");
});

check("what the rules refuse: a full hand, a full terminal, the wrong room, too fast, before the walk is done, a call when alone", () => {
  const table = soloTable(29);
  table.refuse(0, { k: "enter" });
  table.refuse(0, { k: "put" });
  table.refuse(0, { k: "get", a: "s" });
  table.refuse(0, { k: "fire", n: 0 });
  table.refuse(0, { k: "shoot", n: 0 });
  table.refuse(0, { k: "look", n: 4 });
  table.refuse(0, { k: "call", n: 0 });
  table.refuse(0, { k: "move", p: DARK });
  table.refuse(0, { k: "go" });
  table.refuse(0, { k: "w" });
  table.refuse(0, { k: "bot", h: 0 });
  table.refuse(0, { k: "vandal", n: 1 });
  table.refuse(0, { k: "constructor" });
  table.refuse(1, { k: "vandal" });
  table.must(0, { k: "vandal" }, 100);
  table.refuse(0, { k: "vandal" });
  table.wait(200);
  dropVandal(table, 0);
  assert.equal(table.view(0).hand, "s");
  table.must(0, { k: "move", p: BASEMENT }, 100);
  table.refuse(0, { k: "enter" });
  table.wait(MOVE_MILLISECONDS);
  table.refuse(0, { k: "shoot", n: 0 });
  table.must(0, { k: "enter" }, 300);
  table.refuse(0, { k: "enter" });
  table.go(DARK);
  table.must(0, { k: "put" }, 300);
  table.go(BASEMENT);
  table.must(0, { k: "put" }, 300);
  // The basement keeps the Scanner back until the keypads are done.
  assert.deepEqual(table.view(0).terminal.canGet, ["o"]);
  table.refuse(0, { k: "get", a: "s" });
  for (const bad of [null, [], "go", { k: "go" }, { k: "enter", t: 1.5, g: 0 }, { k: "enter", t: 0, g: 0 }]) {
    assert.equal(game.validAction(table.session.state, bad), false);
  }
});

check("a Sentinel Servitor shuts every terminal until it is dead", () => {
  const table = soloTable(30);
  playCycle(table);
  table.wait(BREAK_MILLISECONDS + 200);
  table.go(table.view(0).solo.vandalSide);
  dropVandal(table, 0);
  table.wait(21000);
  const view = table.view(0);
  assert.equal(view.solo.servitorSides.length, 1);
  assert.equal(view.terminal.isBlocked, true);
  table.refuse(0, { k: "put" });
  table.go(view.solo.servitorSides[0]);
  for (let shot = 0; shot < SERVITOR_HITS; shot += 1) {
    table.must(0, { k: "serv" }, 300);
  }
  assert.equal(table.view(0).terminal.isBlocked, false);
});

check("a window shows its glow only after the walk, only with the Scanner, and going away ends it", () => {
  const table = soloTable(31);
  const glows = glowsOf(table);
  const windowNumber = WINDOW_PANELS[DARK].findIndex((panels) => { return panels.some((panel) => { return glows.includes(panel); }); });
  table.must(0, { k: "look", n: windowNumber }, LOOK_MILLISECONDS + 100);
  assert.deepEqual(table.view(0).room.glows, []);
  assert.deepEqual(table.view(0).room.seen, []);
  dropVandal(table, 0);
  table.must(0, { k: "look", n: windowNumber }, 100);
  assert.deepEqual(table.view(0).room.glows, []);
  table.wait(LOOK_MILLISECONDS);
  assert.ok(table.view(0).room.glows.length > 0);
  table.go(LIGHT);
  table.go(DARK);
  assert.deepEqual(table.view(0).room.glows, []);
});

// Alone: somebody who has never done the raid. They read the hint, do what it says, and
// keep only the four glowing keypads and the lit fuse in their head. `pause` is how long
// they think before each move.
function playByHints(seedNumber, pause) {
  const table = soloTable(seedNumber);
  let known = [];
  let lit = null;
  let round = 0;
  const hintsSeen = new Set();
  for (let step = 0; step < 3000 && !table.session.over; step += 1) {
    const view = table.view(0);
    if (view.round !== round) {
      round = view.round;
      known = [];
    }
    if (view.room !== null) {
      known.push(...view.room.glows.filter((panel) => { return !known.includes(panel); }));
    }
    hintsSeen.add(view.hint);
    const other = DARK + LIGHT - view.place;
    let move = null;
    let isShooting = false;
    if (view.hint === "vandal") {
      move = { k: "vandal" };
      isShooting = true;
    } else if (view.hint === "servitor") {
      move = { k: "serv" };
      isShooting = true;
    } else if (view.hint === "servitorElsewhere") {
      move = { k: "move", p: view.solo.servitorSides[0] };
    } else if (view.hint === "vandalElsewhere") {
      move = { k: "move", p: view.solo.vandalSide };
    } else if (view.hint === "look" && (view.room.window === null || view.room.window.isClear)) {
      move = { k: "look", n: [0, 1, 2, 3].find((number) => { return !view.room.seen.includes(number); }) };
    } else if (view.hint === "sendScanner" || view.hint === "sendOperator") {
      move = { k: "put" };
    } else if (view.hint === "takeScanner") {
      move = { k: "get", a: "s" };
    } else if (view.hint === "takeOperator") {
      move = { k: "get", a: "o" };
    } else if (view.hint === "goOtherRoom") {
      move = { k: "move", p: other };
    } else if (view.hint === "scannerElsewhere") {
      move = { k: "move", p: view.solo.hands.indexOf("s") };
    } else if (view.hint === "operatorElsewhere") {
      move = { k: "move", p: view.solo.hands.indexOf("o") };
    } else if (view.hint === "goBasement") {
      move = { k: "move", p: BASEMENT };
    } else if (view.hint === "enter") {
      move = { k: "enter" };
    } else if (view.hint === "shootPanels") {
      move = { k: "shoot", n: known.find((panel) => { return !view.basement.panels[panel].isDone; }) };
    } else if (view.hint === "readLights") {
      lit = view.basement.lights;
      move = { k: "move", p: DARK + Math.floor(lit / 3) };
    } else if (view.hint === "shootFuse") {
      const target = view.room.fuses.find((fuse) => { return fuse.n === lit; });
      move = { k: "move", p: BASEMENT };
      if (target !== undefined && !target.isShut) {
        move = { k: "fire", n: lit };
        isShooting = true;
      }
    } else if (view.hint === "goFree") {
      move = { k: "move", p: DARK };
    } else if (view.hint === "free") {
      move = { k: "free" };
    }
    assert.ok(!["waitScanner", "waitPanels", "waitTeam", "waitFree"].includes(view.hint), `${view.hint} makes no sense alone`);
    if (move === null) {
      table.wait(300);
    } else if (isShooting) {
      table.must(0, move, 400);
    } else {
      table.must(0, move, Math.max(pause, MOVE_MILLISECONDS));
    }
  }
  return { table, hintsSeen };
}

check("alone, doing only what the hints say wins the run, also at a beginner's pace", () => {
  let slowest = 0;
  for (const pause of [900, 2500]) {
    for (let number = 1; number <= 40; number += 1) {
      const { table, hintsSeen } = playByHints(number * 13, pause);
      assert.equal(table.session.over, true, `seed ${number * 13} got stuck`);
      assert.deepEqual(table.session.state.results.map((result) => { return result.b; }), [1000, 1000, 1000], `seed ${number * 13} at ${pause} ms: ${JSON.stringify(table.session.state.results)}`);
      for (const hint of hintsSeen) {
        assert.ok(hint === null || HINT_CODES.includes(hint));
      }
      slowest = Math.max(slowest, table.box.now);
    }
  }
  console.log(`     2.5 s of thinking before each move: at most ${Math.round(slowest / 1000)} s for the run`);
});

// A repeatable list of numbers below a limit, for the random players.
function numberSource(seedNumber) {
  let value = seedNumber;
  return function nextNumber(limit) {
    value = (value * 48271) % 2147483647;
    return value % limit;
  };
}

// A random move, sensible or not.
function randomMove(next, kinds) {
  const kind = kinds[next(kinds.length)];
  if (["look", "shoot", "fire", "call", "lamp"].includes(kind)) {
    return { k: kind, n: next({ look: 4, shoot: 10, fire: 6, call: 10, lamp: 6 }[kind]) };
  }
  if (kind === "get") {
    return { k: kind, a: ["o", "s"][next(2)] };
  }
  if (kind === "move") {
    return { k: kind, p: next(3) };
  }
  return { k: kind };
}

// Checks what must hold in any state: no augment is lost or doubled, and scores stay in range.
function assertSound(state) {
  if (state.cycle !== null) {
    const held = [...state.cycle.hands, ...state.cycle.terminals].filter((augment) => { return augment !== null; });
    let wanted = ["o"];
    if (state.cycle.vandal.isDown) {
      wanted = ["o", "s"];
    }
    assert.deepEqual(held.sort(), wanted);
  }
  for (const result of state.results) {
    assert.ok(result === null || (Number.isInteger(result.b) && result.b >= 0 && result.b <= 1000));
  }
}

check("random moves, alone and as a team: nothing breaks, every run ends, and mashing earns next to nothing", () => {
  let best = 0;
  for (let number = 1; number <= 120; number += 1) {
    const next = numberSource(number * 7 + 1);
    const people = 1 + (number % 3);
    const table = makeTable(number, { h: people, n: [] });
    table.must(0, { k: "go" }, 100);
    const kinds = ["vandal", "serv", "look", "put", "get", "enter", "shoot", "fire", "free", "call", "lamp", "move"];
    for (let step = 0; step < 12000 && !table.session.over; step += 1) {
      table.act(next(people), randomMove(next, kinds));
      table.wait(20 + next(280));
      assertSound(table.session.state);
    }
    assert.equal(table.session.over, true);
    const verdict = evaluate(game, table.session.seed, { h: people }, table.session.finish(), { isStrict: true });
    assert.deepEqual(verdict.traceResult.frames.at(-1).state.results, table.session.state.results);
    best = Math.max(best, verdict.result.score);
  }
  console.log(`     the best score by mashing: ${best}`);
  assert.ok(best < 1500);
});

check("malformed and huge values are refused and never throw", () => {
  const table = soloTable(33);
  const odd = [null, undefined, NaN, Infinity, -1, -0.5, 1e308, "", "0", "__proto__", true, [], [0], {}, 99];
  for (const kind of ["get", "look", "shoot", "fire", "move", "call", "lamp", "bot", "enter", "put"]) {
    for (const value of odd) {
      for (const key of ["a", "n", "p", "h", "t", "g"]) {
        const action = { k: kind, t: table.box.now, g: 0, [key]: value };
        assert.equal(game.validAction(table.session.state, action), false, JSON.stringify(action));
      }
    }
  }
  // Once the terminals hold nothing, "nothing" can't be taken out of them.
  table.go(LIGHT);
  assert.equal(game.validAction(table.session.state, { k: "get", a: null, t: table.box.now, g: 0 }), false);
  assert.equal(game.validAction(table.session.state, { k: "vandal", t: table.session.state.t - 1, g: 0 }), false);
  assert.equal(game.validAction(table.session.state, { k: "move", p: DARK, t: 7200001, g: 0 }), false);
  for (const context of [null, undefined, [], "x", { h: 99 }, { h: -4 }, { h: 2, n: [null, { a: 1 }, 5] }]) {
    const state = setupState(game, seedFromNumber("CS", 1), context);
    assert.ok(state.humans.length >= 1 && state.humans.length <= 3);
    assert.ok(state.fixed.names.every((name) => { return typeof name === "string" && name.length > 0; }));
  }
});

// ---------------------------------------------------------------------------
// The server's checks
// ---------------------------------------------------------------------------

check("stamped logs: a late, early or bunched stamp, co-op help and a run nobody looked in are refused", () => {
  const table = playPerfectRun(41);
  const log = table.session.finish();
  // The code the clock check gives a changed log.
  function codeFor(changedLog, context) {
    const problem = checkStampedLog(evaluate(game, table.session.seed, context, changedLog, { isStrict: true }).traceResult);
    if (problem === null) {
      return null;
    }
    return problem.code;
  }
  assert.equal(codeFor(log, {}), null);
  const early = JSON.parse(JSON.stringify(log));
  early[3][0] = early[3][2].t - 5;
  assert.equal(codeFor(early, {}), "stamp");
  const late = JSON.parse(JSON.stringify(log));
  late[log.length - 1][0] += 5000;
  assert.equal(codeFor(late, {}), "stamp");
  const lateGo = JSON.parse(JSON.stringify(log));
  lateGo[0][0] += 300;
  assert.equal(codeFor(lateGo, {}), "stamp");
  const bunched = JSON.parse(JSON.stringify(log));
  bunched[1][0] = bunched[2][2].t;
  bunched[2][0] = bunched[2][2].t + 10;
  assert.equal(codeFor(bunched, {}), "too_fast");
  assert.throws(() => { return checkCryptSecurityRun(game, evaluate(game, table.session.seed, {}, bunched, {}).traceResult); }, (error) => {
    return error.status === 409 && error.code === "too_fast";
  });
  const team = makeTable(41, { h: 2, n: ["A", "B"] });
  team.must(0, { k: "go" }, 0);
  assert.equal(checkStampedLog(evaluate(game, team.session.seed, { h: 2 }, team.session.log.slice(), {}).traceResult).code, "coop");
  // Somebody who read the seed: right every time, never at a window.
  const cheat = soloTable(41);
  while (!cheat.session.over) {
    if (cheat.view(0).phase === "break") {
      cheat.wait(BREAK_MILLISECONDS);
    }
    const side = cheat.view(0).solo.vandalSide;
    cheat.go(side);
    dropVandal(cheat, 0);
    cheat.must(0, { k: "put" }, 300);
    cheat.go(BASEMENT);
    cheat.must(0, { k: "enter" }, 300);
    for (const panel of glowsOf(cheat)) {
      cheat.must(0, { k: "shoot", n: panel }, 300);
    }
    playFuses(cheat);
    if (cheat.view(0).phase === "escape") {
      playEscape(cheat);
    }
  }
  assert.equal(checkStampedLog(evaluate(game, cheat.session.seed, {}, cheat.session.finish(), {}).traceResult).code, "unseen");
  checkCryptSecurityRun({ id: "oracles" }, null);
});

check("a forged log is refused by the judge", () => {
  const seed = seedFromNumber("CS", 5);
  const forged = [[0, "a", { k: "go", t: 0, g: 0 }], [500, "a", { k: "shoot", n: 1, t: 500, g: 0 }]];
  assert.throws(() => { return judge(game, seed, {}, forged, 1000); }, (error) => { return error.code === "bad_action"; });
  assert.throws(() => { return judge(game, seed, {}, forged.slice(0, 1), 1000); }, (error) => { return error.code === "unfinished"; });
});

// ---------------------------------------------------------------------------
// Co-op and bots
// ---------------------------------------------------------------------------

// The state of a team game with every seat a bot, started.
function allBots(seedNumber) {
  const state = setupState(game, seedFromNumber("CS", seedNumber), { h: 3, n: ["A", "B", "C"] });
  return game.apply({ ...state, humans: [0] }, { k: "go", t: 0, g: 0 });
}

check("200 random seeds with bots alone: every run is won without a mistake, and the time steps don't matter", () => {
  let longest = 0;
  for (let number = 1; number <= 200; number += 1) {
    const started = allBots(number * 7919);
    started.humans = [];
    started.botAt[0] = 1500;
    const end = advanceTo(started, 1200000);
    assert.equal(end.phase, "done");
    assert.deepEqual(end.results.map((result) => { return result.b; }), [1000, 1000, 1000], `seed ${number}`);
    if (number <= 20) {
      let stepped = started;
      let time = 0;
      while (stepped.phase !== "done") {
        time += 333;
        stepped = advanceTo(stepped, time);
        longest = Math.max(longest, time);
      }
      assert.deepEqual({ ...stepped, t: 0 }, { ...end, t: 0 });
    }
  }
  console.log(`     the longest of the first 20 took ${Math.round(longest / 1000)} s`);
});

// A copy of a state with everything hidden drawn again: what no view may depend on.
function withOtherSecrets(state) {
  const copy = JSON.parse(JSON.stringify(state));
  const round = Math.min(copy.round, 2);
  copy.fixed.botSeed += 1;
  copy.botAt = [null, null, null];
  copy.fixed.cycles.forEach((cycle, index) => {
    if (index > round) {
      cycle.glows = [0, 1, 5, 6];
      cycle.vandalSide = 3 - cycle.vandalSide;
      cycle.servitors = [];
    }
  });
  // The fuses still to come, turned round (the open one too, unless `open` is kept by the caller).
  const shut = copy.fixed.fuseOrder.slice(0, copy.shutCount);
  copy.fixed.fuseOrder = [...shut, ...copy.fixed.fuseOrder.slice(copy.shutCount).reverse()];
  if (copy.cycle !== null) {
    copy.cycle.servitors.forEach((servitor) => {
      if (servitor.arrivesAt !== null) {
        servitor.arrivesAt += 1000000;
      }
    });
    const done = copy.cycle.panelsDone;
    const others = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((panel) => { return !copy.fixed.cycles[round].glows.includes(panel); });
    copy.fixed.cycles[round].glows = [...done, ...others].slice(0, 4);
  }
  return copy;
}

check("co-op views don't leak: change everything a place can't see and its view stays the same", () => {
  let compared = 0;
  for (let number = 1; number <= 25; number += 1) {
    let state = allBots(number * 31);
    state.humans = [];
    state.botAt[0] = 1700;
    for (let time = 700; state.phase !== "done"; time += 1900) {
      state = advanceTo(state, time);
      const other = withOtherSecrets(state);
      for (const guardian of [0, 1, 2]) {
        const view = viewFor(state, guardian, state.t);
        const text = JSON.stringify(view);
        assert.ok(text.length < 4000);
        assert.ok(!/glows":\[[0-9,]*\d.*"glows/.test(text) && !text.includes("fuseOrder") && !text.includes("botSeed") && !text.includes("cycles"));
        assert.ok(view.hint === null || HINT_CODES.includes(view.hint), view.hint);
        // Those who may know more: the Scanner upstairs (what it saw), the Scanner below (the
        // light), and a room whose fuse is already damaged.
        const isScanner = view.hand === "s";
        const isFuseHurt = view.security.hits % FUSE_HITS !== 0;
        const hasFoundPanels = view.room !== null && view.room.seen.length > 0;
        if (state.phase !== "done" && !isScanner && !isFuseHurt && !hasFoundPanels) {
          assert.deepEqual(viewFor(other, guardian, state.t), view);
          compared += 1;
        }
        if (view.basement !== null) {
          assert.equal(view.room, null);
          if (view.hand !== "s") {
            assert.equal(view.basement.lights, null);
          }
        }
        if (view.room !== null && !isScanner) {
          assert.deepEqual(view.room.glows, []);
        }
        assert.equal(view.solo, null);
      }
    }
  }
  assert.ok(compared > 500, `only ${compared} compared`);
});

check("everybody gets each job: the places move on by one each cycle", () => {
  let state = allBots(4);
  state.humans = [];
  state.botAt[0] = 1000;
  const jobs = [new Set(), new Set(), new Set()];
  for (let time = 500; state.phase !== "done"; time += 500) {
    state = advanceTo(state, time);
    for (const guardian of [0, 1, 2]) {
      jobs[guardian].add(viewFor(state, guardian, time).place);
    }
  }
  for (const seen of jobs) {
    assert.equal(seen.size, 3);
  }
});

// What a careful person does with their view: the same few choices the screen offers.
function personMove(view, memory) {
  const calledHere = view.calls.filter((call) => { return call.kind === "panel"; }).map((call) => { return call.n; });
  if (view.phase === "intro") {
    return { k: "go" };
  }
  if (view.terminal === null) {
    return null;
  }
  if (view.room !== null) {
    if (view.room.hasServitor) {
      return { k: "serv" };
    }
    const glow = view.room.glows.find((panel) => { return !calledHere.includes(panel); });
    if (glow !== undefined) {
      return { k: "call", n: glow };
    }
    const lamps = view.calls.filter((call) => { return call.kind === "fuse"; });
    if (view.phase === "fuses" && lamps.length > 0) {
      const wanted = view.room.fuses.find((fuse) => { return fuse.n === lamps[lamps.length - 1].n && !fuse.isShut; });
      if (wanted !== undefined) {
        return { k: "fire", n: wanted.n };
      }
    }
  }
  if (view.hint === "vandal") {
    return { k: "vandal" };
  }
  if (view.hint === "look" && (view.room.window === null || view.room.window.isClear)) {
    const next = view.room.windows.find((window) => { return !view.room.seen.includes(window.n); });
    return { k: "look", n: next.n };
  }
  if (["sendScanner", "sendOperator"].includes(view.hint) && view.terminal.canPut) {
    return { k: "put" };
  }
  if (view.hint === "takeScanner" && view.terminal.canGet.includes("s")) {
    return { k: "get", a: "s" };
  }
  if (view.hint === "takeOperator" && view.terminal.canGet.includes("o")) {
    return { k: "get", a: "o" };
  }
  if (view.hint === "enter" && calledHere.length === 4) {
    return { k: "enter" };
  }
  if (view.hint === "shootPanels") {
    const next = calledHere.find((panel) => { return !view.basement.panels[panel].isDone; });
    if (next !== undefined) {
      return { k: "shoot", n: next };
    }
  }
  if (view.hint === "callFuse" && memory.lamp !== view.shutCount) {
    memory.lamp = view.shutCount;
    return { k: "lamp", n: view.basement.lights };
  }
  if (view.hint === "free") {
    return { k: "free" };
  }
  return null;
}

// Plays a party of `humanCount` people through the real co-op host, each reading only their own views.
// With isIdle(name, view) given, a person it returns true for does nothing.
function playParty(seedNumber, humanCount, onStep, isIdle) {
  const names = ["Ana", "Ben", "Cy"].slice(0, humanCount);
  const table = makeTable(seedNumber, game.coop.contextFor(names));
  const players = names.map((name, index) => { return { pid: name, name, host: index === 0 }; });
  const views = {};
  const sent = [];
  const host = createCoopHost({
    definition: game, session: table.session, players, me: "Ana", tag: "decoy", autoAction, now: () => { return table.box.now; },
    sendToPlayer(pid, message) {
      sent.push(JSON.stringify(message));
      if (message.kind === "view") {
        views[pid] = message.view;
      }
    },
    broadcast(message) {
      sent.push(JSON.stringify(message));
    },
  });
  host.onView((view) => { views.Ana = view; });
  const memories = names.map(() => { return {}; });
  for (let step = 0; step < 4000 && !table.session.over; step += 1) {
    table.box.now += 300;
    host.tick();
    if (onStep) {
      onStep(host, step);
    }
    names.forEach((name, index) => {
      const view = views[name];
      if (view === undefined || table.session.over || (isIdle && isIdle(name, view))) {
        return;
      }
      const move = personMove(view, memories[index]);
      if (move !== null) {
        if (index === 0) {
          host.localIntent(move);
        } else {
          host.onMessage(name, { kind: "intent", seed: "decoy", action: move });
        }
      }
    });
  }
  return { table, sent, host };
}

check("co-op through the real host: three people, or two and a bot, win from their own views; no seed is ever sent", () => {
  for (const humanCount of [2, 3]) {
    for (const number of [11, 12, 13, 14, 15]) {
      const { table, sent } = playParty(number, humanCount, null);
      assert.equal(table.session.over, true, "the party got stuck");
      assert.deepEqual(table.session.state.results.map((result) => { return result.b; }), [1000, 1000, 1000]);
      assert.ok(sent.length > 50);
      assert.ok(!sent.some((text) => { return text.includes(table.session.seed.text) || text.includes("fuseOrder"); }));
      const log = table.session.finish();
      const context = { h: humanCount, n: ["Ana", "Ben", "Cy"].slice(0, humanCount) };
      const shared = game.coop.sharedContext(context);
      assert.deepEqual(shared, { h: humanCount });
      const replay = evaluate(game, table.session.seed, shared, log, { isStrict: true });
      assert.deepEqual(replay.traceResult.frames[log.length].state.results, table.session.state.results);
    }
  }
});

check("somebody who leaves is played by a bot and the team can still win", () => {
  for (const leaveStep of [2, 40, 120, 250]) {
    const { table } = playParty(17, 2, (host, step) => {
      if (step === leaveStep) {
        host.playerLeft("Ben");
      }
    });
    assert.deepEqual(table.session.state.humans, [0]);
    assert.equal(table.session.state.results[2].o, "won");
  }
});

check("bots tidy up: whatever mess people leave the augments in, bots who take over still win", () => {
  for (let number = 1; number <= 200; number += 1) {
    const next = numberSource(number * 11 + 3);
    const table = makeTable(number, { h: 3, n: [] });
    table.must(0, { k: "go" }, 100);
    const kinds = ["vandal", "serv", "look", "put", "get", "put", "get"];
    if (number % 2 === 0) {
      kinds.push("enter");
    }
    const until = 3000 + next(15000);
    while (table.box.now < until) {
      table.act(next(3), randomMove(next, kinds));
      table.wait(100 + next(300));
    }
    const left = JSON.parse(JSON.stringify(table.session.state));
    left.humans = [];
    left.botAt = [left.t + 500, left.t + 700, left.t + 900];
    const end = advanceTo(left, 1200000);
    // Somebody who went down too early may burn; nothing else may stop the bots.
    if (left.cycle.isInside && end.results[0].o === "wipe") {
      assert.equal(end.results[0].r, "burnt");
    } else {
      assert.deepEqual(end.results.map((result) => { return result.o; }), ["won", "won", "won"], `seed ${number}: ${JSON.stringify(end.results)}`);
    }
  }
});

// Who is away, as the first guardian sees it.
function awayList(table) {
  return table.view(0).guardians.map((member) => { return member.isAway; });
}

check("friends who stand still never stop the team: a bot stands in, whoever it is and whenever they stop", () => {
  for (const idlers of [["Ben"], ["Cy"], ["Ana"], ["Ben", "Cy"], ["Ana", "Ben", "Cy"]]) {
    for (const stopsAt of ["scan", "fuses", "escape", "cycle 2", "cycle 3"]) {
      for (let number = 1; number <= 12; number += 1) {
        const stopped = new Set();
        const { table } = playParty(number * 37, 3, null, (name, view) => {
          const isTime = view.phase === stopsAt || `cycle ${view.round + 1}` === stopsAt;
          if (idlers.includes(name) && isTime && view.phase !== "break") {
            stopped.add(name);
          }
          return stopped.has(name);
        });
        const outcomes = table.session.state.results.map((result) => { return result && result.o; });
        assert.deepEqual(outcomes, ["won", "won", "won"], `${idlers} stopped at ${stopsAt}, seed ${number}: ${JSON.stringify(table.session.state.results)}`);
      }
    }
  }
});

check("an augment in the hands of somebody who stands still comes back into play", () => {
  const table = makeTable(23, { h: 3, n: [] });
  table.must(0, { k: "go" }, 300);
  dropVandal(table, 1);
  assert.equal(table.view(1).hand, "s");
  table.wait(AWAY_MILLISECONDS - 1000);
  assert.deepEqual(awayList(table), [false, false, false]);
  table.wait(1500);
  assert.deepEqual(awayList(table), [false, true, false]);
  table.wait(25000);
  assert.equal(table.view(1).hand, null);
  assert.ok(table.view(0).calls.length >= 2, "the bot called what it saw");
  // One move of their own and the guardian is theirs again.
  table.must(1, { k: "look", n: 2 }, 300);
  assert.equal(awayList(table)[1], false);
  table.wait(8000);
  assert.equal(table.view(1).room.window.n, 2, "no bot moves somebody who's back");
});

check("waiting for the others isn't standing still, and nobody is ever away alone", () => {
  const table = makeTable(23, { h: 3, n: [] });
  table.must(0, { k: "go" }, 300);
  dropVandal(table, 1);
  // The dark room keeps busy at the windows. The runner and the light room have nothing to do yet.
  for (let step = 0; step < 30; step += 1) {
    table.must(1, { k: "look", n: step % 4 }, 2000);
  }
  assert.deepEqual(awayList(table), [false, false, false]);
  const alone = makeTable(23, {});
  alone.must(0, { k: "go" }, 60000);
  assert.equal(alone.view(0).guardians[0].isAway, false);
  assert.equal(alone.view(0).room.hasVandal, true);
  assert.ok(AWAY_RUSH_MILLISECONDS < ESCAPE_MILLISECONDS / 2);
});

check("the time steps don't change when somebody counts as away", () => {
  for (let number = 1; number <= 20; number += 1) {
    const state = setupState(game, seedFromNumber("CS", number * 53), { h: 3, n: [] });
    const started = game.apply(state, { k: "go", t: 0, g: 0 });
    const end = advanceTo(started, 1200000);
    let stepped = started;
    for (let time = 170; stepped.phase !== "done"; time += 170) {
      stepped = advanceTo(stepped, time);
    }
    assert.deepEqual({ ...stepped, t: 0 }, { ...end, t: 0 });
  }
});

check("passing Scanner on without calling: the hint still asks for the calls a bot below waits for", () => {
  const table = makeTable(23, { h: 2, n: ["Ana", "Ben"] });
  table.must(0, { k: "go" }, 300);
  dropVandal(table, 1);
  for (let window = 0; window < 4; window += 1) {
    table.must(1, { k: "look", n: window }, LOOK_MILLISECONDS + 100);
  }
  assert.equal(table.view(1).hint, "callPanels");
  table.must(1, { k: "put" }, 300);
  assert.equal(table.view(1).hint, "callPanels");
  for (const panel of glowsOf(table).filter((glow) => { return glow < 5; })) {
    table.must(1, { k: "call", n: panel }, 0);
  }
  table.wait(200);
  assert.equal(table.view(1).hint, "waitPanels");
});

check("two moves of a guest that reach the host together both count", () => {
  const table = makeTable(8, { h: 3, n: [] });
  table.must(0, { k: "go" }, 300);
  table.must(1, { k: "call", n: 0 }, 0);
  table.must(1, { k: "call", n: 1 }, 0);
  assert.equal(table.view(1).calls.length, 2);
});

check("a bot runner waits for two calls from each side, not for any four", () => {
  // The person in the dark room calls four of their own, then a bot takes the runner's seat.
  const state = setupState(game, seedFromNumber("CS", 8), { h: 3, n: [] });
  let playing = game.apply(state, { k: "go", t: 0, g: 0 });
  for (const panel of [0, 1, 2, 3]) {
    const call = { k: "call", n: panel, t: 100 + panel * 100, g: 1 };
    assert.equal(game.validAction(playing, call), true);
    playing = game.apply(playing, call);
  }
  playing = JSON.parse(JSON.stringify(playing));
  playing.humans = [1, 2];
  playing.botAt[0] = 600;
  assert.equal(advanceTo(playing, 30000).cycle.isInside, false);
});

check("a bot trusts you: call the wrong keypad and it shoots the wrong keypad", () => {
  const table = makeTable(19, { h: 2, n: ["Ana", "Ben"] });
  // In the first cycle guardian 0 is the runner, 1 the dark room and the bot the light room.
  table.must(0, { k: "go" }, 300);
  dropVandal(table, 1);
  const wrong = [0, 1, 2, 3, 4].filter((panel) => { return !glowsOf(table).includes(panel); });
  table.refuse(1, { k: "call", n: 7 });
  table.must(1, { k: "call", n: wrong[0] }, 300);
  table.refuse(1, { k: "call", n: wrong[0] });
  table.must(1, { k: "call", n: wrong[1] }, 300);
  table.must(1, { k: "put" }, 300);
  table.must(0, { k: "bot", h: 1 }, 100);
  assert.equal(table.session.state.humans.length, 1);
  table.wait(20000);
  assert.equal(table.view(0).calls.filter((call) => { return call.kind === "panel"; }).length, 4);
  table.must(0, { k: "enter" }, 300);
  table.must(0, { k: "shoot", n: wrong[0] }, 300);
  assert.equal(table.view(0).isBurning, true);
});

check("definition: the fields the site needs, and a caption for every kind of move", () => {
  assert.equal(game.id, "crypt-security");
  assert.equal(game.code, "CS");
  assert.equal(game.title, "Crypt Security");
  assert.equal(game.canUndo(), false);
  const actions = [
    { k: "go" }, { k: "w" }, { k: "bot", h: 1 }, { k: "move", p: 0 }, { k: "vandal" }, { k: "serv" }, { k: "look", n: 1 }, { k: "put" },
    { k: "get", a: "o" }, { k: "get", a: "s" }, { k: "enter" }, { k: "shoot", n: 3 }, { k: "fire", n: 5 }, { k: "free" }, { k: "call", n: 9 }, { k: "lamp", n: 0 },
  ];
  for (const action of actions) {
    const caption = describeAction(action);
    assert.ok(caption.length > 5 && !caption.includes("undefined") && !caption.includes("{"), caption);
  }
  assert.equal(describeAction({ k: "shoot", n: 3 }), "Shot keypad D4");
});

console.log(`${passed} checks passed`);
