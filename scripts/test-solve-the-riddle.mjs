// Checks the rules of Solve the Riddle (main-site/js/games/solve-the-riddle*.js) and the
// server's clock check (main-site/api/_lib/verify-solve-the-riddle.js). Real GameSessions
// run with a fake clock, a pretend player reads only what viewFor() gives it, and the
// server's judge replays the logs. Run: node scripts/test-solve-the-riddle.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { LIGHT_WAIT_MILLISECONDS } from "../main-site/js/games/solve-the-riddle-bots.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkSolveTheRiddleRun } from "../main-site/api/_lib/verify-solve-the-riddle.js";
import { cleanIntent } from "../main-site/js/play/coop-core.js";
import { AREA_NAMES, bestWay, canReachAll, CENTRE, everyWay as waysTo, L1, L2, LEFT_HALL, MAIN_COUNT, nextArea, R1, R2, shortestWay, traceBeam, wayThatLeavesRoom } from "../main-site/js/games/solve-the-riddle-map.js";
import {
  BEAM_MILLISECONDS, BEARER_BACK_MILLISECONDS, BEARER_HITS, cloneState, DAZED_MILLISECONDS, isPossible, SETTLE_MILLISECONDS, SHOT_MILLISECONDS, SOLO_TORMENTOR_HITS,
  SPEAKER_HITS, STEP_MILLISECONDS, TEAM_TORMENTOR_HITS, TORMENTOR_STEP_MILLISECONDS, TORMENTOR_WINDUP_MILLISECONDS, TRUTHS,
} from "../main-site/js/games/solve-the-riddle-ops.js";
import solveTheRiddle, {
  advanceTo, autoAction, checkStampedLog, describeAction, HINT_CODES, NODES, ROOMS, stepsBetween, SYMBOL_NAMES, viewFor,
} from "../main-site/js/games/solve-the-riddle.js";

const SPEAKER = 0;
const BEARER = 1;
const TORMENTOR = 2;
const WHOLE_RUN = BEAM_MILLISECONDS * 6 + 60000;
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
// A game on a fake clock, and players
// ---------------------------------------------------------------------------

// The way to a side room that needs the fewest lenses besides the locked lights of a state or a view.
function clearWay(locks, area) {
  return bestWay(area, null, () => { return false; }, (node) => {
    return locks.some((lock) => { return lock.path.includes(node); });
  });
}

// A game on a fake clock. `context` is {} alone, or a party's context.
function makeTable(seedNumber, context) {
  const box = { now: 0 };
  const seed = seedFromNumber("SR", seedNumber);
  const session = new GameSession(solveTheRiddle, seed, context, { clock: () => { return box.now; } });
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
    // Longer steps make no difference to the game and save time over a whole run.
    wait(milliseconds, longest = 200) {
      const until = box.now + milliseconds;
      while (box.now < until && !session.over) {
        box.now = Math.min(until, box.now + longest);
        const action = autoAction(session.state, box.now);
        if (action !== null) {
          assert.equal(session.act(action), true);
        }
      }
    },
    // Tries a move now; returns whether it was taken.
    act(action, seat = 0) {
      return session.act({ ...action, t: box.now, g: seat });
    },
    // Waits for the seat to be free, then makes a move that must be legal.
    must(action, seat = 0) {
      table.wait(table.view(seat).readyAt - box.now);
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
    },
    // Waits for the seat to be free, then makes a move that must be refused.
    mustNot(action, seat = 0) {
      table.wait(table.view(seat).readyAt - box.now);
      assert.equal(table.act(action, seat), false, `${JSON.stringify(action)} was allowed`);
    },
    // Goes somewhere, when not there already, and arrives.
    go(area, seat = 0) {
      table.wait(table.view(seat).readyAt - box.now);
      if (table.view(seat).area !== area) {
        table.must({ k: "walk", a: area }, seat);
        table.wait(table.view(seat).readyAt - box.now);
      }
    },
    // Gets a lens in hand from this side room, even when a bot takes one away first.
    fetch(area, seat = 0) {
      table.go(area, seat);
      while (!table.view(seat).seats[seat].isCarrying) {
        table.wait(50);
        const view = table.view(seat);
        if (view.canTake) {
          table.act({ k: "take" }, seat);
        } else if (view.foes.some((entry) => { return entry.target === BEARER; })) {
          table.act({ k: "shoot", n: BEARER }, seat);
        }
      }
    },
    // Points a node to one of its sides.
    point(node, turn, seat = 0) {
      table.go(NODES[node].area, seat);
      while (table.view(seat).nodes[node].turn !== turn) {
        table.must({ k: "turn", n: node }, seat);
      }
    },
    // Lays the shortest way to a side room that is still free, and leaves the light off.
    lay(area, seat = 0) {
      const way = clearWay(table.now.locks, area);
      for (const { node, turn } of way) {
        if (!table.view(seat).nodes[node].hasLens) {
          table.fetch(ROOMS.find((room) => { return table.now.dropped[ROOMS.indexOf(room)] || table.now.bearers[ROOMS.indexOf(room)].hits > 0; }), seat);
        }
        table.point(node, turn, seat);
        if (!table.view(seat).nodes[node].hasLens) {
          table.must({ k: "place", n: node }, seat);
        }
      }
      return way;
    },
    // Lays the way to a side room and sends the light there.
    light(area, seat = 0) {
      const way = table.lay(area, seat);
      table.go(CENTRE, seat);
      table.must({ k: "light", n: way[0].node }, seat);
    },
    // The side room with the wanted symbol, read from the hidden state.
    get rightRoom() {
      const { truth, slot, symbols } = table.now.fixed.beams[table.now.round];
      return ROOMS[symbols.indexOf(table.now.fixed.truths[truth][slot])];
    },
    // A side room with a wrong symbol that the light can still get to.
    get wrongRoom() {
      return ROOMS.find((room) => {
        return room !== table.rightRoom && !table.now.locks.some((lock) => { return lock.room === room; }) && clearWay(table.now.locks, room).length > 0;
      });
    },
  };
  return table;
}

// A fresh table with its game started and its wheels settled.
function started(seedNumber, context = {}) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go" }), true);
  table.wait(SETTLE_MILLISECONDS);
  return table;
}

function party(...names) {
  return solveTheRiddle.coop.contextFor(names);
}

// What somebody who knows the lore can tell from a view: the wanted symbol's side room, or null.
function guessFromLore(view) {
  const { symbols, slot } = view.truth;
  if (symbols.every((symbol) => { return symbol === null; })) {
    return null;
  }
  const fitting = view.rooms.find((room) => {
    return room.symbol !== null && isPossible(symbols, slot, room.symbol);
  });
  if (fitting === undefined) {
    return null;
  }
  return fitting.area;
}

// The next move towards a side room, from the plan of the floor and a view alone. `way` is the
// way to build, the shortest one when it is left out.
function layFromView(view, target, way = clearWay(view.locks, target)) {
  const doIn = (area, move) => {
    if (view.area !== area) {
      return { k: "walk", a: area };
    }
    return move;
  };
  const crooked = way.find((step) => { return view.nodes[step.node].turn !== step.turn; });
  if (crooked !== undefined) {
    return doIn(NODES[crooked.node].area, { k: "turn", n: crooked.node });
  }
  const empty = way.find((step) => { return !view.nodes[step.node].hasLens; });
  if (empty === undefined) {
    return doIn(CENTRE, { k: "light", n: way[0].node });
  }
  if (view.seats[view.you].isCarrying) {
    return doIn(NODES[empty.node].area, { k: "place", n: empty.node });
  }
  if (view.canTake) {
    return { k: "take" };
  }
  const near = view.rooms.filter((room) => { return room.hasLens || room.hasBearer; }).sort((first, second) => {
    return stepsBetween(view.area, first.area) - stepsBetween(view.area, second.area);
  })[0];
  if (near === undefined) {
    return null;
  }
  return doIn(near.area, { k: "shoot", n: BEARER });
}

// A pretend player that uses only views. Returns its next move, or null to wait. With
// `knowsLore` it reads the truth and leaves the Truthspeaker alone when it can.
function viewPlayer(view, knowsLore) {
  if (view.foes.some((foe) => { return foe.target === TORMENTOR; })) {
    return { k: "shoot", n: TORMENTOR };
  }
  let target = null;
  if (view.revealed !== null) {
    const known = view.rooms.find((room) => { return room.symbol === view.revealed; });
    if (known !== undefined) {
      target = known.area;
    }
  } else if (knowsLore) {
    target = guessFromLore(view);
  }
  if (target !== null) {
    return layFromView(view, target);
  }
  if (view.revealed === null && view.foes.some((foe) => { return foe.target === SPEAKER; })) {
    return { k: "shoot", n: SPEAKER };
  }
  const unseen = view.rooms.filter((room) => { return room.symbol === null; }).sort((first, second) => {
    return stepsBetween(view.area, first.area) - stepsBetween(view.area, second.area);
  });
  if (unseen.length === 0) {
    // Every wheel was seen without meeting him, so it's round the rooms again.
    return { k: "walk", a: ROOMS[(ROOMS.indexOf(view.area) + 1) % ROOMS.length] };
  }
  return { k: "walk", a: unseen[0].area };
}

// Plays a whole run alone from views, thinking `pause` ms before each move (less between
// shots). Returns the finished table.
function playFromViews(seedNumber, pause = 0, knowsLore = false) {
  const table = started(seedNumber);
  for (let step = 0; step < 12000 && !table.session.over; step += 1) {
    const view = table.view();
    assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
    const move = viewPlayer(view, knowsLore);
    let extra = pause;
    if (move !== null && move.k === "shoot") {
      extra = pause / 4;
    }
    if (move === null || table.box.now < view.readyAt + extra) {
      table.wait(50);
      continue;
    }
    assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
  }
  assert.equal(table.session.over, true);
  return table;
}

function lastOf(list) {
  return list[list.length - 1];
}

// The results that say how each beam ended.
function outcomes(table) {
  return table.session.state.results.map((result) => { return result.outcome; });
}

const ALL_WON = ["won", "won", "won", "won", "won", "won"];

// ---------------------------------------------------------------------------
// The floor
// ---------------------------------------------------------------------------

