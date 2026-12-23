// Checks the rules of Hexahedron (main-site/js/games/hexahedron*.js) and the server's
// clock check (main-site/api/_lib/verify-hexahedron.js). Real GameSessions run with a
// fake clock, a pretend player reads only what viewFor() gives it, and the server's
// judge replays the logs. Run: node scripts/test-hexahedron.mjs

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkHexahedronRun } from "../main-site/api/_lib/verify-hexahedron.js";
import { cleanIntent } from "../main-site/js/play/coop-core.js";
import hexahedron, {
  advanceTo, autoAction, checkStampedLog, describeAction, HINT_CODES, sidesOf, turnFrame, viewFor, WALLS,
} from "../main-site/js/games/hexahedron.js";

const WALK = 500;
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

// A game on a fake clock. `context` is {} alone, or a party's context.
function makeTable(seedNumber, context) {
  const box = { now: 0 };
  const seed = seedFromNumber("HX", seedNumber);
  const session = new GameSession(hexahedron, seed, context, { clock: () => { return box.now; } });
  const table = {
    box,
    seed,
    context,
    session,
    get state() { return session.state; },
    view(seat = 0) {
      return viewFor(session.state, seat, box.now);
    },
    // Moves the clock on in steps of at most 200 ms, acting what the game asks for by itself.
    wait(milliseconds) {
      const until = box.now + milliseconds;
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
      return session.act({ ...action, t: box.now, g: seat });
    },
    // Waits for the seat to be free, then makes a move that must be legal.
    must(action, seat = 0) {
      table.wait(Math.max(WALK, table.view(seat).readyAt - box.now));
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
    },
    // The spot in the light (true) or the shadow (false) that `seat` can stand on now.
    spotIn(isLit) {
      return table.view().spots.find((spot) => { return spot.isLit === isLit; }).spot;
    },
    // Gathers five motes of a kind, one Knight after the other.
    gather(kind, seat = 0) {
      for (let step = 0; step < 200; step += 1) {
        const view = table.view(seat);
        const carried = view.seats[seat].carried;
        if (carried !== null && carried.kind === kind && carried.count >= 5) {
          return;
        }
        const move = gatherMove(view, kind);
        if (move === null) {
          table.wait(200);
        } else {
          table.must(move, seat);
        }
      }
      assert.fail("no motes came");
    },
    // Cleanses a wall and lets the middle plate turn the room.
    turn(wall) {
      table.gather(table.view().walls[WALLS.indexOf(wall)].pillar);
      table.must({ k: "cleanse", w: WALLS.indexOf(wall) });
      table.must({ k: "middle" });
      table.wait(2400);
    },
    // Goes to the orb's side, over another wall when it is overhead.
    followOrb() {
      if (table.view().orb === "ceiling") {
        table.turn("left");
      }
      table.turn(table.view().orb);
    },
  };
  return table;
}

// The next move of somebody who wants motes of this kind, from a view alone. Null means wait.
function gatherMove(view, kind) {
  const me = view.seats[view.you];
  const heap = view.spots.find((spot) => {
    return spot.motes.length > 0 && spot.motes.every((mote) => { return mote === kind; });
  });
  if (heap !== undefined) {
    return { k: "walk", p: heap.spot };
  }
  const isWantedLight = (spot) => { return spot.isLit === (kind === "L"); };
  if (me.spot === null || !isWantedLight(view.spots[me.spot])) {
    return { k: "walk", p: view.spots.find(isWantedLight).spot };
  }
  const foes = view.spots.filter((spot) => { return spot.foe !== null; }).map((spot) => { return spot.foe; });
  const target = foes.find((foe) => { return foe.kind === "knight"; });
  if (target !== undefined) {
    return { k: "shoot", n: target.index };
  }
  if (foes.length > 0) {
    return { k: "shoot", n: foes[0].index };
  }
  return null;
}

// A fresh table with its game started.
function started(seedNumber, context = {}) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go" }), true);
  return table;
}