check("the floor is whole: every exit leads somewhere, and the two sides of the plan have what they should", () => {
  assert.equal(NODES.length, 31);
  assert.deepEqual(["main", "socket", "fixed"].map((kind) => {
    return NODES.filter((node) => { return node.kind === kind; }).length;
  }), [3, 19, 9]);
  NODES.forEach((node, index) => {
    assert.ok(node.area >= 0 && node.area < AREA_NAMES.length);
    assert.ok(node.x > 0 && node.x < 1600 && node.y > 0 && node.y < 900);
    assert.equal(new Set(node.exits.map((exit) => { return JSON.stringify(exit); })).size, node.exits.length, `node ${index}`);
    if (node.kind === "main") {
      assert.equal(node.exits.length, 3, "a main lens has three sides");
    }
    if (node.kind === "fixed") {
      assert.equal(node.exits.length, 1, "a fixed lens has one");
    }
    for (const exit of node.exits) {
      if (exit !== null && typeof exit === "object") {
        assert.ok(ROOMS.includes(exit.room));
        assert.equal(node.area, exit.room, "a wheel is lit from its own room");
      } else if (exit !== null) {
        assert.ok(exit >= MAIN_COUNT && exit < NODES.length && exit !== index, `node ${index}`);
      }
    }
  });
});

check("walking works both ways, and always by the shortest way", () => {
  for (let from = 0; from < AREA_NAMES.length; from += 1) {
    for (let to = 0; to < AREA_NAMES.length; to += 1) {
      const steps = stepsBetween(from, to);
      assert.equal(steps, stepsBetween(to, from));
      assert.ok(steps < AREA_NAMES.length);
      let area = from;
      for (let step = 0; step < steps; step += 1) {
        area = nextArea(area, to);
      }
      assert.equal(area, to);
    }
  }
});

// Every way the light can take from a main lens to a side room, found by trying every side
// of every lens: a list of { room, lenses, turns }.
function everyWay(main) {
  const found = [];
  const follow = (node, path, lenses, turns) => {
    NODES[node].exits.forEach((exit, turn) => {
      const nextTurns = { ...turns, [node]: turn };
      if (exit !== null && typeof exit === "object") {
        found.push({ room: exit.room, lenses, turns: nextTurns });
      } else if (exit !== null && !path.includes(exit)) {
        let count = lenses;
        if (NODES[exit].kind === "socket") {
          count += 1;
        }
        follow(exit, [...path, exit], count, nextTurns);
      }
    });
  };
  follow(main, [main], 0, {});
  return found;
}

check("every side room can be reached from two main lenses or more, and shortestWay finds the fewest lenses", () => {
  const ways = [0, 1, 2].map(everyWay);
  for (const room of ROOMS) {
    const fewest = ways.map((list) => {
      return Math.min(...list.filter((way) => { return way.room === room; }).map((way) => { return way.lenses; }));
    });
    assert.ok(fewest.filter((count) => { return count < Infinity; }).length >= 2);
    assert.equal(shortestWay(room).length - 1, Math.min(...fewest));
    assert.ok(shortestWay(room).length - 1 <= 3, "never more than three lenses");
    console.log(`     (${AREA_NAMES[room]}: ${fewest.join(", ")} lenses from the front, left and right main lens)`);
  }
  // Every one of those ways really carries the light, with only its own sockets filled.
  for (const [main, list] of ways.entries()) {
    for (const way of list) {
      const turns = NODES.map((node, index) => {
        if (way.turns[index] === undefined) {
          return 0;
        }
        return way.turns[index];
      });
      const beam = traceBeam(main, turns, (node) => { return way.turns[node] !== undefined; });
      assert.deepEqual(beam.end, { kind: "wheel", room: way.room });
    }
  }
});

check("the ways the players' guide gives are there", () => {
  // The guide: left lens for the lower left room, front lens for the upper left, right lens
  // for the upper right, left lens turned right for the lower right.
  const guide = [[1, L1], [0, L2], [2, R2], [1, R1]];
  for (const [main, room] of guide) {
    const fewest = Math.min(...everyWay(main).filter((way) => { return way.room === room; }).map((way) => { return way.lenses; }));
    assert.equal(fewest, shortestWay(room).length - 1, AREA_NAMES[room]);
  }
});

check("light stops at an empty socket, a bare wall or a lens it has been through", () => {
  const turns = NODES.map(() => { return 0; });
  assert.deepEqual(traceBeam(0, turns, () => { return false; }), { path: [0], end: { kind: "socket", node: 6 } });
  turns[0] = 2;
  assert.deepEqual(traceBeam(0, turns, () => { return true; }), { path: [0], end: { kind: "wall", node: 0 } });
  turns[1] = 0;
  turns[7] = 2;
  turns[9] = 2;
  assert.deepEqual(traceBeam(1, turns, () => { return true; }), { path: [1, 7, 9], end: { kind: "loop", node: 7 } });
});

// ---------------------------------------------------------------------------
// The draw
// ---------------------------------------------------------------------------

check("the same seed gives the same game, and other seeds don't", () => {
  const first = setupState(solveTheRiddle, seedFromNumber("SR", 5), {});
  assert.deepEqual(first, setupState(solveTheRiddle, seedFromNumber("SR", 5), {}));
  assert.notDeepEqual(first.fixed, setupState(solveTheRiddle, seedFromNumber("SR", 6), {}).fixed);
});

check("three truths miss one, two and three symbols, in order, and lore is always enough once one is known", () => {
  const lastRooms = new Set();
  for (let number = 0; number < 500; number += 1) {
    const { truths, beams } = setupState(solveTheRiddle, seedFromNumber("SR", number), {}).fixed;
    assert.equal(new Set(truths.map(String)).size, 3);
    assert.deepEqual(beams.map((beam) => { return beam.truth; }), [0, 1, 1, 2, 2, 2]);
    assert.ok(beams[1].slot < beams[2].slot);
    assert.deepEqual(beams.slice(3).map((beam) => { return beam.slot; }), [0, 1, 2]);
    // Every game has the same mix of rooms, and the long way is never first.
    const wanted = beams.map((beam) => { return ROOMS[beam.symbols.indexOf(truths[beam.truth][beam.slot])]; });
    const counts = ROOMS.map((room) => { return wanted.filter((other) => { return other === room; }).length; });
    assert.deepEqual([...counts].sort(), [1, 1, 2, 2]);
    assert.equal(counts[ROOMS.indexOf(R1)], 1);
    assert.notEqual(wanted[0], R1);
    // The order the lights can shine in side by side: a pair is never both right rooms, and three
    // are the two left ones, then a right one.
    assert.ok(ROOMS.indexOf(wanted[1]) < 2 || ROOMS.indexOf(wanted[2]) < 2);
    assert.deepEqual([wanted[3], wanted[4]].sort(), [L1, L2]);
    assert.ok([R1, R2].includes(wanted[5]));
    lastRooms.add(wanted[5]);
    // The wheels are drawn once for each truth, and hold everything it misses in different rooms.
    for (const [index, truth] of truths.entries()) {
      const own = beams.filter((beam) => { return beam.truth === index; });
      assert.ok(own.every((beam) => { return JSON.stringify(beam.symbols) === JSON.stringify(own[0].symbols); }));
      assert.equal(own[0].symbols.filter((symbol) => { return truth.includes(symbol); }).length, own.length);
    }
    beams.forEach((beam, round) => {
      const truth = truths[beam.truth];
      assert.equal(new Set(beam.symbols).size, 4);
      assert.ok(beam.symbols.includes(truth[beam.slot]));
      assert.ok(beam.symbols.every((symbol) => { return Object.hasOwn(SYMBOL_NAMES, symbol); }));
      assert.ok(ROOMS.includes(beam.speakerRoom));
      beam.turns.forEach((turn, node) => { assert.ok(turn < NODES[node].exits.length); });
      const missing = beams.slice(round).filter((other) => { return other.truth === beam.truth; }).map((other) => { return other.slot; });
      const shown = truth.map((symbol, slot) => {
        if (missing.includes(slot)) {
          return null;
        }
        return symbol;
      });
      const fitting = beam.symbols.filter((symbol) => { return isPossible(shown, beam.slot, symbol); });
      if (missing.length < 3) {
        assert.deepEqual(fitting, [truth[beam.slot]], `seed ${number}, beam ${round}`);
      }
    });
  }
  assert.equal(lastRooms.size, 2);
});

check("every truth and every symbol turns up, and each truth is made of known symbols", () => {
  const seen = new Set();
  for (let number = 0; number < 300; number += 1) {
    for (const truth of setupState(solveTheRiddle, seedFromNumber("SR", number), {}).fixed.truths) {
      seen.add(String(truth));
    }
  }
  assert.equal(seen.size, TRUTHS.length);
  assert.ok(TRUTHS.every((truth) => { return truth.length === 3 && truth.every((symbol) => { return Object.hasOwn(SYMBOL_NAMES, symbol); }); }));
});

check("every beam of many seeds can be solved from how its holders stand", () => {
  for (let number = 0; number < 500; number += 1) {
    const { truths, beams } = setupState(solveTheRiddle, seedFromNumber("SR", number), {}).fixed;
    for (const beam of beams) {
      const room = ROOMS[beam.symbols.indexOf(truths[beam.truth][beam.slot])];
      const way = shortestWay(room);
      const turns = [...beam.turns];
      let presses = 0;
      for (const { node, turn } of way) {
        while (turns[node] !== turn) {
          turns[node] = (turns[node] + 1) % NODES[node].exits.length;
          presses += 1;
        }
      }
      assert.ok(presses <= way.length * 2);
      const filled = way.map((step) => { return step.node; });
      const { end } = traceBeam(way[0].node, turns, (node) => { return filled.includes(node); });
      assert.deepEqual(end, { kind: "wheel", room });
      const dark = traceBeam(way[0].node, turns, () => { return false; });
      assert.equal(dark.end.kind, "socket", "it always takes a lens");
    }
  }
});

// ---------------------------------------------------------------------------
// Whole runs
// ---------------------------------------------------------------------------

check("a perfect run from views alone wins every beam and passes the judge", () => {
  const times = [];
  for (let number = 0; number < 60; number += 1) {
    const table = playFromViews(number);
    assert.deepEqual(table.session.state.results.map((result) => { return result.base; }), [1000, 1000, 1000, 1000, 1000, 1000], `seed ${number}`);
    assert.equal(table.view().isWon, true);
    assert.equal(table.view().hint, null);
    const judged = judge(solveTheRiddle, table.seed, {}, table.session.log, table.box.now);
    checkSolveTheRiddleRun(solveTheRiddle, judged.traceResult);
    assert.equal(judged.result.score, table.session.localResult().score);
    times.push(Math.round(table.box.now / 1000));
  }
  console.log(`     (with no thinking they took ${Math.min(...times)} to ${Math.max(...times)} s)`);
});

check("somebody who knows the lore solves everything too, and is quicker", () => {
  let withLore = 0;
  let without = 0;
  for (let number = 0; number < 30; number += 1) {
    const table = playFromViews(number, 0, true);
    assert.deepEqual(outcomes(table), ALL_WON);
    assert.ok(table.session.state.results.every((result) => { return result.base === 1000; }), "the lore is never wrong");
    withLore += table.box.now;
    without += playFromViews(number).box.now;
  }
  assert.ok(withLore < without);
});

check("somebody slower (over a second a move) still wins every beam", () => {
  const times = [];
  for (let number = 0; number < 40; number += 1) {
    const table = playFromViews(number, 1200);
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
    times.push(Math.round(table.box.now / 1000));
  }
  console.log(`     (they took ${Math.min(...times)} to ${Math.max(...times)} s)`);
});

check("a replay gives the same state at every step", () => {
  for (const number of [3, 4, 5]) {
    const table = playFromViews(number, 300);
    const first = evaluate(solveTheRiddle, table.seed, {}, table.session.log, { isStrict: true });
    const second = evaluate(solveTheRiddle, table.seed, {}, JSON.parse(JSON.stringify(table.session.log)), { isStrict: true });
    assert.deepEqual(first.traceResult.frames, second.traceResult.frames);
    assert.deepEqual(lastOf(first.traceResult.path).state, table.session.state);
  }
});

check("looking often or seldom gives the same state", () => {
  const table = started(4, party("Ana"));
  let often = table.session.state;
  for (let time = 0; time <= 300000; time += 70) {
    often = advanceTo(often, time);
  }
  assert.deepEqual(advanceTo(often, 300000), advanceTo(table.session.state, 300000));
});

check("moves and views never change the state they are given", () => {
  const table = started(8);
  const before = JSON.stringify(table.session.state);
  solveTheRiddle.apply(table.session.state, { k: "walk", a: 4, t: 900, g: 0 });
  solveTheRiddle.apply(table.session.state, { k: "light", n: 0, t: 900, g: 0 });
  viewFor(table.session.state, 0, 400000);
  assert.equal(JSON.stringify(table.session.state), before);
});

// ---------------------------------------------------------------------------
// Every move, taken and refused
// ---------------------------------------------------------------------------

check("nothing but the start works before the start, and it works once", () => {
  const table = makeTable(1, {});
  for (const move of [{ k: "walk", a: 4 }, { k: "light", n: 0 }, { k: "turn", n: 0 }, { k: "take" }, { k: "place", n: 9 }, { k: "shoot", n: 0 }]) {
    assert.equal(table.act(move), false);
  }
  assert.equal(autoAction(table.session.state, 90000), null, "it never starts by itself");
  assert.equal(table.act({ k: "go" }), true);
  assert.equal(table.act({ k: "go" }), false);
});

check("walking takes time for each step, and you can't walk to where you are", () => {
  const table = started(1);
  table.mustNot({ k: "walk", a: CENTRE });
  assert.equal(table.act({ k: "walk", a: L1 }), true);
  assert.equal(table.view().readyAt, table.box.now + 2 * STEP_MILLISECONDS);
  assert.deepEqual(table.view().seats[0].walk, { to: L1, at: table.box.now + STEP_MILLISECONDS });
  assert.equal(table.view().area, CENTRE, "you're there once you arrive, not before");
  assert.ok(table.view().nodes.every((node) => { return !node.canTurn && !node.canSwitch; }));
  table.wait(STEP_MILLISECONDS - 1);
  assert.equal(table.view().area, CENTRE);
  table.wait(1);
  assert.equal(table.view().area, LEFT_HALL, "through the hall between");
  table.wait(STEP_MILLISECONDS - 1);
  assert.equal(table.view().area, LEFT_HALL);
  assert.equal(table.view().rooms[0].symbol, null, "its wheel can't be read from outside");
  assert.equal(table.act({ k: "walk", a: L2 }), false, "still walking");
  table.wait(1);
  assert.equal(table.view().area, L1);
  assert.equal(table.view().seats[0].walk, null);
  assert.notEqual(table.view().rooms[0].symbol, null);
  assert.equal(table.act({ k: "walk", a: L2 }), true);
});

check("a last-moment step doesn't save you from the scythe, and it ends your walk", () => {
  const table = started(3);
  table.light(table.wrongRoom);
  table.wait(TORMENTOR_STEP_MILLISECONDS);
  const { strikeAt } = table.view().tormentor;
  table.wait(strikeAt - STEP_MILLISECONDS + 1 - table.box.now);
  assert.equal(table.act({ k: "walk", a: R1 }), true);
  table.wait(STEP_MILLISECONDS);
  assert.equal(table.view().slips, 1);
  assert.equal(table.view().area, CENTRE);
  assert.equal(table.view().seats[0].walk, null);
  assert.equal(table.view().readyAt, strikeAt + DAZED_MILLISECONDS);
  assert.ok(table.view().rooms.every((room) => { return room.area !== R1 || room.symbol === null; }));
});

check("after the start the first truth breaks up, as long as between two beams, and nobody can move", () => {
  const table = makeTable(3, {});
  const before = table.view().truth.symbols;
  assert.equal(table.act({ k: "go" }), true);
  assert.deepEqual(table.view().filled, { index: 0, symbols: before, slot: null });
  assert.equal(table.view().openAt, SETTLE_MILLISECONDS);
  assert.equal(table.view().hint, "settling");
  assert.equal(table.act({ k: "walk", a: L1 }), false);
  table.wait(SETTLE_MILLISECONDS);
  assert.equal(table.view().filled, null);
  assert.equal(table.act({ k: "walk", a: L1 }), true);
});

check("the same play time earns the same speed on every beam", () => {
  const table = started(3);
  for (let round = 0; round < 6; round += 1) {
    table.lay(table.rightRoom);
    table.go(CENTRE);
    table.wait(table.now.openAt + 60000 - table.box.now);
    table.must({ k: "light", n: clearWay(table.now.locks, table.rightRoom)[0].node });
    table.wait(SETTLE_MILLISECONDS);
  }
  const { turns } = table.session.localResult();
  assert.equal(new Set(turns.map((turn) => { return turn.speed; })).size, 1, JSON.stringify(turns));
  assert.equal(solveTheRiddle.turnTargetMilliseconds, 45000 + SETTLE_MILLISECONDS);
});

check("a wheel can't be read while it is still turning", () => {
  const table = started(3);
  table.lay(table.rightRoom);
  const way = shortestWay(table.rightRoom);
  // One lens on the way is turned last, with the light already on, from a side room.
  const last = way.find((step) => { return ROOMS.includes(NODES[step.node].area); });
  const sides = NODES[last.node].exits.length;
  table.go(NODES[last.node].area);
  table.must({ k: "turn", n: last.node });
  table.go(CENTRE);
  table.must({ k: "light", n: way[0].node });
  table.go(NODES[last.node].area);
  for (let turn = 1; turn < sides; turn += 1) {
    table.must({ k: "turn", n: last.node });
  }
  assert.equal(table.view().round, 1);
  assert.ok(ROOMS.includes(table.view().area));
  assert.ok(table.view().rooms.every((room) => { return room.symbol === null; }));
  table.wait(SETTLE_MILLISECONDS);
  assert.equal(table.view().rooms.filter((room) => { return room.symbol !== null; }).length, 1);
});

check("the Truthspeaker gives the symbol away, and only in his room", () => {
  const table = started(2);
  const room = table.now.fixed.beams[0].speakerRoom;
  table.mustNot({ k: "shoot", n: SPEAKER });
  const other = ROOMS.find((area) => { return area !== room; });
  table.go(other);
  table.mustNot({ k: "shoot", n: SPEAKER });
  assert.ok(!table.view().foes.some((foe) => { return foe.kind === "speaker"; }));
  table.go(room);
  for (let hit = 0; hit < SPEAKER_HITS; hit += 1) {
    assert.equal(table.view().revealed, null);
    assert.equal(table.view().hint, "riddle");
    table.must({ k: "shoot", n: SPEAKER });
  }
  const { truth, slot } = table.now.fixed.beams[0];
  assert.equal(table.view().revealed, table.now.fixed.truths[truth][slot]);
  assert.equal(table.view().lastEvent.kind, "revealed");
  table.mustNot({ k: "shoot", n: SPEAKER });
});

check("a Lens Bearer drops one lens, and the next comes once it has been picked up", () => {
  const table = started(2);
  table.mustNot({ k: "shoot", n: BEARER });
  table.mustNot({ k: "take" });
  table.go(L1);
  table.mustNot({ k: "take" });
  for (let hit = 0; hit < BEARER_HITS; hit += 1) {
    assert.equal(table.view().canTake, false);
    table.must({ k: "shoot", n: BEARER });
  }
  assert.equal(table.view().canTake, true);
  table.mustNot({ k: "shoot", n: BEARER });
  table.wait(BEARER_BACK_MILLISECONDS * 2);
  assert.equal(table.view().rooms[0].hasBearer, false, "nobody comes while the lens still lies there");
  table.must({ k: "take" });
  assert.equal(table.view().seats[0].isCarrying, true);
  assert.equal(table.view().canTake, false);
  table.wait(BEARER_BACK_MILLISECONDS - 1);
  assert.equal(table.view().rooms[0].hasBearer, false);
  table.wait(1);
  assert.equal(table.view().rooms[0].hasBearer, true);
  for (let hit = 0; hit < BEARER_HITS; hit += 1) {
    table.must({ k: "shoot", n: BEARER });
  }
  table.mustNot({ k: "take" });
  assert.equal(table.view().rooms[0].hasLens, true, "you can only carry one, so it stays there");
});

check("a lens goes into an empty socket where you stand, and nowhere else", () => {
  const table = started(2);
  table.go(L1);
  table.mustNot({ k: "place", n: 5 });
  table.fetch(L1);
  for (const node of [0, 26, 9, 31, -1]) {
    table.mustNot({ k: "place", n: node });
  }
  assert.equal(table.view().nodes[5].canPlace, true);
  table.must({ k: "place", n: 5 });
  assert.equal(table.view().nodes[5].hasLens, true);
  assert.equal(table.view().nodes[5].liveTurnsLeft, 3);
  assert.equal(table.view().seats[0].isCarrying, false);
  table.fetch(L1);
  assert.equal(table.view().nodes[5].canPlace, false);
  table.mustNot({ k: "place", n: 5 });
});