// A pretend player that uses only views. Returns its next move or null.
function viewPlayer(view) {
  const me = view.seats[view.you];
  if (view.phase === "echoes") {
    let blastAt = view.middleBlastAt;
    if (me.spot !== null) {
      blastAt = view.spots[me.spot].blastAt;
    }
    if (blastAt !== null) {
      return { k: "walk", p: view.spots.find((spot) => { return !spot.isAimedAt && spot.spot !== me.spot; }).spot };
    }
    return { k: "shoot", n: view.echoes.find((echo) => { return echo.hits > 0; }).index };
  }
  if (view.phase !== "side") {
    return null;
  }
  if (view.primed !== null) {
    return { k: "middle" };
  }
  let wall = view.walls.find((entry) => { return entry.hasOrb; });
  if (wall === undefined) {
    wall = view.walls[0];
  }
  if (wall.canCleanse) {
    return { k: "cleanse", w: wall.index };
  }
  return gatherMove(view, wall.pillar);
}

// Plays a whole run alone from views, thinking `pause` ms before each move. Returns the finished table.
function playFromViews(seedNumber, pause = 0) {
  const table = started(seedNumber);
  for (let step = 0; step < 9000 && !table.session.over; step += 1) {
    table.wait(100);
    if (table.session.over) {
      break;
    }
    const view = table.view();
    assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
    const move = viewPlayer(view);
    let extra = pause;
    if (move !== null && move.k === "shoot") {
      extra = pause / 3;
    }
    if (move !== null && table.box.now >= view.readyAt + extra) {
      assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
    }
  }
  assert.equal(table.session.over, true);
  return table;
}

const THREE = hexahedron.coop.contextFor(["Ana", "Ben", "Cal"]);

check("the same seed lays out the same game, and other seeds don't", () => {
  const first = setupState(hexahedron, seedFromNumber("HX", 5), {});
  assert.deepEqual(first, setupState(hexahedron, seedFromNumber("HX", 5), {}));
  assert.notDeepEqual(first.fixed, setupState(hexahedron, seedFromNumber("HX", 6), {}).fixed);
});

check("the orb visits all six sides, is overhead once or twice, and three spots are lit", () => {
  for (let number = 0; number < 300; number += 1) {
    const fixed = setupState(hexahedron, seedFromNumber("HX", number), {}).fixed;
    assert.equal(new Set(fixed.order).size, 6);
    let floor = 0;
    let overhead = 0;
    for (const side of fixed.order) {
      assert.notEqual(side, floor);
      if (Math.floor(side / 2) === Math.floor(floor / 2)) {
        overhead += 1;
      }
      floor = side;
    }
    assert.ok(overhead === 1 || overhead === 2);
    for (const turn of fixed.turns) {
      assert.equal(new Set(turn.lit).size, 3);
      assert.equal(turn.pillars.length, 6);
    }
  }
});

check("the room turns like a real cube", () => {
  const start = { floor: 0, front: 2, right: 4 };
  for (const wall of WALLS) {
    const before = sidesOf(start);
    const turned = turnFrame(start, wall);
    const after = sidesOf(turned);
    assert.equal(after.floor, before[wall], "that wall is the floor now");
    assert.equal(after[wall], before.ceiling, "and the ceiling hangs where it was");
    assert.equal(new Set(Object.values(after)).size, 6);
    let frame = start;
    for (let turn = 0; turn < 4; turn += 1) {
      frame = turnFrame(frame, wall);
    }
    assert.deepEqual(frame, start, "four turns the same way are none");
  }
  assert.deepEqual(turnFrame(turnFrame(start, "front"), "back"), start);
  assert.deepEqual(turnFrame(turnFrame(start, "left"), "right"), start);
});

check("a perfect run from views alone does everything and passes the judge", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = playFromViews(number);
    assert.deepEqual(table.state.results.map((result) => { return result.base; }), [1000, 1000, 1000, 1000, 1000, 1000, 1000], `seed ${number}`);
    assert.equal(table.view().isWon, true);
    assert.equal(table.view().litFaces.length, 6);
    const judged = judge(hexahedron, table.seed, {}, table.session.log, table.box.now);
    checkHexahedronRun(hexahedron, judged.traceResult);
    assert.equal(judged.result.score, table.session.localResult().score);
  }
});