check("you turn what stands where you are; fixed lenses never move, and turning in the dark is free", () => {
  const table = started(2);
  table.mustNot({ k: "turn", n: 5 });
  table.mustNot({ k: "turn", n: 31 });
  table.go(L1);
  table.mustNot({ k: "turn", n: 26 });
  const before = table.view().nodes[5].turn;
  for (let turn = 0; turn < 6; turn += 1) {
    table.must({ k: "turn", n: 5 });
    assert.equal(table.view().nodes[5].turn, (before + turn + 1) % 3);
  }
  table.fetch(L1);
  table.must({ k: "place", n: 5 });
  for (let turn = 0; turn < 6; turn += 1) {
    table.must({ k: "turn", n: 5 });
  }
  assert.equal(table.view().nodes[5].hasLens, true);
  assert.equal(table.view().slips, 0);
});

check("a main lens is switched from the centre: on, off, or over to another", () => {
  const table = started(2);
  assert.equal(table.view().beam, null);
  table.must({ k: "light", n: 1 });
  assert.equal(table.view().beam.main, 1);
  assert.equal(table.view().nodes[1].isLit, true);
  table.must({ k: "light", n: 2 });
  assert.equal(table.view().beam.main, 2);
  assert.equal(table.view().nodes[1].isLit, false);
  table.must({ k: "light", n: 2 });
  assert.equal(table.view().beam, null);
  table.mustNot({ k: "light", n: 3 });
  table.go(L2);
  table.mustNot({ k: "light", n: 1 });
  assert.equal(table.view().nodes[1].canSwitch, false);
});

// A table with a lit beam from the left main lens through a placed lens in the left hall
// (node 9), whose light then ends at a socket or a lens but never at a wheel.
function liveLens(context = {}) {
  const table = started(2, context);
  table.fetch(L1);
  table.go(1);
  table.must({ k: "place", n: 9 });
  table.point(1, 1);
  table.must({ k: "light", n: 1 });
  assert.deepEqual(table.view().beam.path.slice(0, 2), [1, 9]);
  return table;
}

check("a lens in the live beam breaks at its third turn, and that's a slip", () => {
  const table = liveLens();
  table.go(1);
  table.must({ k: "turn", n: 9 });
  assert.equal(table.view().nodes[9].liveTurnsLeft, 2);
  table.must({ k: "turn", n: 9 });
  assert.equal(table.view().slips, 0);
  table.must({ k: "turn", n: 9 });
  assert.equal(table.view().nodes[9].hasLens, false);
  assert.equal(table.view().slips, 1);
  assert.equal(table.view().lastEvent.kind, "broke");
  assert.deepEqual(table.view().beam, { main: 1, path: [1], end: { kind: "socket", node: 9 } });
  table.go(CENTRE);
  for (let turn = 0; turn < 4; turn += 1) {
    table.must({ k: "turn", n: 1 });
  }
  assert.equal(table.view().beam.main, 1, "a main lens never breaks");
});

check("when a main lens goes out, the lenses its light went through are gone, and the others stay", () => {
  for (const next of [1, 0]) {
    const table = liveLens();
    table.fetch(L1);
    table.must({ k: "place", n: 5 });
    table.go(CENTRE);
    table.must({ k: "light", n: next });
    assert.equal(table.view().nodes[9].hasLens, false);
    assert.equal(table.view().nodes[5].hasLens, true);
    assert.equal(table.view().slips, 0);
  }
});

check("a whole truth fills in its symbol, clears the room and changes the wheels", () => {
  const table = started(3);
  const { truths, beams } = table.now.fixed;
  table.light(table.rightRoom);
  const view = table.view();
  assert.equal(view.round, 1);
  assert.deepEqual(table.now.results[0], { outcome: "won", base: 1000, wrongs: 0, slips: 0 });
  assert.equal(view.lastEvent.kind, "truth");
  assert.equal(view.openAt, table.box.now + SETTLE_MILLISECONDS);
  assert.deepEqual(view.filled, { index: 0, symbols: truths[0], slot: beams[0].slot });
  assert.equal(view.hint, "settling");
  assert.equal(table.act({ k: "walk", a: L1 }), false, "the wheels are still turning");
  assert.ok(view.nodes.every((node) => { return node.kind !== "socket" || !node.hasLens; }));
  assert.equal(view.beam, null);
  assert.ok(view.rooms.every((room) => { return room.symbol === null; }));
  table.wait(SETTLE_MILLISECONDS);
  assert.equal(table.view().filled, null);
  assert.equal(table.view().truth.symbols.filter((symbol) => { return symbol === null; }).length, 2);
  table.light(table.rightRoom);
  assert.equal(table.view().lastEvent.kind, "right", "that truth still misses one");
  assert.deepEqual(table.view().filled.symbols, table.view().truth.symbols);
});

// Everything about a table that a locked light must keep: how its lenses stand and shine.
function lockedPicture(table, lock) {
  const view = table.view();
  return JSON.stringify([
    view.locks.find((other) => { return other.round === lock.round; }),
    lock.path.map((node) => { return [table.now.turns[node], view.nodes[node].hasLens, view.nodes[node].isInBeam, view.nodes[node].isLocked]; }),
  ]);
}

check("a light that has found its wheel stays on and locked, and no wheel changes, until the truth is whole", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number);
    let kept = [];
    let symbols = null;
    while (!table.session.over) {
      const { truth } = table.now.fixed.beams[table.now.round];
      const { round } = table.now;
      if (table.view().isNewTruth) {
        kept = [];
        symbols = table.now.fixed.beams[round].symbols;
        assert.deepEqual(table.view().locks, []);
        assert.ok(table.view().nodes.every((node) => { return !node.isLocked && (node.kind !== "socket" || !node.hasLens); }));
      } else {
        assert.equal(table.view().locks.length, kept.length);
        assert.deepEqual(table.now.fixed.beams[round].symbols, symbols, "the wheels stay as they are");
      }
      // A wrong wheel first, with everything that brings: it breaks the wrong beam's lenses only.
      if (number % 4 === 0 && kept.length > 0 && table.wrongRoom !== undefined) {
        table.light(table.wrongRoom);
        assert.equal(table.view().wrongs, 1);
        // His scythe comes down once, and then he goes.
        table.wait(TORMENTOR_STEP_MILLISECONDS + TORMENTOR_WINDUP_MILLISECONDS);
        assert.equal(table.view().lastEvent.kind, "struck");
        while (table.view().tormentor !== null) {
          table.act({ k: "shoot", n: TORMENTOR });
          table.wait(50);
        }
      }
      const target = table.rightRoom;
      const way = table.lay(target);
      // What the others have seen of the wheels stays readable all along.
      const seenBefore = table.view().rooms.map((room) => { return room.symbol; });
      table.go(CENTRE);
      for (const { picture, lock } of kept) {
        assert.equal(lockedPicture(table, lock), picture);
      }
      table.must({ k: "light", n: way[0].node });
      assert.equal(table.now.results[round].outcome, "won");
      if (table.session.over || table.view().isNewTruth) {
        table.wait(SETTLE_MILLISECONDS);
        continue;
      }
      assert.equal(table.now.fixed.beams[table.now.round].truth, truth);
      table.view().rooms.forEach((room, index) => {
        assert.ok(seenBefore[index] === null || room.symbol === seenBefore[index], "and you can read them while the light runs");
      });
      const lock = lastOf(table.view().locks);
      assert.equal(lock.round, round);
      assert.equal(lock.main, way[0].node);
      assert.equal(lock.room, target);
      assert.equal(lock.isMoved, false, "the shortest ways never have to move");
      assert.equal(table.view().beam, null);
      assert.equal(table.view().nodes[lock.main].isLit, true);
      assert.equal(table.view().rooms.find((room) => { return room.area === target; }).isLit, true);
      kept.push({ lock, picture: lockedPicture(table, lock) });
      table.wait(SETTLE_MILLISECONDS);
      // Nothing you can do changes it: no turn, no lens, no switch.
      for (const node of lock.path) {
        table.go(NODES[node].area);
        const shown = table.view().nodes[node];
        assert.ok(!shown.canTurn && !shown.canPlace && !shown.canSwitch);
        for (const k of ["turn", "place", "light"]) {
          table.mustNot({ k, n: node });
        }
      }
    }
    assert.deepEqual(outcomes(table), ALL_WON);
    assert.equal(table.view().locks.length, 3, "at the end all three lights are on");
  }
});

check("whatever way a truth's lights lock, the next wheel can always be reached: every way, one after the other", () => {
  const pairs = [[L1, L2], [L2, L1], [L1, R1], [R1, L1], [L2, R1], [R1, L2], [L1, R2], [R2, L1], [L2, R2], [R2, L2]];
  const threes = [[L1, L2, R1], [L2, L1, R1], [L1, L2, R2], [L2, L1, R2]];
  // Every order of rooms that the draw really gives is among them.
  const known = new Set([...pairs, ...threes].map(String));
  for (let number = 0; number < 500; number += 1) {
    const { truths, beams } = setupState(solveTheRiddle, seedFromNumber("SR", number), {}).fixed;
    const wanted = beams.map((beam) => { return ROOMS[beam.symbols.indexOf(truths[beam.truth][beam.slot])]; });
    assert.ok(known.has(String(wanted.slice(1, 3))) && known.has(String(wanted.slice(3))), String(wanted));
  }
  let count = 0;
  let moved = 0;
  for (const rooms of [...pairs, ...threes]) {
    const follow = (index, locked) => {
      if (index === rooms.length) {
        count += 1;
        return;
      }
      const ways = waysTo(rooms[index]).filter((way) => { return way.path.every((node) => { return !locked.includes(node); }); });
      assert.ok(ways.length > 0, `${rooms}: no way to the wheel after ${locked}`);
      assert.ok(Math.min(...ways.map((way) => { return way.path.filter((node) => { return NODES[node].kind === "socket"; }).length; })) <= 3, "and never more than three lenses");
      for (const way of ways) {
        const turns = NODES.map(() => { return 0; });
        way.path.forEach((node, step) => { turns[node] = way.turns[step]; });
        const kept = wayThatLeavesRoom(rooms[index], way.path, turns, locked, rooms.slice(index + 1));
        assert.equal(kept.path[0], way.path[0], "it always shines from the same main lens");
        assert.ok(canReachAll(rooms.slice(index + 1), [...locked, ...kept.path]));
        if (kept.isMoved) {
          moved += 1;
          assert.ok(way.path.filter((node) => { return NODES[node].kind === "socket"; }).length >= 4, "only long ways move");
          assert.ok(kept.path.length < way.path.length);
        } else {
          assert.deepEqual(kept.path, way.path);
        }
        follow(index + 1, [...locked, ...kept.path]);
      }
    };
    follow(0, []);
  }
  console.log(`     (${count} chains of ways, and ${moved} lights that had to move)`);
});

// Two different lights through one lens can't be, so every pair of ways is checked in play too:
// builds `way` in a state for the beam in play and switches its main lens on.
function sendBy(state, way) {
  const ready = cloneState(state);
  way.path.forEach((node, step) => {
    ready.turns[node] = way.turns[step];
    if (NODES[node].kind === "socket") {
      ready.lenses[node] = { liveTurns: 0 };
    }
  });
  ready.areas[0] = CENTRE;
  ready.walks[0] = null;
  const time = Math.max(ready.t, ready.openAt, ready.freeAt[0], ready.dazedUntil[0]);
  return solveTheRiddle.apply(ready, { k: "light", n: way.path[0], t: time, g: 0 });
}

check("real games end well by any legal way to each wheel, plain or long", () => {
  let count = 0;
  let moved = 0;
  for (let number = 0; number < 60; number += 1) {
    const first = started(number).now;
    for (let pick = 0; pick < 40; pick += 1) {
      let state = first;
      while (state.phase === "beam") {
        const { truth, slot, symbols } = state.fixed.beams[state.round];
        const room = ROOMS[symbols.indexOf(state.fixed.truths[truth][slot])];
        const locked = state.locks.flatMap((lock) => { return lock.path; });
        const ways = waysTo(room).filter((way) => { return way.path.every((node) => { return !locked.includes(node); }); });
        assert.ok(ways.length > 0);
        // The long ways come last in the list, and half of the picks go for them.
        let choice = (pick * 7 + state.round * 13) % ways.length;
        if (pick % 2 === 1) {
          choice = ways.length - 1 - (choice % Math.min(ways.length, 12));
        }
        const before = state;
        state = sendBy(state, ways[choice]);
        assert.equal(state.results[before.round].outcome, "won");
        if (state.locks.length > 0) {
          const lights = state.locks.flatMap((lock) => { return lock.path; });
          assert.equal(new Set(lights).size, lights.length, "no lens is in two lights");
          assert.deepEqual(state.locks.slice(0, before.locks.length), before.locks);
          for (const lock of state.locks) {
            const beam = traceBeam(lock.main, state.turns, (node) => { return NODES[node].kind !== "socket" || state.lenses[node] !== null; });
            assert.deepEqual(beam, { path: lock.path, end: { kind: "wheel", room: lock.room } });
          }
          moved += Number(lastOf(state.locks).isMoved);
        }
      }
      count += 1;
    }
  }
  assert.ok(moved > 0);
  console.log(`     (${count} games, ${moved} lights moved)`);
});

check("another light stops at a locked lens, does nothing at a lit wheel, and can go out again", () => {
  // A truth that starts with the lower right room, whose wheel two different lenses look at.
  let table = null;
  for (let number = 0; table === null; number += 1) {
    const candidate = started(number);
    candidate.light(candidate.rightRoom);
    candidate.wait(SETTLE_MILLISECONDS);
    if (candidate.rightRoom === R1) {
      table = candidate;
    }
  }
  const state = table.now;
  const byUpper = waysTo(R1).find((way) => { return String(way.path) === "2,8,28,19,20"; });
  const locked = advanceTo(sendBy(state, byUpper), state.t + 60000);
  assert.equal(locked.locks.length, 1);
  // From the front through the other lens to the same wheel.
  const byLower = waysTo(R1).find((way) => { return String(way.path) === "0,6,27,18,29,30,21"; });
  const again = sendBy(locked, byLower);
  assert.equal(again.round, locked.round);
  assert.equal(again.wrongs, 0);
  assert.equal(again.tormentor, null);
  assert.equal(again.lit, 0);
  assert.deepEqual(viewFor(again, 0, again.t).beam.end, { kind: "wheel", room: R1 });
  // Turned towards the locked lens, it stops there, and switching it off leaves the lock alone.
  const turned = cloneState(again);
  turned.turns[18] = 1;
  assert.deepEqual(viewFor(turned, 0, turned.t).beam.end, { kind: "locked", node: 19 });
  const dark = solveTheRiddle.apply(turned, { k: "light", n: 0, t: turned.freeAt[0], g: 0 });
  assert.equal(dark.lit, null);
  assert.equal(dark.lenses[18], null);
  assert.deepEqual(dark.locks, locked.locks);
  assert.ok([19, 20].every((node) => { return dark.lenses[node] !== null; }));
});

check("time running out keeps the lights that are locked, and the lenses that are set", () => {
  const table = started(3);
  table.light(table.rightRoom);
  table.wait(SETTLE_MILLISECONDS);
  table.light(table.rightRoom);
  table.wait(SETTLE_MILLISECONDS);
  table.light(table.rightRoom);
  table.wait(SETTLE_MILLISECONDS);
  assert.equal(table.now.round, 3);
  table.light(table.rightRoom);
  table.wait(SETTLE_MILLISECONDS);
  const { locks } = table.view();
  const first = clearWay(locks, table.rightRoom)[1];
  table.fetch(L1);
  table.point(first.node, first.turn);
  table.must({ k: "place", n: first.node });
  table.wait(table.view().endsAt - table.box.now, 2000);
  assert.equal(table.now.results[4].outcome, "lost");
  assert.deepEqual(table.view().locks, locks);
  assert.equal(table.view().nodes[first.node].hasLens, true);
  table.wait(SETTLE_MILLISECONDS);
  table.light(table.rightRoom);
  assert.equal(table.now.results[5].outcome, "won");
});

check("a run saved under the old rules is refused politely, never half played", () => {
  // A log as the first version of the game wrote it (seed SR number 0, played from views).
  const saved = JSON.parse(readFileSync(new URL("./fixtures/solve-the-riddle-rules-1.json", import.meta.url), "utf8"));
  assert.throws(() => { evaluate(solveTheRiddle, saved.seed, saved.context, saved.log); }, (error) => { return error.code === "bad_action"; });
});

check("the lenses on the floor and in your hand stay with you for the next beam", () => {
  const table = started(3);
  table.lay(table.rightRoom);
  const room = ROOMS.find((area) => { return table.now.bearers[ROOMS.indexOf(area)].hits > 0; });
  table.fetch(room);
  table.go(CENTRE);
  table.must({ k: "light", n: shortestWay(table.rightRoom)[0].node });
  assert.equal(table.view().round, 1);
  assert.equal(table.view().seats[0].isCarrying, true);
});

check("a wrong wheel breaks the lenses, costs 200 and brings a Tormentor", () => {
  const table = started(3);
  table.light(table.wrongRoom);
  const view = table.view();
  assert.equal(view.round, 0);
  assert.equal(view.wrongs, 1);
  assert.equal(view.beam, null);
  assert.equal(view.lastEvent.kind, "wrong");
  assert.ok(view.nodes.every((node) => { return node.kind !== "socket" || !node.hasLens; }));
  assert.equal(view.tormentor.area, CENTRE);
  assert.equal(view.tormentor.hits, SOLO_TORMENTOR_HITS);
  assert.equal(view.hint, "tormentor");
  for (let hit = 0; hit < SOLO_TORMENTOR_HITS; hit += 1) {
    table.must({ k: "shoot", n: TORMENTOR });
  }
  assert.equal(table.view().tormentor, null);
  assert.equal(table.view().lastEvent.kind, "banished");
  table.mustNot({ k: "shoot", n: TORMENTOR });
  table.light(table.rightRoom);
  assert.equal(table.now.results[0].base, 800);
});

check("the Tormentor follows you, and his scythe costs you the lens you carry", () => {
  const table = started(3);
  table.light(table.wrongRoom);
  const away = table.box.now;
  table.go(L1);
  table.wait(away + TORMENTOR_STEP_MILLISECONDS - table.box.now);
  assert.notEqual(table.view().tormentor.area, CENTRE);
  table.mustNot({ k: "shoot", n: TORMENTOR });
  table.fetch(L1);
  while (table.view().tormentor.strikeAt === null) {
    table.wait(50);
  }
  assert.equal(table.view().tormentor.area, L1);
  const { strikeAt } = table.view().tormentor;
  assert.ok(strikeAt - table.box.now > TORMENTOR_WINDUP_MILLISECONDS - 51);
  table.wait(strikeAt - table.box.now);
  assert.equal(table.view().lastEvent.kind, "struck");
  assert.equal(table.view().seats[0].isCarrying, false);
  assert.equal(table.view().slips, 1);
  assert.equal(table.act({ k: "walk", a: CENTRE }), false);
  assert.equal(table.view().readyAt, strikeAt + DAZED_MILLISECONDS);
  table.wait(DAZED_MILLISECONDS);
  assert.equal(table.act({ k: "walk", a: CENTRE }), true);
});

check("whoever leaves in time isn't hit", () => {
  const table = started(3);
  table.light(table.wrongRoom);
  table.wait(TORMENTOR_STEP_MILLISECONDS);
  const { strikeAt } = table.view().tormentor;
  assert.equal(strikeAt, table.now.t + TORMENTOR_WINDUP_MILLISECONDS);
  table.go(R1);
  table.wait(strikeAt - table.box.now);
  assert.equal(table.view().slips, 0);
  assert.equal(table.view().tormentor.strikeAt, null);
});

check("time running out loses the beam at its exact moment, and the game goes on to its end", () => {
  const table = started(6);
  const { endsAt } = table.view();
  assert.equal(endsAt, SETTLE_MILLISECONDS + BEAM_MILLISECONDS);
  const { truths, beams } = table.now.fixed;
  assert.equal(advanceTo(table.session.state, endsAt - 1).round, 0);
  assert.equal(advanceTo(table.session.state, endsAt).round, 1);
  assert.equal(autoAction(table.session.state, endsAt - 1), null);
  assert.deepEqual(autoAction(table.session.state, endsAt), { k: "w", t: endsAt, g: 0 });
  table.wait(BEAM_MILLISECONDS);
  assert.deepEqual(table.now.results[0], { outcome: "lost", base: 0, wrongs: 0, slips: 0 });
  assert.equal(table.view().lastEvent.kind, "late");
  assert.deepEqual(table.view().filled, { index: 0, symbols: truths[0], slot: beams[0].slot });
  table.wait(WHOLE_RUN, 2000);
  assert.equal(table.session.over, true);
  assert.equal(table.view().isWon, false);
  assert.equal(table.view().endsAt, null);
  assert.deepEqual(table.view().truth.symbols, truths[2]);
  assert.equal(table.session.localResult().score, 0);
  const judged = judge(solveTheRiddle, table.seed, {}, table.session.log, table.box.now);
  checkSolveTheRiddleRun(solveTheRiddle, judged.traceResult);
});