check("somebody slower (over a second a move) still lights every face", () => {
  for (let number = 0; number < 10; number += 1) {
    const table = playFromViews(number, 1000);
    for (const result of table.state.results) {
      assert.equal(result.outcome, "won", JSON.stringify(table.state.results));
    }
    if (number === 0) {
      console.log(`     (one such run took ${Math.round(table.box.now / 1000)} s)`);
    }
  }
});

check("a replay gives the same state at every step", () => {
  const table = playFromViews(3);
  const first = evaluate(hexahedron, table.seed, {}, table.session.log, { isStrict: true });
  const second = evaluate(hexahedron, table.seed, {}, JSON.parse(JSON.stringify(table.session.log)), { isStrict: true });
  assert.deepEqual(first.traceResult.frames, second.traceResult.frames);
  assert.deepEqual(first.traceResult.path[first.traceResult.path.length - 1].state, table.state);
});

check("moves and views never change the state they are given", () => {
  const table = started(8);
  const before = JSON.stringify(table.state);
  hexahedron.apply(table.state, { k: "walk", p: 0, t: 900, g: 0 });
  viewFor(table.state, 0, 90000);
  assert.equal(JSON.stringify(table.state), before);
});

check("a Hobgoblin draws out a Knight, and the light you stand in makes the motes", () => {
  for (const isLit of [true, false]) {
    const table = started(1);
    table.wait(1000);
    const index = table.view().spots.find((spot) => { return spot.foe !== null; }).foe.index;
    table.must({ k: "shoot", n: index });
    const knight = table.view().spots.find((spot) => { return spot.foe !== null && spot.foe.index === index; });
    assert.equal(knight.foe.kind, "knight");
    assert.equal(table.act({ k: "shoot", n: index }), false, "not yet");
    table.wait(300);
    assert.equal(table.act({ k: "shoot", n: index }), false, "not from the middle");
    const spot = table.view().spots.find((entry) => { return entry.isLit === isLit && entry.spot !== knight.spot; }).spot;
    table.must({ k: "walk", p: spot });
    for (let hit = 0; hit < 3; hit += 1) {
      table.must({ k: "shoot", n: index });
    }
    let kind = "D";
    if (isLit) {
      kind = "L";
    }
    assert.deepEqual(table.view().spots[knight.spot].motes, [kind]);
    table.must({ k: "walk", p: knight.spot });
    assert.equal(table.view().seats[0].carried.count, 3);
    assert.equal(table.view().seats[0].carried.kind, kind);
  }
});

check("the other kind of mote throws yours away, and motes fade after 30 seconds", () => {
  const table = started(1);
  table.gather("L");
  assert.equal(table.view().slips, 0);
  const lose = started(1);
  lose.gather("L");
  for (let step = 0; step < 40 && lose.view().seats[0].carried.kind === "L"; step += 1) {
    const move = gatherMove(lose.view(), "D");
    if (move === null) {
      lose.wait(200);
    } else {
      lose.must(move);
    }
  }
  assert.deepEqual(lose.view().seats[0].carried.count, 3);
  assert.equal(lose.view().slips, 1);
  assert.equal(lose.view().lastEvent.kind, "mixed");
  table.wait(30200);
  assert.equal(table.view().seats[0].carried, null);
  assert.equal(table.view().lastEvent.kind, "faded");
});

check("a plate takes five motes of its own kind only", () => {
  const table = started(1);
  const wall = table.view().walls[0];
  let other = "L";
  if (wall.pillar === "L") {
    other = "D";
  }
  table.gather(other);
  table.wait(600);
  assert.equal(table.act({ k: "cleanse", w: 0 }), false);
  assert.equal(table.view().walls[0].canCleanse, false);
  table.gather(wall.pillar);
  table.must({ k: "cleanse", w: 0 });
  assert.equal(table.view().primed.wall, "front");
  assert.equal(table.view().seats[0].carried, null);
  assert.equal(table.view().hint, "middle");
});

check("a needless turn costs 200, but turning to reach the ceiling is free", () => {
  let hasNeedless = false;
  let hasOverhead = false;
  for (let number = 0; number < 40 && !(hasNeedless && hasOverhead); number += 1) {
    const table = started(number);
    const orb = table.view().orb;
    if (orb === "ceiling") {
      table.followOrb();
      assert.equal(table.state.results[0].flips, 2);
      assert.equal(table.state.results[0].base, 1000);
      hasOverhead = true;
    } else if (!hasNeedless) {
      const opposite = { front: "back", back: "front", left: "right", right: "left" }[orb];
      table.turn(opposite);
      assert.equal(table.view().round, 0);
      assert.equal(table.view().orb, "ceiling");
      table.followOrb();
      assert.equal(table.state.results[0].flips, 3);
      assert.equal(table.state.results[0].base, 800);
      hasNeedless = true;
    }
  }
  assert.ok(hasNeedless && hasOverhead);
});

check("the light stands still for three sides, and then moves on", () => {
  const table = started(2);
  const litNow = () => {
    return table.view().spots.filter((spot) => { return spot.isLit; }).map((spot) => { return spot.spot; });
  };
  const first = litNow();
  table.wait(12000);
  assert.deepEqual(litNow(), first);
  assert.equal(table.view().nextLightAt, null);
  while (table.view().round < 3) {
    table.followOrb();
  }
  const later = litNow();
  assert.notEqual(table.view().nextLightAt, null);
  table.wait(9000);
  assert.deepEqual(litNow(), later.map((spot) => { return (spot + 1) % 6; }).sort());
});

check("a side that takes too long is lost, and the game still goes on to its end", () => {
  const table = started(6);
  const order = table.state.fixed.order;
  table.wait(80200);
  assert.deepEqual(table.state.results[0], { outcome: "lost", base: 0, flips: 0, slips: 0, hits: 0, mostHits: 0 });
  assert.equal(table.view().sides.floor, order[0]);
  assert.equal(table.view().hint, "turning");
  table.wait(80000 * 6 + 20000 + 50000);
  assert.equal(table.session.over, true);
  assert.equal(table.view().isWon, false);
});

check("the Centurions aim at where you stand, and a blast knocks you down", () => {
  const table = started(4);
  while (table.view().round < 6) {
    table.followOrb();
  }
  assert.equal(table.view().phase, "echoes");
  table.wait(3700);
  assert.notEqual(table.view().middleBlastAt, null, "the plate in the middle is no hiding place");
  assert.equal(table.view().hint, "dodge");
  table.wait(1800);
  assert.equal(table.view().slips, 1);
  assert.equal(table.act({ k: "shoot", n: 0 }), false);
  table.wait(1500);
  while (table.view().echoes[0].hits > 0) {
    if (table.view().hint === "dodge") {
      table.must(viewPlayer(table.view()));
    }
    table.must({ k: "shoot", n: 0 });
  }
  assert.equal(table.view().slips, 1, "stepping aside in time is enough");
  table.wait(300);
  assert.equal(table.act({ k: "shoot", n: 0 }), false);
  table.wait(46000);
  assert.equal(table.session.over, true);
  assert.equal(table.state.results[6].outcome, "lost");
  assert.equal(table.state.results[6].hits, 12);
});

check("no view gives the orb's next stop or the seeds away", () => {
  const text = JSON.stringify(started(4).view());
  for (const secret of ["order", "botSeed", "foeSeed", "turns"]) {
    assert.ok(!text.includes(secret), secret);
  }
});

check("two bots clear the game around somebody who does nothing, and a leaver becomes a bot", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, hexahedron.coop.contextFor(["Ana"]));
    table.wait(600000);
    assert.equal(table.session.over, true);
    table.state.results.slice(0, 6).forEach((result) => {
      assert.equal(result.outcome, "won", `seed ${number}: ${JSON.stringify(table.state.results)}`);
      assert.equal(result.base, 1000);
    });
    assert.equal(table.state.results[6].outcome, "won");
  }
  const leaving = started(3, hexahedron.coop.contextFor(["Ana", "Ben"]));
  assert.equal(leaving.act(hexahedron.coop.leaveAction(0)), true);
  assert.equal(leaving.act(hexahedron.coop.leaveAction(1)), false, "the last person can't be replaced");
  leaving.wait(600000);
  assert.equal(leaving.session.over, true);
});