check("a move at the very end of a beam doesn't count for the lost one", () => {
  const table = started(6);
  table.lay(table.rightRoom);
  table.go(CENTRE);
  table.box.now = table.view().endsAt;
  assert.equal(table.act({ k: "light", n: shortestWay(table.rightRoom)[0].node }), false);
  table.wait(200);
  assert.equal(table.session.state.results[0].outcome, "lost");
});

check("points stay between 0 and 1000 whatever goes wrong", () => {
  const table = started(3);
  table.lay(table.rightRoom);
  table.go(CENTRE);
  table.wait(table.view().readyAt - table.box.now);
  const move = { k: "light", n: shortestWay(table.rightRoom)[0].node, t: table.box.now, g: 0 };
  for (const [wrongs, slips, base] of [[0, 0, 1000], [1, 1, 725], [4, 2, 50], [5, 0, 0], [9, 30, 0]]) {
    const state = cloneState(table.now);
    state.wrongs = wrongs;
    state.slips = slips;
    assert.equal(solveTheRiddle.turnOutcome(solveTheRiddle.apply(state, move), 0).base, base);
  }
  assert.equal(solveTheRiddle.turnOutcome(table.now, 5).base, 0);
});

// ---------------------------------------------------------------------------
// What a player may see
// ---------------------------------------------------------------------------

// The same state with everything changed that `seat` can't know yet.
function withOtherSecrets(state, seat) {
  const copy = JSON.parse(JSON.stringify(state));
  const round = state.round;
  copy.fixed.botSeed = 12345;
  copy.fixed.beams.forEach((beam, index) => {
    if (index < round) {
      return;
    }
    if (index > round || state.phase === "intro") {
      beam.symbols.reverse();
      beam.speakerRoom = L1;
      beam.turns = NODES.map(() => { return 0; });
      return;
    }
    if (!state.isRevealed) {
      copy.fixed.truths[beam.truth][beam.slot] = "unknown";
    }
    beam.symbols = beam.symbols.map((symbol, room) => {
      if (state.seen[seat].includes(ROOMS[room])) {
        return symbol;
      }
      return `unseen ${room}`;
    });
    if (state.speaker !== null && beam.speakerRoom !== state.areas[seat]) {
      beam.speakerRoom = ROOMS.find((room) => { return room !== state.areas[seat] && room !== beam.speakerRoom; });
    }
  });
  copy.fixed.beams.slice(round + 1).forEach((beam) => {
    copy.fixed.truths[beam.truth][beam.slot] = "later";
  });
  return copy;
}

check("a view is the same whatever the things are that you can't know", () => {
  let compared = 0;
  for (let number = 0; number < 12; number += 1) {
    const table = playFromViews(number, 100);
    const { frames } = evaluate(solveTheRiddle, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
    for (const { state } of frames) {
      if (state.phase === "done") {
        continue;
      }
      assert.deepEqual(viewFor(withOtherSecrets(state, 0), 0, state.t), viewFor(state, 0, state.t));
      compared += 1;
    }
  }
  assert.ok(compared > 1000);
});

check("in a party you only know the wheels you have seen yourself", () => {
  let hasDifference = false;
  const table = started(5, party("Ana", "Ben"));
  table.go(L1, 1);
  assert.notEqual(table.view(1).rooms[0].symbol, null);
  assert.equal(table.view(0).rooms[0].symbol, null);
  for (let time = 0; time < 300000; time += 1500) {
    const state = advanceTo(table.session.state, time);
    if (state.phase === "done") {
      break;
    }
    for (const seat of [0, 1]) {
      const view = viewFor(state, seat, time);
      assert.deepEqual(viewFor(withOtherSecrets(state, seat), seat, time), view);
      view.rooms.forEach((room) => {
        // Within a truth the wheels never turn, so they can be read all along.
        assert.equal(room.symbol !== null, (state.t >= state.openAt || !view.isNewTruth) && state.seen[seat].includes(room.area));
      });
    }
    hasDifference = hasDifference || JSON.stringify(state.seen[0]) !== JSON.stringify(state.seen[1]);
  }
  assert.ok(hasDifference);
});

check("no view holds the seeds or the beams to come, and nothing of the riddle shows before the start", () => {
  const text = JSON.stringify(started(4).view());
  for (const secret of ["fixed", "botSeed", "beams", "speakerRoom", "truths", "seen"]) {
    assert.ok(!text.includes(`"${secret}":`), secret);
  }
  const first = makeTable(4, {}).view();
  for (let number = 0; number < 30; number += 1) {
    assert.deepEqual(makeTable(number, {}).view(), first, "every seed looks the same before the start");
  }
  assert.ok(first.truth.symbols.every((symbol) => { return symbol !== null; }));
  assert.equal(first.hint, "start");
});

// The way that is nearest to done, from a view alone.
function wayFromView(view, target) {
  return bestWay(target, view.nodes.map((node) => { return node.turn; }), (node) => { return view.nodes[node].hasLens; }, (node) => { return view.nodes[node].isLocked; });
}

// Whether a way, with its turns by node, keeps clear of every locked light.
function isWayClear(locks, way) {
  return locks.every((lock) => {
    return lock.path.every((node) => { return way.turns[node] === undefined; });
  });
}

// Sets the state up as if a player had built `count` lenses of a way (all of them when it
// is left out) towards a room: the lenses set and turned right, everything else as it is.
function built(state, way, count = Infinity) {
  const copy = cloneState(state);
  copy.placedAt = state.t;
  copy.lenses = copy.lenses.map((lens, node) => {
    if (state.locks.some((lock) => { return lock.path.includes(node); })) {
      return lens;
    }
    return null;
  });
  let left = count;
  for (const [key, turn] of Object.entries(way.turns)) {
    const node = Number(key);
    if (NODES[node].kind !== "socket") {
      copy.turns[node] = turn;
    } else if (left > 0) {
      copy.turns[node] = turn;
      copy.lenses[node] = { liveTurns: 0 };
      left -= 1;
    }
  }
  return copy;
}

check("the hint is right whatever way somebody builds: every way of up to four lenses, to every room", () => {
  let count = 0;
  const met = new Set();
  for (let number = 0; number < 200 && met.size < ROOMS.length; number += 1) {
    const table = started(number);
    // R1 is never wanted first, so its beam is played to.
    while (met.has(table.rightRoom) && !table.session.over) {
      table.light(table.rightRoom);
      table.wait(SETTLE_MILLISECONDS);
      if (table.session.over) {
        break;
      }
    }
    if (table.session.over) {
      continue;
    }
    const room = table.rightRoom;
    met.add(room);
    table.go(table.now.fixed.beams[table.now.round].speakerRoom);
    while (table.view().revealed === null) {
      table.must({ k: "shoot", n: SPEAKER });
    }
    table.go(room);
    table.go(CENTRE);
    // Once with the lights that are locked by now, and once as if those beams had run out of time.
    const alone = cloneState(table.now);
    alone.locks = [];
    for (const base of [table.now, alone]) {
      const ways = [0, 1, 2].flatMap(everyWay).filter((entry) => {
        return entry.room === room && entry.lenses <= 4 && isWayClear(base.locks, entry);
      });
      for (const way of ways) {
        count += 1;
        const ready = built(base, way);
        assert.equal(viewFor(ready, 0, ready.t).hint, "light", JSON.stringify(way));
        // With one of its lenses looking elsewhere only a turn is missing, or another way is ready.
        for (const key of Object.keys(way.turns)) {
          const node = Number(key);
          if (NODES[node].kind === "fixed") {
            continue;
          }
          const crooked = cloneState(ready);
          crooked.turns[node] = (crooked.turns[node] + 1) % NODES[node].exits.length;
          const isReadyAnyway = [0, 1, 2].some((other) => {
            const { end } = traceBeam(other, crooked.turns, (place) => { return NODES[place].kind !== "socket" || crooked.lenses[place] !== null; }, (place) => {
              return crooked.locks.some((lock) => { return lock.path.includes(place); });
            });
            return end.kind === "wheel" && end.room === room;
          });
          let expected = "turn";
          if (isReadyAnyway) {
            expected = "light";
          }
          assert.equal(viewFor(crooked, 0, crooked.t).hint, expected, JSON.stringify(way));
        }
        const partly = built(base, way, 1);
        assert.equal(viewFor(partly, 0, partly.t).hint, "lens", JSON.stringify(way));
        const holding = cloneState(partly);
        holding.carrying[0] = true;
        assert.equal(viewFor(holding, 0, holding.t).hint, "place", JSON.stringify(way));
      }
    }
  }
  assert.equal(met.size, ROOMS.length);
  assert.ok(count > 40);
  console.log(`     (${count} ways)`);
});

check("bestWay never asks for more lenses or turns than another way would", () => {
  for (let number = 0; number < 60; number += 1) {
    const { turns } = setupState(solveTheRiddle, seedFromNumber("SR", number), {});
    // Some lenses are set already, others in each game.
    const isSet = (node) => { return NODES[node].kind !== "socket" || (node * 7 + number) % 5 === 0; };
    for (const room of ROOMS) {
      const work = (steps) => {
        return steps.reduce((sum, { node, turn }) => {
          const sides = NODES[node].exits.length;
          let cost = (turn - turns[node] + sides) % sides;
          if (!isSet(node)) {
            cost += 1000;
          }
          return sum + cost;
        }, 0);
      };
      const all = [0, 1, 2].flatMap(everyWay).filter((way) => { return way.room === room; }).map((way) => {
        return work(Object.entries(way.turns).map(([node, turn]) => { return { node: Number(node), turn }; }));
      });
      assert.equal(work(bestWay(room, turns, isSet)), Math.min(...all));
    }
  }
});

check("somebody who solves it by lore gets hints too, but only once a lens is set", () => {
  let count = 0;
  for (let number = 0; number < 30; number += 1) {
    const table = started(number);
    const room = table.rightRoom;
    table.go(room);
    if (table.view().rooms.find((entry) => { return entry.area === room; }).symbol === null) {
      continue;
    }
    assert.equal(table.view().hint, "riddle", "seeing the right wheel isn't given away");
    const way = shortestWay(room);
    const first = way[1];
    table.fetch(room);
    assert.equal(table.view().hint, "riddle");
    table.point(first.node, first.turn);
    table.must({ k: "place", n: first.node });
    assert.equal(table.view().revealed, null);
    assert.ok(["lens", "take"].includes(table.view().hint), table.view().hint);
    table.lay(room);
    table.go(CENTRE);
    assert.equal(table.view().hint, "light");
    table.must({ k: "light", n: way[0].node });
    assert.equal(table.view().round, 1);
    count += 1;
  }
  assert.equal(count, 30);
  // With a wheel that doesn't fit, and with a truth that shows nothing, it stays "riddle".
  const table = started(3);
  table.go(table.wrongRoom);
  table.fetch(table.wrongRoom);
  const wrongWay = shortestWay(table.wrongRoom);
  table.point(wrongWay[1].node, wrongWay[1].turn);
  table.must({ k: "place", n: wrongWay[1].node });
  if (table.view().rooms.find((entry) => { return entry.area === table.rightRoom; }).symbol === null) {
    assert.equal(table.view().hint, "riddle");
  }
});

check("the hints can always be followed, all the way to the end", () => {
  const met = new Set();
  // Does what the hint says, in the plainest way.
  const follow = (view) => {
    const doIn = (area, move) => {
      if (view.area !== area) {
        return { k: "walk", a: area };
      }
      return move;
    };
    if (view.hint === "tormentor") {
      return { k: "shoot", n: TORMENTOR };
    }
    if (view.hint === "riddle" || view.hint === "wheel") {
      return viewPlayer(view, false);
    }
    const target = view.rooms.find((room) => { return room.symbol === view.revealed; }).area;
    const way = wayFromView(view, target);
    if (view.hint === "light") {
      return doIn(CENTRE, { k: "light", n: way[0].node });
    }
    if (view.hint === "turn") {
      const crooked = way.find((step) => { return view.nodes[step.node].turn !== step.turn; });
      return doIn(NODES[crooked.node].area, { k: "turn", n: crooked.node });
    }
    if (view.hint === "place") {
      const empty = way.find((step) => { return !view.nodes[step.node].hasLens; });
      return doIn(NODES[empty.node].area, { k: "place", n: empty.node });
    }
    if (view.hint === "take") {
      return { k: "take" };
    }
    assert.equal(view.hint, "lens");
    const room = view.rooms.find((entry) => { return entry.hasBearer || entry.hasLens; });
    return doIn(room.area, { k: "shoot", n: BEARER });
  };
  for (let number = 0; number < 30; number += 1) {
    const table = started(number);
    if (number % 3 === 0) {
      table.light(table.wrongRoom);
    }
    while (!table.session.over) {
      const view = table.view();
      met.add(view.hint);
      if (view.hint === "settling" || table.box.now < view.readyAt) {
        table.wait(50);
        continue;
      }
      const move = follow(view);
      assert.equal(table.act(move), true, `${view.hint}: ${JSON.stringify(move)}`);
    }
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
  }
  met.add("start");
  assert.deepEqual([...met].sort(), [...HINT_CODES].sort());
});

check("what a view says you can do is just what the rules allow", () => {
  const table = playFromViews(7, 200);
  const { frames } = evaluate(solveTheRiddle, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
  for (const { state } of frames) {
    if (state.phase !== "beam") {
      continue;
    }
    const time = viewFor(state, 0, state.t).readyAt;
    const view = viewFor(state, 0, time);
    if (view.readyAt > time) {
      continue;
    }
    const isValid = (move) => { return solveTheRiddle.validAction(state, { ...move, t: time, g: 0 }); };
    view.nodes.forEach((node) => {
      assert.equal(isValid({ k: "turn", n: node.index }), node.canTurn);
      assert.equal(isValid({ k: "place", n: node.index }), node.canPlace);
      assert.equal(isValid({ k: "light", n: node.index }), node.canSwitch);
    });
    assert.equal(isValid({ k: "take" }), view.canTake);
    for (const target of [SPEAKER, BEARER, TORMENTOR]) {
      assert.equal(isValid({ k: "shoot", n: target }), view.foes.some((foe) => { return foe.target === target; }));
    }
  }
});

// ---------------------------------------------------------------------------
// Parties and bots
// ---------------------------------------------------------------------------

check("two bots win around somebody who does nothing, on every seed", () => {
  const times = [];
  for (let number = 0; number < 150; number += 1) {
    const table = started(number, party("Ana"));
    table.wait(WHOLE_RUN, 2000);
    assert.equal(table.session.over, true);
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
    assert.ok(table.session.state.results.every((result) => { return result.base === 1000; }));
    times.push(Math.round(table.box.now / 1000));
  }
  console.log(`     (they took ${Math.min(...times)} to ${Math.max(...times)} s)`);
});

// Runs a party step by step and calls look(before, after) at every bot step.
function watchBots(table, look) {
  let state = table.session.state;
  while (state.phase === "beam") {
    const next = Math.min(...state.botAt.filter((time) => { return time !== null; }));
    const before = advanceTo(state, next - 1);
    state = advanceTo(state, next);
    look(before, state);
  }
}

check("bots only go by what somebody has seen", () => {
  let firstWalks = 0;
  let straight = 0;
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, party("Ana"));
    // The same game with every hidden thing somewhere else plays the same until a bot looks.
    const other = cloneState(table.session.state);
    other.fixed = JSON.parse(JSON.stringify(other.fixed));
    other.fixed.beams[0].speakerRoom = ROOMS[(ROOMS.indexOf(other.fixed.beams[0].speakerRoom) + 1) % 4];
    other.fixed.beams[0].symbols.reverse();
    const startTime = table.now.t;
    for (let time = startTime; time < startTime + 20000; time += 100) {
      const first = advanceTo(table.session.state, time);
      const second = advanceTo(other, time);
      if (first.seen.some((areas) => { return areas.length > 0; })) {
        break;
      }
      assert.deepEqual(second.areas, first.areas);
      assert.deepEqual(second.walks, first.walks);
    }
    watchBots(table, (before, after) => {
      const data = before.fixed.beams[before.round];
      const seen = new Set(before.seen.flat());
      after.walks.forEach((walk, seat) => {
        if (walk === null || before.walks[seat] !== null || after.round !== before.round) {
          return;
        }
        if (seen.size === 0) {
          firstWalks += 1;
          straight += Number(walk.to === data.speakerRoom);
        }
      });
      after.lenses.forEach((lens, node) => {
        if (lens !== null && before.lenses[node] === null && after.round === before.round) {
          const wanted = before.fixed.truths[data.truth][data.slot];
          assert.ok(before.isRevealed && seen.has(ROOMS[data.symbols.indexOf(wanted)]), "no lens before the wheel was seen");
        }
      });
    });
  }
  assert.ok(straight < firstWalks * 0.45, `${straight} of ${firstWalks} first walks went straight to him`);
});