check("a party shares the work: one can cleanse and another step on the middle", () => {
  const table = started(1, THREE);
  table.gather(table.view().walls[0].pillar, 1);
  table.must({ k: "cleanse", w: 0 }, 1);
  assert.equal(table.view(0).seats[1].carried, null);
  table.must({ k: "middle" }, 2);
  assert.notEqual(table.view().sides.floor, 0);
  assert.equal(hexahedron.validAction(table.state, { k: "w", t: table.box.now, g: 1 }), false);
});

// A party of three on the orb's first wall, with two people carrying five of its motes.
// Returns null for a seed where the orb starts overhead or time runs short.
function twoCarriers(seedNumber) {
  const table = started(seedNumber, THREE);
  const wall = table.view().orb;
  if (wall === "ceiling") {
    return null;
  }
  const kind = table.view().walls[WALLS.indexOf(wall)].pillar;
  table.gather(kind, 1);
  table.gather(kind, 0);
  const other = table.view().seats[1].carried;
  if (table.view().round !== 0 || other === null || other.count < 5) {
    return null;
  }
  return { table, wall, kind };
}

check("motes left over in a party are gone on the next side and never cost points", () => {
  let tested = 0;
  for (let number = 0; number < 40; number += 1) {
    const ready = twoCarriers(number);
    if (ready === null) {
      continue;
    }
    const { table, wall } = ready;
    table.must({ k: "cleanse", w: WALLS.indexOf(wall) }, 0);
    table.must({ k: "middle" }, 0);
    assert.equal(table.view().round, 1);
    assert.ok(table.view().seats.every((seat) => { return seat.carried === null; }));
    table.wait(32000);
    assert.equal(table.view().slips, 0, `seed ${number}`);
    tested += 1;
  }
  assert.ok(tested > 5);
});

check("motes don't run down while the room turns to another wall", () => {
  let tested = 0;
  for (let number = 0; number < 40; number += 1) {
    const ready = twoCarriers(number);
    if (ready === null) {
      continue;
    }
    const { table, wall, kind } = ready;
    const detour = table.view().walls.find((entry) => { return entry.wall !== wall && entry.pillar === kind; });
    if (detour === undefined) {
      continue;
    }
    table.must({ k: "cleanse", w: detour.index }, 0);
    const before = table.view().seats[1].carried;
    if (before === null) {
      continue;
    }
    table.wait(WALK);
    assert.equal(table.act({ k: "middle" }, 2), true);
    assert.equal(table.view().seats[1].carried.until, before.until + 2400);
    tested += 1;
  }
  assert.ok(tested > 0);
});

check("the hints with the orb overhead can always be followed", () => {
  let sameWalls = 0;
  let overhead = 0;
  for (let number = 0; number < 200; number += 1) {
    const table = started(number);
    if (table.view().orb !== "ceiling") {
      continue;
    }
    overhead += 1;
    const pillars = table.view().walls.map((wall) => { return wall.pillar; });
    // Start with the kind the front wall doesn't take, which is where the hints went wrong.
    let kind = "L";
    if (pillars[0] === "L") {
      kind = "D";
    }
    const isKindNeeded = pillars.includes(kind);
    if (!isKindNeeded) {
      sameWalls += 1;
    }
    for (let step = 0; step < 300; step += 1) {
      const view = table.view();
      const carried = view.seats[0].carried;
      if (view.hint === "ceiling") {
        assert.ok(view.walls.some((wall) => { return wall.canCleanse; }), `seed ${number}`);
      }
      if (view.hint === "knight") {
        assert.notEqual(view.seats[0].spot, null, `seed ${number}`);
      }
      if (view.hint === "motes" && carried !== null && isKindNeeded) {
        assert.ok(view.spots.some((spot) => { return spot.motes.includes(carried.kind); }), `seed ${number}`);
      }
      if (carried !== null && carried.count >= 5) {
        break;
      }
      const move = gatherMove(view, kind);
      if (move === null || (move.k === "walk" && view.seats[0].spot === null && view.hint === "sniper")) {
        const foe = view.spots.find((spot) => { return spot.foe !== null; });
        if (foe !== undefined && table.box.now >= view.readyAt) {
          table.act({ k: "shoot", n: foe.foe.index });
        }
        table.wait(300);
      } else {
        table.must(move);
      }
    }
    assert.equal(table.view().hint === "ceiling", isKindNeeded, `seed ${number}`);
  }
  assert.ok(overhead > 0 && sameWalls > 0);
});

check("nothing about the first side shows before the game starts", () => {
  for (let number = 0; number < 30; number += 1) {
    const table = makeTable(number, {});
    const view = table.view();
    assert.equal(view.orb, null);
    assert.ok(view.walls.every((wall) => { return !wall.hasOrb && wall.pillar === null; }));
    assert.ok(view.spots.every((spot) => { return !spot.isLit; }));
    table.act({ k: "go" });
    assert.notEqual(table.view().orb, null);
    assert.equal(table.view().spots.filter((spot) => { return spot.isLit; }).length, 3);
  }
});

check("a heap that falls at a teammate's feet can be picked up on the spot", () => {
  const table = started(1, THREE);
  table.wait(1500);
  const place = table.view().spots.find((spot) => { return spot.foe !== null; });
  table.must({ k: "walk", p: place.spot }, 1);
  table.wait(WALK);
  assert.equal(table.act({ k: "walk", p: place.spot }, 1), false, "nothing lies there yet");
  table.must({ k: "walk", p: (place.spot + 1) % 6 }, 0);
  for (let hit = 0; hit < 4; hit += 1) {
    table.must({ k: "shoot", n: place.foe.index }, 0);
  }
  assert.equal(table.view().spots[place.spot].motes.length, 1);
  assert.equal(table.view().seats[1].carried, null);
  table.must({ k: "walk", p: place.spot }, 1);
  assert.equal(table.view().seats[1].carried.count, 3);
  assert.equal(table.view().spots[place.spot].motes.length, 0);
});

check("bots leave people at least a second to step on the middle plate", () => {
  let shortest = Infinity;
  for (let number = 0; number < 12; number += 1) {
    let state = started(number, hexahedron.coop.contextFor(["Ana"])).state;
    let cleansedAt = null;
    for (let time = 0; time < 400000 && state.phase !== "done"; time += 20) {
      const before = state;
      state = advanceTo(state, time);
      if (before.primed === null && state.primed !== null) {
        cleansedAt = time;
      } else if (before.primed !== null && state.primed === null && cleansedAt !== null) {
        shortest = Math.min(shortest, time - cleansedAt);
        cleansedAt = null;
      }
    }
  }
  assert.ok(shortest >= 980 && shortest < Infinity, `${shortest} ms`);
});

check("time running out waits for a turn that has begun", () => {
  let tested = 0;
  for (let number = 0; number < 60 && tested < 3; number += 1) {
    const table = started(number);
    if (table.view().orb !== "ceiling") {
      continue;
    }
    table.wait(50000);
    table.gather(table.view().walls[0].pillar);
    if (table.box.now > 77000) {
      continue;
    }
    table.wait(77500 - table.box.now);
    if (!table.act({ k: "cleanse", w: 0 })) {
      continue;
    }
    table.wait(1000);
    assert.equal(table.act({ k: "middle" }), true);
    const { openAt, frame } = table.state;
    assert.ok(openAt > 80000);
    const during = advanceTo(table.state, openAt - 10);
    assert.equal(during.openAt, openAt);
    assert.deepEqual(during.frame, frame);
    const after = advanceTo(table.state, openAt);
    assert.equal(after.round, 1);
    assert.equal(after.results[0].outcome, "lost");
    assert.equal(after.openAt, openAt + 2400);
    tested += 1;
  }
  assert.equal(tested, 3);
});