check("bots leave the light to a person, say when it can go on, and switch it only after a long wait", () => {
  for (let number = 0; number < 20; number += 1) {
    const table = started(number, party("Ana"));
    let state = table.session.state;
    while (state.call === null) {
      state = advanceTo(state, state.t + 50);
      assert.equal(state.round, 0, "never without a call");
    }
    assert.equal(state.lastEvent.kind, "ready");
    const view = viewFor(state, 0, state.t);
    assert.deepEqual(view.call, state.call);
    assert.equal(view.hint, "light", "everybody has heard it");
    assert.equal(advanceTo(state, state.call.at + LIGHT_WAIT_MILLISECONDS - 1).round, 0);
    assert.equal(advanceTo(state, state.call.at + LIGHT_WAIT_MILLISECONDS + 15000).round, 1);
    // A person who switches it on wins the beam.
    const move = { k: "light", n: view.call.main, t: view.t, g: 0 };
    assert.equal(solveTheRiddle.apply(state, move).results[0].outcome, "won");
    // A person who turns that main lens away takes the call back, and the bots put it right again.
    const turned = solveTheRiddle.apply(state, { k: "turn", n: view.call.main, t: view.t, g: 0 });
    assert.equal(turned.call, null);
    assert.equal(advanceTo(turned, turned.t + 90000).results[0].outcome, "won");
  }
});

check("a slow person with two bots still has plenty to do", () => {
  let finishedByPerson = 0;
  let placedByPerson = 0;
  for (let number = 0; number < 20; number += 1) {
    const table = started(number, party("Ana"));
    const beams = new Set();
    while (!table.session.over) {
      const view = table.view();
      const move = viewPlayer(view, false);
      if (move === null || table.box.now < view.readyAt + 2000 || !table.act(move)) {
        table.wait(50);
        continue;
      }
      if (move.k === "place") {
        beams.add(view.round);
      }
      if (table.session.state.round > view.round) {
        finishedByPerson += 1;
      }
    }
    assert.deepEqual(outcomes(table), ALL_WON);
    placedByPerson += beams.size;
  }
  console.log(`     (of 120 beams the person finished ${finishedByPerson} and set a lens in ${placedByPerson})`);
  assert.ok(finishedByPerson > 80 && placedByPerson > 60);
});

check("somebody who builds a way of their own isn't undone by the bots", () => {
  let finishedByPerson = 0;
  for (let number = 0; number < 24; number += 1) {
    const table = started(number, party("Ana"));
    while (!table.session.over) {
      const view = table.view();
      let move = viewPlayer(view, false);
      const known = view.rooms.find((room) => { return view.revealed !== null && room.symbol === view.revealed; });
      if (known !== undefined && !view.foes.some((foe) => { return foe.target === TORMENTOR; })) {
        const ways = [0, 1, 2].flatMap(everyWay).filter((way) => { return way.room === known.area && way.lenses <= 4 && isWayClear(view.locks, way); });
        const own = Object.entries(ways[number % ways.length].turns).map(([node, turn]) => { return { node: Number(node), turn }; });
        const turnable = own.filter((step) => { return NODES[step.node].kind !== "fixed"; });
        move = layFromView(view, known.area, turnable.sort((first, second) => { return first.node - second.node; }));
      }
      if (move === null || table.box.now < view.readyAt + 1500 || !table.act(move)) {
        table.wait(100);
        continue;
      }
      if (table.session.state.round > view.round) {
        finishedByPerson += 1;
      }
    }
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
  }
  assert.ok(finishedByPerson > 72, `the person finished ${finishedByPerson} of 144`);
});

check("bots don't wait for a person who holds on to a lens", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, party("Ana"));
    table.fetch(L1);
    table.wait(WHOLE_RUN, 2000);
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
  }
});