check("nonsense moves are refused, and button mashing never breaks anything", () => {
  const table = started(1);
  const bad = [
    null, 5, [], {}, { k: "x", t: 1, g: 0 }, { k: "walk", t: 400, g: 0 }, { k: "walk", p: 9, t: 400, g: 0 }, { k: "walk", p: 0.5, t: 400, g: 0 },
    { k: "walk", p: 0, t: 400, g: 1 }, { k: "walk", p: 0, t: "400", g: 0 }, { k: "walk", p: 0, t: 400, g: 0, z: 1 }, { k: "toString", t: 400, g: 0 },
    { k: "cleanse", w: "0", t: 400, g: 0 }, { k: "walk", p: 0, t: 99999999, g: 0 },
  ];
  for (const action of bad) {
    assert.equal(hexahedron.validAction(table.state, action), false, JSON.stringify(action));
    assert.equal(typeof describeAction(action), "string");
  }
  for (let number = 0; number < 12; number += 1) {
    let context = {};
    let seats = 1;
    if (number % 2 === 1) {
      context = hexahedron.coop.contextFor(["Ana", "Ben"]);
      seats = 2;
    }
    const mashed = started(number, context);
    let roll = number * 7919 + 1;
    const pick = (count) => {
      roll = (roll * 48271) % 2147483647;
      return roll % count;
    };
    for (let step = 0; step < 4000 && !mashed.session.over; step += 1) {
      mashed.wait(pick(260));
      const moves = [{ k: "shoot", n: pick(2) }, { k: "walk", p: pick(6) }, { k: "cleanse", w: pick(4) }, { k: "middle" }, { k: "shoot", n: pick(2) }];
      mashed.act(moves[pick(moves.length)], pick(seats));
      JSON.stringify(mashed.view());
    }
    for (const result of mashed.state.results) {
      assert.ok(result === null || (result.base >= 0 && result.base <= 1000));
    }
    const replayed = evaluate(hexahedron, mashed.seed, context, mashed.session.log, { isStrict: true });
    assert.deepEqual(replayed.traceResult.path[replayed.traceResult.path.length - 1].state, mashed.state);
  }
});

check("the server refuses a party's log and a wrong stamp", () => {
  const table = playFromViews(2);
  const good = evaluate(hexahedron, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(good), null);
  const party = started(1, THREE);
  const partyTrace = evaluate(hexahedron, party.seed, THREE, party.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(partyTrace).code, "coop");
  assert.throws(() => { checkHexahedronRun(hexahedron, partyTrace); }, /alone/);
  checkHexahedronRun({ id: "other" }, null);
  const late = JSON.parse(JSON.stringify(table.session.log));
  late[2][0] += 1500;
  for (let index = 3; index < late.length; index += 1) {
    late[index][0] = Math.max(late[index][0], late[2][0]);
  }
  const lateTrace = evaluate(hexahedron, table.seed, {}, late, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(lateTrace).code, "stamp");
});

check("a party's moves can be sent, and a shared link leaves the names out", () => {
  for (const kind of hexahedron.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, p: 2, t: 5, g: 3 }), { k: kind, p: 2 });
  }
  assert.deepEqual(hexahedron.coop.sharedContext(THREE), { h: 3 });
  for (const action of [{ k: "walk", p: 2 }, { k: "cleanse", w: 3 }, { k: "middle" }, { k: "w" }, { k: "go" }]) {
    assert.notEqual(describeAction(action), "A move");
  }
});

check("the service worker keeps every file of the game", () => {
  const site = new URL("../main-site/", import.meta.url);
  const serviceWorker = readFileSync(new URL("sw.js", site), "utf8");
  const paths = ["/css/hexahedron.css", hexahedron.art, "/js/play/room-detail.js"];
  for (const folder of ["js/games", "js/play"]) {
    for (const name of readdirSync(new URL(folder, site))) {
      if (name.startsWith("hexahedron")) {
        paths.push(`/${folder}/${name}`);
      }
    }
  }
  for (const path of paths) {
    assert.ok(serviceWorker.includes(`"${path}"`), `${path} is not in sw.js`);
    assert.ok(existsSync(new URL(path.slice(1), site)), `${path} is missing`);
  }
});

console.log(`${passed} checks passed`);