check("bots get over a wrong wheel, a Tormentor and somebody who leaves", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, party("Ana", "Ben", "Cal"));
    table.light(table.wrongRoom);
    assert.equal(table.view().tormentor.hits, TEAM_TORMENTOR_HITS);
    assert.equal(table.act(solveTheRiddle.coop.leaveAction(0)), true);
    assert.equal(table.act(solveTheRiddle.coop.leaveAction(1)), true);
    assert.equal(table.act(solveTheRiddle.coop.leaveAction(2)), false, "the last person can't be replaced");
    assert.equal(table.act(solveTheRiddle.coop.leaveAction(0)), false, "nor a bot");
    assert.equal(table.act({ k: "walk", a: L1 }, 0), false, "a leaver can't play on");
    table.wait(WHOLE_RUN, 2000);
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}: ${JSON.stringify(table.session.state.results)}`);
  }
});

check("only a person's mistakes cost a party points", () => {
  const table = started(3, party("Ana", "Ben", "Cal"));
  table.light(table.wrongRoom);
  assert.equal(table.view().wrongs, 1);
  table.act(solveTheRiddle.coop.leaveAction(0));
  table.act(solveTheRiddle.coop.leaveAction(1));
  const before = table.view(2).slips;
  table.wait(TORMENTOR_STEP_MILLISECONDS + TORMENTOR_WINDUP_MILLISECONDS + 100);
  const hit = table.now.areas.filter((area) => { return area === CENTRE; }).length;
  assert.ok(hit > 0);
  assert.ok(table.view(2).slips - before <= 1);
});

check("three people share the work", () => {
  const table = started(1, party("Ana", "Ben", "Cal"));
  assert.equal(table.now.botAt.every((time) => { return time === null; }), true);
  const target = table.rightRoom;
  const way = shortestWay(target);
  way.slice(1).forEach(({ node, turn }, index) => {
    const seat = 1 + (index % 2);
    table.fetch(ROOMS[index], seat);
    table.point(node, turn, seat);
    table.must({ k: "place", n: node }, seat);
  });
  table.point(way[0].node, way[0].turn, 0);
  table.must({ k: "light", n: way[0].node }, 0);
  assert.equal(table.view(2).round, 1);
  assert.equal(solveTheRiddle.validAction(table.session.state, { k: "w", t: table.box.now, g: 1 }), false);
  assert.equal(solveTheRiddle.validAction(table.session.state, { k: "bot", h: 2, t: table.box.now, g: 1 }), false);
});

check("two people can play with one bot, and any person may start", () => {
  const table = makeTable(9, party("Ana", "Ben"));
  assert.equal(table.act({ k: "go" }, 2), false, "the third seat is a bot's");
  assert.equal(table.act({ k: "go" }, 1), true);
  assert.deepEqual(table.view().seats.map((seat) => { return seat.isHuman; }), [true, true, false]);
  table.wait(WHOLE_RUN, 2000);
  assert.equal(table.session.over, true);
  console.log(`     (one bot alone: ${outcomes(table).join(", ")})`);
});

check("a party's log replays to the same end", () => {
  for (const number of [2, 11]) {
    const context = party("Ana", "Ben");
    const table = started(number, context);
    table.light(table.rightRoom, 1);
    table.act(solveTheRiddle.coop.leaveAction(1));
    table.wait(WHOLE_RUN, 2000);
    const again = evaluate(solveTheRiddle, table.seed, context, table.session.log, { isStrict: true });
    assert.deepEqual(lastOf(again.traceResult.path).state, table.session.state);
  }
});

// ---------------------------------------------------------------------------
// Nonsense, and the server
// ---------------------------------------------------------------------------

check("nonsense moves are refused, and button mashing never breaks anything", () => {
  const table = started(1);
  const bad = [
    null, 5, [], {}, { k: "x", t: 1, g: 0 }, { k: "walk", t: 400, g: 0 }, { k: "walk", a: 8, t: 400, g: 0 }, { k: "walk", a: 0.5, t: 400, g: 0 },
    { k: "walk", a: 4, t: 400, g: 1 }, { k: "walk", a: 4, t: "400", g: 0 }, { k: "walk", a: 4, t: 400, g: 0, z: 1 }, { k: "toString", t: 400, g: 0 },
    { k: "light", n: "0", t: 400, g: 0 }, { k: "walk", a: 4, t: 99999999, g: 0 }, { k: "walk", a: 4, t: -1, g: 0 }, { k: "bot", h: 0, t: 400, g: 0 },
    { k: "shoot", n: 3, t: 400, g: 0 }, { k: "turn", n: null, t: 400, g: 0 },
  ];
  for (const action of bad) {
    assert.equal(solveTheRiddle.validAction(table.session.state, action), false, JSON.stringify(action));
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
    if (number % 4 === 0) {
      mashed.light(mashed.wrongRoom);
    }
    let roll = number * 7919 + 1;
    const pick = (count) => {
      roll = (roll * 48271) % 2147483647;
      return roll % count;
    };
    for (let step = 0; step < 6000 && !mashed.session.over; step += 1) {
      mashed.wait(pick(260));
      const seat = pick(seats);
      const view = mashed.view(seat);
      if (view.lastEvent !== null) {
        met.add(view.lastEvent.kind);
      }
      assert.ok(view.area >= 0 && view.area < AREA_NAMES.length);
      assert.ok(view.slips >= 0 && view.wrongs >= 0);
      const here = view.nodes.filter((node) => { return node.canTurn; });
      const moves = [
        { k: "walk", a: pick(8) }, { k: "light", n: pick(3) }, { k: "take" }, { k: "shoot", n: pick(3) }, { k: "shoot", n: BEARER }, { k: "shoot", n: BEARER },
      ];
      if (here.length > 0) {
        const { index } = here[pick(here.length)];
        moves.push({ k: "turn", n: index }, { k: "place", n: index }, { k: "place", n: index });
      }
      mashed.act(moves[pick(moves.length)], seat);
    }
    for (const result of mashed.session.state.results) {
      assert.ok(result === null || (result.base >= 0 && result.base <= 1000));
    }
    const replayed = evaluate(solveTheRiddle, mashed.seed, context, mashed.session.log, { isStrict: true });
    assert.deepEqual(lastOf(replayed.traceResult.path).state, mashed.session.state);
  }
  for (const kind of ["wrong", "struck", "revealed", "late"]) {
    assert.ok(met.has(kind), `mashing never met "${kind}"`);
  }
});

check("the server refuses a party's log and a wrong stamp", () => {
  const table = playFromViews(2);
  const good = evaluate(solveTheRiddle, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(good), null);
  const context = party("Ana", "Ben", "Cal");
  const played = started(1, context);
  const partyTrace = evaluate(solveTheRiddle, played.seed, context, played.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(partyTrace).code, "coop");
  assert.throws(() => { checkSolveTheRiddleRun(solveTheRiddle, partyTrace); }, /alone/);
  checkSolveTheRiddleRun({ id: "other" }, null);
  const problemWith = (log) => {
    return checkStampedLog(evaluate(solveTheRiddle, table.seed, {}, log, { isStrict: true }).traceResult);
  };
  const late = JSON.parse(JSON.stringify(table.session.log));
  for (let index = 2; index < late.length; index += 1) {
    late[index][0] = Math.max(late[index][0], late[2][0] + 1500);
  }
  assert.equal(problemWith(late).code, "stamp", "logged long after its stamp");
  const slightlyLate = JSON.parse(JSON.stringify(table.session.log));
  lastOf(slightlyLate)[0] += 251;
  assert.equal(problemWith(slightlyLate).code, "stamp", "a beam can't be won after its time with an old stamp");
  lastOf(slightlyLate)[0] -= 1;
  assert.equal(problemWith(slightlyLate), null);
  const early = JSON.parse(JSON.stringify(table.session.log));
  early[2][0] -= 1;
  assert.equal(problemWith(early).code, "stamp", "stamped later than it was logged");
  const slowStart = JSON.parse(JSON.stringify(table.session.log));
  slowStart[0][0] += 300;
  assert.equal(problemWith(slowStart).code, "stamp", "a start logged after its stamp");
  const fast = JSON.parse(JSON.stringify(table.session.log));
  fast[2][0] = fast[1][0] + 100;
  fast[2][2].t = fast[2][0];
  assert.throws(() => { problemWith(fast); }, /legal/, "stamps too close together break the rules");
  const squeezed = JSON.parse(JSON.stringify(table.session.log));
  const shot = squeezed.findIndex((entry, index) => {
    return index > 1 && entry[2].k === "shoot" && squeezed[index - 1][2].k === "shoot";
  });
  squeezed[shot - 1][0] = squeezed[shot][0] - 100;
  assert.equal(problemWith(squeezed).code, "too_fast", "honest stamps, but logged in a burst");
});

check("the server refuses a run that was changed", () => {
  const table = playFromViews(2);
  const judgeIt = (log, seed = table.seed, elapsed = table.box.now) => {
    const judged = judge(solveTheRiddle, seed, {}, log, elapsed);
    checkSolveTheRiddleRun(solveTheRiddle, judged.traceResult);
    return judged;
  };
  judgeIt(table.session.log);
  const copy = () => { return JSON.parse(JSON.stringify(table.session.log)); };
  const cut = copy().slice(0, -1);
  assert.throws(() => { judgeIt(cut); }, /played to the end/);
  for (const kind of ["place", "take", "walk"]) {
    const without = copy();
    without.splice(without.findIndex((entry) => { return entry[2].k === kind; }), 1);
    assert.throws(() => { judgeIt(without); }, undefined, `without a "${kind}"`);
  }
  assert.throws(() => { judgeIt(copy(), seedFromNumber("SR", 77)); }, undefined, "another seed");
  assert.throws(() => { judgeIt(copy(), table.seed, table.box.now / 2); }, /more time/);
  const undone = [...copy().slice(0, 3), [copy()[2][0], "u"], ...copy().slice(2)];
  assert.throws(() => { judgeIt(undone); }, /undo/);
  const extra = copy();
  extra[1][2].z = 1;
  assert.throws(() => { judgeIt(extra); }, /legal/);
});

check("a party's moves can be sent, and a shared link leaves the names out", () => {
  for (const kind of solveTheRiddle.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, n: 2, a: 1, t: 5, g: 3 }), { k: kind, n: 2, a: 1 });
  }
  assert.ok(!solveTheRiddle.coop.allowedKinds.includes("w") && !solveTheRiddle.coop.allowedKinds.includes("bot"));
  assert.deepEqual(solveTheRiddle.coop.sharedContext(party("Ana", "Ben", "Cal")), { h: 3 });
  const moves = [
    { k: "walk", a: 2 }, { k: "shoot", n: 1 }, { k: "take" }, { k: "light", n: 0 }, { k: "turn", n: 9 }, { k: "place", n: 9 }, { k: "w" }, { k: "go" }, { k: "bot", h: 1 },
  ];
  for (const action of moves) {
    assert.notEqual(describeAction(action), "A move");
  }
});

console.log(`${passed} checks passed`);
