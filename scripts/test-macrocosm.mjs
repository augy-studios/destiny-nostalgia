// Checks the rules of Macrocosm (main-site/js/games/macrocosm*.js) and the
// server's clock check (main-site/api/_lib/verify-macrocosm.js). Real GameSessions
// run with a fake clock, a pretend player reads only what viewFor() gives it, and
// the server's judge replays the logs. Run: node scripts/test-macrocosm.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkMacrocosmRun } from "../main-site/api/_lib/verify-macrocosm.js";
import { cleanIntent } from "../main-site/js/play/coop-core.js";
import macrocosm, {
  autoAction, CENTRE_PLACE, checkStampedLog, describeAction, HINT_CODES, LEVELS, placeName, viewFor,
} from "../main-site/js/games/macrocosm.js";
import { HOLD_MILLISECONDS } from "../main-site/js/games/macrocosm-ops.js";

const SIDE_KINDS = ["L", "D"];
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

function otherKind(kind) {
  if (kind === "L") {
    return "D";
  }
  return "L";
}

// A game on a fake clock. `context` is {} alone, or a party's context.
function makeTable(seedNumber, context) {
  const box = { now: 0 };
  const seed = seedFromNumber("MC", seedNumber);
  const session = new GameSession(macrocosm, seed, context, { clock: () => { return box.now; } });
  const table = {
    box,
    seed,
    context,
    session,
    get state() { return session.state; },
    get data() { return session.state.fixed.rounds[session.state.round]; },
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
      table.wait(700);
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
    },
    // The place of the first odd planet on a triangle, read from the hidden data, or -1.
    odd(triangle) {
      return [0, 1, 2].map((corner) => { return triangle * 3 + corner; }).find((place) => {
        return table.data.kinds[table.state.planets[place]] !== SIDE_KINDS[triangle % 2];
      });
    },
    // Another place on a triangle than the odd one.
    even(triangle) {
      return [0, 1, 2].map((corner) => { return triangle * 3 + corner; }).find((place) => {
        return place !== table.odd(triangle);
      });
    },
    // Sends the planets over two places to each other's place.
    swap(first, second) {
      table.must({ k: "take", p: first });
      table.must({ k: "send", p: second });
      table.must({ k: "take", p: second });
      table.must({ k: "send", p: first });
    },
    killWave() {
      table.must({ k: "centurion" });
      table.must({ k: "centurion" });
      for (const n of [0, 1, 2, 3]) {
        table.must({ k: "lieutenant", n });
        table.must({ k: "lieutenant", n });
      }
    },
    // Swaps every odd planet without looking.
    align() {
      for (const triangle of [0, 2]) {
        table.swap(table.odd(triangle), table.odd(triangle + 1));
      }
      table.must({ k: "shard" });
      assert.equal(table.state.phase, "centre");
    },
    // A side place holding a planet of this kind that isn't on its way.
    supply(kind) {
      return table.state.planets.findIndex((planet) => {
        const isSentOff = table.state.shift !== null && table.state.shift.moves.some((move) => { return move.planet === planet; });
        return table.data.kinds[planet] === kind && !isSentOff;
      });
    },
    bring(kind, plate) {
      table.must({ k: "take", p: table.supply(kind) });
      table.must({ k: "send", p: CENTRE_PLACE + plate });
    },
    fillCentre() {
      table.data.centreKinds.forEach((kind, plate) => { table.bring(kind, plate); });
      table.must({ k: "shard" });
      assert.equal(table.state.plates.includes(null), false);
    },
  };
  return table;
}

// A pretend player's memory: what its own Insight has shown it since this part of the round began.
function rememberInsight(view, memory) {
  if (memory.round !== view.round || memory.phase !== view.phase) {
    Object.assign(memory, { round: view.round, phase: view.phase, odd: {}, centre: {} });
  }
  if (view.insight === null) {
    return;
  }
  for (const light of view.insight.lights) {
    if (light.place >= CENTRE_PLACE) {
      memory.centre[light.place] = light.kind;
    } else if (light.kind !== SIDE_KINDS[Math.floor(light.place / 3) % 2]) {
      memory.odd[Math.floor(light.place / 3)] = light.place;
    }
  }
}

// The pretend player's next move, from a view and its memory alone, or null.
function viewPlayer(view, memory) {
  const held = view.seats[view.you].holding;
  let moves = [];
  if (view.shift !== null) {
    moves = view.shift.moves;
  }
  const isGoingTo = (place) => { return moves.some((move) => { return move.to === place; }); };
  const isLeaving = (place) => { return moves.some((move) => { return move.from === place; }); };
  if (view.phase === "align") {
    const unread = view.triangles.find((entry) => { return memory.odd[entry.triangle] === undefined; });
    if (unread !== undefined) {
      if (view.centurions > 0) {
        return { k: "centurion" };
      }
      return { k: "lieutenant", n: unread.triangle };
    }
    if (held !== null) {
      const from = [0, 1, 2, 3].find((triangle) => {
        return view.triangles[triangle].places.some((entry) => { return entry.planet === held; });
      });
      return { k: "send", p: memory.odd[from + 1 - 2 * (from % 2)] };
    }
    const next = [0, 1, 2, 3].find((triangle) => { return !isLeaving(memory.odd[triangle]); });
    if (next === undefined) {
      return { k: "shard" };
    }
    return { k: "take", p: memory.odd[next] };
  }
  if (view.phase === "centre") {
    if (memory.centre[CENTRE_PLACE] === undefined) {
      if (view.centurions > 0) {
        return { k: "centurion" };
      }
      return { k: "lieutenant", n: 0 };
    }
    const plate = view.plates.find((entry) => { return !isGoingTo(entry.place); });
    if (plate === undefined) {
      return { k: "shard" };
    }
    if (held !== null) {
      return { k: "send", p: plate.place };
    }
    const triangle = view.triangles.find((entry) => { return entry.side === memory.centre[plate.place]; });
    return { k: "take", p: triangle.places.find((entry) => { return !isLeaving(entry.place); }).place };
  }
  return null;
}

// Plays a whole run alone from views, thinking `pause` ms before each move. Returns the finished table.
function playFromViews(seedNumber, pause = 0) {
  const table = makeTable(seedNumber, {});
  const memory = {};
  table.must({ k: "go" });
  for (let step = 0; step < 6000 && !table.session.over; step += 1) {
    table.wait(200);
    if (table.session.over) {
      break;
    }
    const view = table.view();
    assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
    rememberInsight(view, memory);
    if (table.box.now >= view.readyAwayAt + pause) {
      const move = viewPlayer(view, memory);
      if (move !== null) {
        assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
      }
    }
  }
  assert.equal(table.session.over, true);
  return table;
}

// A fresh table with its first round started.
function started(seedNumber, context = {}) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go" }), true);
  return table;
}

const FOUR = macrocosm.coop.contextFor(["Ana", "Ben", "Cal", "Dee"]);

check("the same seed lays out the same game, and other seeds don't", () => {
  const first = setupState(macrocosm, seedFromNumber("MC", 5), {});
  assert.deepEqual(first, setupState(macrocosm, seedFromNumber("MC", 5), {}));
  assert.notDeepEqual(first.fixed.rounds, setupState(macrocosm, seedFromNumber("MC", 6), {}).fixed.rounds);
});

check("every triangle has one odd planet, and the centre is always two and one", () => {
  for (let number = 0; number < 200; number += 1) {
    const state = setupState(macrocosm, seedFromNumber("MC", number), {});
    assert.equal(state.fixed.rounds.length, 3);
    for (const data of state.fixed.rounds) {
      for (const triangle of [0, 1, 2, 3]) {
        const odd = data.kinds.slice(triangle * 3, triangle * 3 + 3).filter((kind) => { return kind !== SIDE_KINDS[triangle % 2]; });
        assert.equal(odd.length, 1);
      }
      const lightCount = data.centreKinds.filter((kind) => { return kind === "L"; }).length;
      assert.ok(lightCount === 1 || lightCount === 2, data.centreKinds.join());
    }
  }
});

check("a perfect run from views alone does all the work and passes the judge", () => {
  for (let number = 0; number < 30; number += 1) {
    const table = playFromViews(number);
    assert.deepEqual(table.state.results.map((result) => { return result.base; }), [1000, 1000, 1000]);
    assert.ok(table.state.results.every((result) => { return result.outcome === "won" && result.pairs === 2; }));
    const judged = judge(macrocosm, table.seed, {}, table.session.log, table.box.now);
    checkMacrocosmRun(macrocosm, judged.traceResult);
    assert.equal(judged.result.score, table.session.localResult().score);
  }
});

check("somebody slow on a phone (over 1.6 s a move) still gets everything lined up in time", () => {
  for (let number = 0; number < 10; number += 1) {
    const table = playFromViews(number, 1000);
    for (const result of table.state.results) {
      assert.equal(result.outcome, "won", JSON.stringify(table.state.results));
      assert.equal(result.slips, 0);
    }
    assert.ok(table.box.now < 420000);
    if (number === 0) {
      console.log(`     (one such run took ${Math.round(table.box.now / 1000)} s and scored ${table.state.results.map((result) => { return result.base; })})`);
    }
  }
});

check("a quick run beats a normal one, which beats a slow one, and none runs off the scale", () => {
  const [quick, normal, slow] = [0, 1000, 3000].map((pause) => {
    const result = playFromViews(3, pause).session.localResult();
    const seconds = result.turns.map((turn) => { return Math.round(turn.ms / 1000); });
    console.log(`     (thinking ${pause} ms a move: rounds of ${seconds.join(", ")} s, speed ${result.turns.map((turn) => { return turn.speed / 1000; }).join(", ")}, score ${result.score})`);
    return result;
  });
  assert.ok(quick.score > normal.score && normal.score > slow.score);
  for (const turn of normal.turns) {
    assert.ok(turn.speed > 900 && turn.speed < 1150, `a normal round's speed is ${turn.speed}`);
  }
  for (const turn of [...quick.turns, ...slow.turns]) {
    assert.ok(turn.speed > 500 && turn.speed < 1400, `a speed of ${turn.speed}`);
  }
});

check("a replay gives the same state at every step", () => {
  const table = playFromViews(3);
  const first = evaluate(macrocosm, table.seed, {}, table.session.log, { isStrict: true });
  const second = evaluate(macrocosm, table.seed, {}, JSON.parse(JSON.stringify(table.session.log)), { isStrict: true });
  assert.deepEqual(first.traceResult.frames, second.traceResult.frames);
  assert.deepEqual(first.traceResult.path[first.traceResult.path.length - 1].state, table.state);
});

check("moves and views never change the state they are given", () => {
  const table = started(8);
  const state = table.state;
  const before = JSON.stringify(state);
  macrocosm.apply(state, { k: "centurion", t: 900, g: 0 });
  viewFor(state, 0, 90000);
  assert.equal(JSON.stringify(state), before);
});

// Shoots a Lieutenant until he falls.
function kill(table, triangle, seat = 0) {
  table.must({ k: "lieutenant", n: triangle }, seat);
  table.must({ k: "lieutenant", n: triangle }, seat);
}

// A table whose Lieutenants have just walked in.
function withLieutenants(context = {}) {
  const table = started(12, context);
  table.must({ k: "centurion" });
  table.must({ k: "centurion" });
  return table;
}

check("two Centurions bring the Lieutenants, and only the kill lights the planets up", () => {
  const table = started(1);
  assert.equal(table.act({ k: "lieutenant", n: 0 }), false);
  table.must({ k: "centurion" });
  table.must({ k: "centurion" });
  assert.equal(table.act({ k: "centurion" }), false);
  table.must({ k: "lieutenant", n: 2 });
  assert.equal(table.view().insight, null);
  table.must({ k: "lieutenant", n: 2 });
  assert.deepEqual(table.view().insight.lights.map((light) => { return light.place; }), [0, 1, 2, 6, 7, 8]);
  table.wait(LEVELS[0].sideInsightMilliseconds - 1);
  assert.notEqual(table.view().insight, null);
  table.wait(1);
  assert.equal(table.view().insight, null);
});

check("a kill shows both triangles on its side, near and far, and what all six planets are", () => {
  for (const triangle of [0, 1, 2, 3]) {
    const table = withLieutenants();
    kill(table, triangle);
    const near = (triangle % 2) * 3;
    const places = [near, near + 1, near + 2, near + 6, near + 7, near + 8];
    assert.deepEqual(table.view().insight.lights, places.map((place) => { return { place, kind: table.data.kinds[place] }; }));
  }
});

check("a second kill on the same side starts the time again, and one across shows that side", () => {
  const table = withLieutenants();
  kill(table, 0);
  const first = table.view().insight;
  kill(table, 2);
  const second = table.view().insight;
  assert.deepEqual(second.lights, first.lights);
  assert.equal(second.endsAt, table.box.now + LEVELS[0].sideInsightMilliseconds);
  assert.ok(second.endsAt > first.endsAt);
  kill(table, 1);
  assert.deepEqual(table.view().insight.lights.map((light) => { return light.place; }), [3, 4, 5, 9, 10, 11]);
});

check("planets that move while Insight runs show what hangs over each place now", () => {
  const table = withLieutenants(FOUR);
  table.must({ k: "lieutenant", n: 0 });
  table.swap(table.odd(0), table.odd(1));
  table.must({ k: "lieutenant", n: 0 });
  const darkPlaces = () => {
    return table.view().insight.lights.filter((light) => { return light.kind === "D"; }).map((light) => { return light.place; });
  };
  assert.deepEqual(darkPlaces(), [table.odd(0), table.odd(2)]);
  table.must({ k: "shard" }, 1);
  assert.deepEqual(darkPlaces(), [table.odd(2)]);
});

check("the middle is read as before: three planets, for 5, 3.5 then 2.5 seconds", () => {
  const table = started(12);
  table.align();
  table.must({ k: "centurion" });
  table.must({ k: "centurion" });
  kill(table, 3);
  const { insight } = table.view();
  assert.deepEqual(insight.lights.map((light) => { return light.place; }), [12, 13, 14]);
  assert.equal(insight.endsAt - table.box.now, 5000);
  assert.deepEqual(LEVELS.map((level) => { return level.centreInsightMilliseconds; }), [5000, 3500, 2500]);
});

check("the hints ask for one kill on each side, and then for the swap", () => {
  const table = withLieutenants();
  kill(table, 0);
  assert.equal(table.view().hint, "lieutenants");
  kill(table, 2);
  assert.equal(table.view().hint, "lieutenants", "the same side twice");
  kill(table, 3);
  assert.equal(table.view().hint, "swap");
});

check("bots call out the odd planets of both triangles they saw, and say nothing twice", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, macrocosm.coop.contextFor(["Ana"]));
    assert.equal(table.act(macrocosm.coop.leaveAction(0)), true);
    const odd = [0, 1, 2, 3].map(table.odd);
    while (table.view().shift === null && table.box.now < LEVELS[0].alignMilliseconds) {
      table.wait(200);
    }
    const places = table.view().callouts.map((callout) => { return callout.place; });
    assert.equal(new Set(places).size, places.length);
    assert.ok(places.length >= 2 && places.every((place) => { return odd.includes(place); }), places.join());
  }
});

// Every move, as [time, move], of a party of one person and three bots saved under rules
// version 1. The person only shot, and what was there to shoot depended on what the bots did.
const OLD_PARTY = [
  [0, { k: "go" }], [3000, { k: "centurion" }], [5000, { k: "lieutenant", n: 1 }], [29200, { k: "w" }], [30000, { k: "centurion" }],
  [31000, { k: "lieutenant", n: 0 }], [38000, { k: "lieutenant", n: 1 }], [42000, { k: "w" }], [48000, { k: "go" }],
  [48000, { k: "centurion" }], [49000, { k: "centurion" }], [59000, { k: "lieutenant", n: 0 }], [77400, { k: "w" }],
  [78000, { k: "centurion" }], [79000, { k: "lieutenant", n: 2 }], [81000, { k: "lieutenant", n: 3 }], [85000, { k: "lieutenant", n: 1 }],
  [89600, { k: "w" }], [95600, { k: "go" }], [99000, { k: "lieutenant", n: 3 }], [114000, { k: "lieutenant", n: 0 }],
  [118000, { k: "lieutenant", n: 0 }], [126000, { k: "centurion" }], [128000, { k: "lieutenant", n: 3 }],
  [133000, { k: "lieutenant", n: 2 }], [134000, { k: "lieutenant", n: 3 }], [134800, { k: "w" }], [135000, { k: "centurion" }],
  [136000, { k: "centurion" }], [137000, { k: "lieutenant", n: 1 }], [138000, { k: "lieutenant", n: 0 }],
  [141000, { k: "lieutenant", n: 3 }], [144000, { k: "lieutenant", n: 0 }], [147000, { k: "w" }],
];

check("a party saved under the old rules still replays the same", () => {
  const log = OLD_PARTY.map(([time, move]) => { return [time, "a", { ...move, t: time, g: 0 }]; });
  const { traceResult, result } = evaluate(macrocosm, seedFromNumber("MC", 5), { h: 1 }, log, {});
  const state = traceResult.frames[traceResult.frames.length - 1].state;
  assert.equal(state.phase, "done");
  assert.deepEqual(state.results.map((entry) => { return entry.base; }), [1000, 1000, 1000]);
  assert.equal(result.score, 5379);
  assert.throws(() => { evaluate(macrocosm, seedFromNumber("MC", 5), { h: 1, s: 1 }, log, {}); }, "the new bots play it another way");
});

check("a forgotten planet can be read again: a new wave always comes", () => {
  const table = started(1);
  table.killWave();
  assert.equal(table.view().centurions, 0);
  table.wait(8000);
  assert.equal(table.view().centurions, 2);
  table.must({ k: "centurion" });
  table.must({ k: "centurion" });
  table.must({ k: "lieutenant", n: 0 });
  table.must({ k: "lieutenant", n: 0 });
  assert.equal(table.view().insight.lights.length, 6);
});

check("nothing moves until Planetary Shift runs out, and then both planets do", () => {
  const table = started(2);
  const first = table.odd(0);
  const second = table.odd(1);
  table.swap(first, second);
  assert.equal(table.state.planets[first], first);
  assert.equal(table.act({ k: "send", p: second }), false, "empty hands");
  table.wait(LEVELS[0].shiftMilliseconds);
  assert.equal(viewFor(table.state, 0, table.box.now).triangles[0].places[first].planet, second);
  assert.equal(table.view().shift, null);
  assert.equal(table.view().phase, "align");
});

check("a planet sent where nothing is leaving goes back, which costs 50", () => {
  const table = started(2);
  const from = table.odd(0);
  const to = table.odd(1);
  table.must({ k: "take", p: from });
  table.must({ k: "send", p: to });
  assert.equal(table.act({ k: "shard" }), false, "one planet alone brings no shard");
  table.wait(LEVELS[0].shiftMilliseconds + 200);
  assert.deepEqual(table.view().lastShift.returned, [from]);
  assert.equal(table.view().triangles[0].places[from].planet, from);
  table.align();
  table.fillCentre();
  assert.equal(table.state.results[0].base, 950);
  assert.equal(table.state.results[0].slips, 1);
});

check("swapping the wrong ones is a slip that can still be put right", () => {
  const table = started(2);
  table.swap(table.even(0), table.odd(1));
  table.must({ k: "shard" });
  assert.equal(table.state.slips, 1);
  assert.equal(table.state.phase, "align");
  while (table.odd(0) !== undefined) {
    table.swap(table.odd(0), table.odd(1));
    table.must({ k: "shard" });
  }
  table.swap(table.odd(2), table.odd(3));
  table.must({ k: "shard" });
  assert.equal(table.state.phase, "centre");
  assert.equal(table.state.slips, 1);
});

check("near goes with near and far with far, and a planet can be called back", () => {
  const table = started(3);
  table.must({ k: "take", p: 0 });
  table.wait(700);
  for (const place of [1, 6, 9, CENTRE_PLACE]) {
    assert.equal(table.act({ k: "send", p: place }), false);
  }
  table.must({ k: "send", p: 3 });
  table.must({ k: "take", p: 0 });
  assert.equal(table.view().shift, null);
  table.must({ k: "take", p: 1 });
  assert.equal(table.view().seats[0].holding, 1);
});

check("a planet of the wrong kind in the middle wipes the round, not the run", () => {
  const table = started(4);
  table.align();
  table.data.centreKinds.forEach((kind, plate) => {
    if (plate === 0) {
      table.bring(otherKind(kind), plate);
    } else {
      table.bring(kind, plate);
    }
  });
  table.must({ k: "shard" });
  assert.deepEqual(table.state.results[0], {
    outcome: "wipe", reason: "collision", base: 600, pairs: 2, slips: 0,
  });
  assert.equal(table.view().aligned, null, "a collision isn't a line-up");
  table.wait(6400);
  assert.equal(table.state.phase, "align");
  assert.equal(table.state.round, 1);
});

check("a plate left empty sends the planets home, and the centre can be tried again", () => {
  const table = started(4);
  table.align();
  table.bring(table.data.centreKinds[0], 0);
  table.wait(LEVELS[0].shiftMilliseconds + 200);
  assert.equal(table.view().shift, null);
  assert.equal(table.view().lastShift.returned.length, 1);
  assert.equal(table.view().phase, "centre");
  table.fillCentre();
  assert.equal(table.state.results[0].outcome, "won");
});

check("three right planets in the middle win the round there and then", () => {
  const table = started(5);
  table.align();
  assert.equal(table.view().aligned, null);
  const { kinds, centreKinds } = table.data;
  table.data.centreKinds.forEach((kind, plate) => { table.bring(kind, plate); });
  table.must({ k: "shard" });
  const wonAt = table.box.now;
  const view = table.view();
  assert.equal(view.phase, "break");
  assert.deepEqual(view.results[0], { outcome: "won", reason: null, base: 1000, pairs: 2, slips: 0 });
  assert.deepEqual(view.aligned, { at: wonAt, planets: kinds, plates: centreKinds });
  view.plates.forEach((plate, index) => { assert.equal(kinds[plate.planet], centreKinds[index]); });
  assert.equal(table.act({ k: "centurion" }), false, "nothing to shoot in a break");
  assert.equal(table.act({ k: "take", p: 0 }), false);
  table.wait(6400);
  assert.equal(table.view().phase, "align");
  assert.equal(table.view().aligned, null, "the next round starts afresh");
  assert.deepEqual(table.view().plates.map((plate) => { return plate.planet; }), [null, null, null]);
});

check("a break ends by itself, and only somebody alone may cut it short", () => {
  const alone = started(5);
  alone.align();
  alone.fillCentre();
  alone.wait(1000);
  assert.equal(alone.act({ k: "go" }), true);
  assert.equal(alone.state.phase, "align");
  assert.equal(alone.state.round, 1);
  const party = started(5, FOUR);
  party.align();
  party.fillCentre();
  party.wait(1000);
  assert.equal(party.act({ k: "go" }, 1), false);
  party.wait(5400);
  assert.equal(party.state.round, 1);
  assert.equal(party.state.phase, "align");
});

check("the last round ends the run with the planets still in line", () => {
  const table = started(5);
  table.wait(LEVELS[0].alignMilliseconds + LEVELS[1].alignMilliseconds + 13000);
  assert.equal(table.state.round, 2);
  table.align();
  table.fillCentre();
  assert.equal(table.session.over, true);
  assert.equal(table.view().phase, "done");
  assert.equal(table.view().aligned.plates.length, 3);
  assert.equal(table.act({ k: "go" }), false);
  assert.deepEqual(table.state.results.map((result) => { return result.base; }), [0, 0, 1000]);
});

check("running out of time wipes the round, but planets already moving still count", () => {
  const table = started(6);
  table.swap(table.odd(0), table.odd(1));
  table.wait(LEVELS[0].alignMilliseconds + 200);
  assert.equal(table.state.results[0].reason, "time");
  assert.equal(table.state.results[0].base, 300);
  const late = started(6);
  late.wait(LEVELS[0].alignMilliseconds - 8000);
  late.swap(late.odd(0), late.odd(1));
  late.swap(late.odd(2), late.odd(3));
  late.wait(4000);
  assert.equal(late.view().phase, "centre");
});

check("doing nothing at all still finishes, with nothing", () => {
  const table = started(6);
  table.wait(900000);
  assert.equal(table.session.over, true);
  assert.equal(table.session.localResult().score, 0);
  judge(macrocosm, table.seed, {}, table.session.log, table.box.now);
});

check("moves that make no sense are refused", () => {
  const table = started(7);
  table.wait(1000);
  const badMoves = [
    { k: "take", p: 12 }, { k: "take", p: -1 }, { k: "take", p: 0.5 }, { k: "take", p: 1e300 }, { k: "take", p: "0" }, { k: "take" },
    { k: "send", p: 0 }, { k: "lieutenant", n: 0 }, { k: "lieutenant", n: 4 }, { k: "lieutenant", n: null }, { k: "shard" },
    { k: "touch", p: CENTRE_PLACE }, { k: "fire" }, { k: "call", p: 0 }, { k: "bot", h: 0 }, { k: "constructor" }, { k: "__proto__" },
    { k: "take", p: 0, x: 1 }, { k: "go" }, { k: 5 },
  ];
  for (const move of badMoves) {
    assert.equal(table.act(move), false, JSON.stringify(move));
  }
  const badStamps = [-1, NaN, Infinity, 1000.5, 7200001, "1000", null];
  for (const stamp of badStamps) {
    assert.equal(macrocosm.validAction(table.state, { k: "centurion", t: stamp, g: 0 }), false);
  }
  for (const move of [null, [], "take", 4, { k: "centurion", t: 1000, g: 1 }, { k: "centurion", t: 1000 }, { k: "centurion", t: 1000, g: 0.5 }]) {
    assert.equal(macrocosm.validAction(table.state, move), false);
  }
  table.must({ k: "centurion" });
  assert.equal(macrocosm.validAction(table.state, { k: "take", p: 0, t: table.box.now - 1, g: 0 }), false, "a stamp going back");
});

check("crossing the room takes time", () => {
  const table = started(7);
  table.must({ k: "take", p: 0 });
  table.box.now += 300;
  assert.equal(table.act({ k: "send", p: 3 }), false);
  assert.equal(table.act({ k: "take", p: 1 }), true);
});

check("views hold nothing a player couldn't see", () => {
  const table = started(9, FOUR);
  table.must({ k: "centurion" }, 1);
  table.must({ k: "centurion" }, 1);
  table.must({ k: "lieutenant", n: 0 }, 1);
  table.must({ k: "lieutenant", n: 0 }, 1);
  assert.ok(table.view(1).insight !== null);
  for (const seat of [0, 2, 3]) {
    assert.equal(table.view(seat).insight, null);
  }
  // A view must not change when only hidden things do.
  const state = table.state;
  const hidden = JSON.parse(JSON.stringify(state));
  for (const data of hidden.fixed.rounds) {
    data.kinds = data.kinds.map(otherKind);
    data.centreKinds = data.centreKinds.map(otherKind);
  }
  hidden.fixed.botSeed = 1;
  hidden.notes[1].odd[0] = [2];
  hidden.slips = 3;
  assert.deepEqual(viewFor(hidden, 0, table.box.now), viewFor(state, 0, table.box.now));
  const text = JSON.stringify(table.view(1));
  for (const word of ["botSeed", "fixed", "kinds", "centreKinds", "notes", "called", "odd\"", "slips", table.seed.text, "botAt"]) {
    assert.ok(!text.includes(word), `the view holds ${word}`);
  }
});

check("a callout reaches the whole team, and two people can swap together", () => {
  const table = started(9, FOUR);
  const left = table.odd(0);
  const right = table.odd(1);
  assert.equal(table.act({ k: "call", p: left }, 1), true);
  assert.equal(table.act({ k: "call", p: left, v: "L" }, 1), false);
  assert.deepEqual(table.view(3).callouts, [{ from: 1, place: left, kind: null, at: 0 }]);
  table.must({ k: "take", p: left }, 0);
  assert.equal(table.act({ k: "take", p: left }, 1), false, "somebody has it");
  table.must({ k: "take", p: right }, 1);
  table.must({ k: "send", p: right }, 0);
  table.must({ k: "send", p: left }, 1);
  table.must({ k: "shard" }, 2);
  assert.equal(table.state.slips, 0);
  assert.equal(table.odd(0), undefined);
});

check("every move a player may send survives the party's cleaning", () => {
  for (const kind of macrocosm.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, p: 12, v: "L" }), { k: kind, p: 12, v: "L" });
  }
  assert.deepEqual(macrocosm.coop.sharedContext(macrocosm.coop.contextFor(["Ana", "Ben"])), { h: 2, s: 1 });
});

check("a leaver is replaced by a bot, even with a planet in their hand", () => {
  const table = started(10, macrocosm.coop.contextFor(["Ana", "Ben"]));
  table.must({ k: "take", p: 3 }, 1);
  assert.equal(table.act(macrocosm.coop.leaveAction(1)), true);
  assert.equal(table.view().seats[1].isHuman, false);
  assert.equal(table.view().seats[1].holding, null);
  assert.equal(table.act({ k: "take", p: 3 }, 1), false);
  assert.equal(table.act(macrocosm.coop.leaveAction(1)), false);
});

check("bots alone finish 200 seeds, never slip and line everything up", () => {
  let longest = 0;
  for (let number = 0; number < 200; number += 1) {
    const table = makeTable(number, macrocosm.coop.contextFor(["Ana"]));
    assert.equal(table.act({ k: "go" }), true);
    assert.equal(table.act(macrocosm.coop.leaveAction(0)), true);
    table.wait(900000);
    assert.equal(table.session.over, true, `seed ${number}`);
    for (const result of table.state.results) {
      assert.equal(result.outcome, "won", `seed ${number}: ${JSON.stringify(table.state.results)}`);
      assert.equal(result.slips, 0);
    }
    longest = Math.max(longest, table.box.now);
    if (number % 20 === 0) {
      const again = evaluate(macrocosm, table.seed, table.context, table.session.log, { isStrict: true });
      assert.deepEqual(again.traceResult.path[again.traceResult.path.length - 1].state, table.state);
    }
  }
  console.log(`     (the longest took ${Math.round(longest / 1000)} s)`);
});

check("bots carry on when the people in the party do nothing at all", () => {
  for (const names of [["Ana"], ["Ana", "Ben"], ["Ana", "Ben", "Cal"]]) {
    for (let number = 0; number < 40; number += 1) {
      const table = started(number, macrocosm.coop.contextFor(names));
      table.wait(900000);
      assert.equal(table.session.over, true);
      for (const result of table.state.results) {
        assert.equal(result.outcome, "won", `${names.length} idle, seed ${number}: ${JSON.stringify(table.state.results)}`);
      }
    }
  }
});

// Plays a party where only seat 0 is a person, who does `habit(table)` whenever it can and
// nothing else. habit returns whether it's done for this part of the round.
function playWithIdler(seedNumber, habit) {
  const table = started(seedNumber, macrocosm.coop.contextFor(["Ana"]));
  let doneIn = "";
  for (let step = 0; step < 6000 && !table.session.over; step += 1) {
    table.wait(200);
    const part = `${table.state.round} ${table.state.phase}`;
    if (part !== doneIn && habit(table)) {
      doneIn = part;
    }
  }
  assert.equal(table.session.over, true);
  return table;
}

check("somebody who takes a planet and then stands still doesn't lose the round for the team", () => {
  // Takes the odd planet of their own triangle, or a planet the middle needs, and keeps it.
  function takeAndIdle(table) {
    if (table.state.phase === "centre") {
      const place = table.supply(table.data.centreKinds[0]);
      return place >= 0 && table.act({ k: "take", p: place });
    }
    return table.state.phase === "align" && table.act({ k: "take", p: table.odd(0) });
  }
  for (let number = 0; number < 40; number += 1) {
    const table = playWithIdler(number, takeAndIdle);
    for (const result of table.state.results) {
      assert.equal(result.outcome, "won", `seed ${number}: ${JSON.stringify(table.state.results)}`);
    }
    const again = evaluate(macrocosm, table.seed, table.context, table.session.log, { isStrict: true });
    assert.deepEqual(again.traceResult.path[again.traceResult.path.length - 1].state, table.state);
  }
});

check("a held planet can be put back, and in a party it's let go of after a while", () => {
  const alone = started(3);
  assert.equal(alone.act({ k: "drop" }), false, "nothing to put back");
  alone.must({ k: "take", p: 0 });
  alone.wait(HOLD_MILLISECONDS * 2);
  assert.equal(alone.view().seats[0].holding, 0, "alone nobody is waiting for it");
  alone.must({ k: "drop" });
  assert.equal(alone.view().seats[0].holding, null);
  assert.equal(alone.act({ k: "drop", p: 0 }), false);
  alone.must({ k: "take", p: 0 });
  const party = started(3, FOUR);
  party.must({ k: "take", p: 0 }, 1);
  party.wait(HOLD_MILLISECONDS - 1);
  assert.equal(party.act({ k: "take", p: 0 }, 2), false, "still held");
  party.wait(1);
  assert.equal(party.view(1).seats[1].holding, null);
  assert.equal(party.act({ k: "take", p: 0 }, 2), true);
  party.must({ k: "drop" }, 2);
  assert.equal(party.act({ k: "take", p: 0 }, 1), true);
  assert.ok(macrocosm.coop.allowedKinds.includes("drop"));
});

check("bots recover from a wrong callout", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, macrocosm.coop.contextFor(["Ana"]));
    table.must({ k: "call", p: table.even(0) });
    table.wait(LEVELS[0].alignMilliseconds);
    assert.ok(table.state.phase === "centre" || table.state.results[0].pairs === 2, `seed ${number}: ${JSON.stringify(table.state.results)}`);
  }
});

check("random button mashing never breaks the rules, loses a planet or scores well", () => {
  let best = 0;
  for (let number = 0; number < 80; number += 1) {
    let context = {};
    if (number % 2 === 1) {
      context = macrocosm.coop.contextFor(["Ana", "Ben", "Cal", "Dee"]);
    }
    const table = started(number, context);
    let mixer = number + 1;
    for (let step = 0; step < 1500 && !table.session.over; step += 1) {
      mixer = (Math.imul(mixer, 1103515245) + 12345) >>> 0;
      const kinds = ["centurion", "lieutenant", "take", "send", "drop", "shard", "call"];
      const kind = kinds[(mixer >>> 8) % kinds.length];
      const move = { k: kind, p: (mixer >>> 16) % 16 };
      if (kind === "lieutenant") {
        delete move.p;
        move.n = (mixer >>> 16) % 4;
      } else if (kind === "centurion" || kind === "shard" || kind === "drop") {
        delete move.p;
      }
      table.act(move, (mixer >>> 4) % table.state.fixed.seatCount);
      table.wait(250);
      const planets = table.state.planets.slice().sort((first, second) => { return first - second; });
      assert.deepEqual(planets, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      for (const result of table.state.results) {
        if (result !== null) {
          assert.ok(result.base >= 0 && result.base <= 1000);
          best = Math.max(best, result.base);
        }
      }
    }
  }
  assert.ok(best < 800, `mashing scored ${best}`);
  console.log(`     (mashing's best round was worth ${best})`);
});

check("the server refuses logs with a bent clock, impossible speed or a party's help", () => {
  const table = playFromViews(11);
  const codeFor = (log) => {
    const problem = checkStampedLog(evaluate(macrocosm, table.seed, {}, log, { isStrict: true }).traceResult);
    if (problem === null) {
      return null;
    }
    return problem.code;
  };
  const copyLog = () => { return JSON.parse(JSON.stringify(table.session.log)); };
  assert.equal(codeFor(copyLog()), null);
  const early = copyLog();
  early[1][2].t = early[1][0] + 5;
  assert.equal(codeFor(early), "stamp");
  const late = copyLog().map((entry) => { return [entry[0] + 1500, entry[1], entry[2]]; });
  assert.equal(codeFor(late), "stamp");
  const lateGo = copyLog();
  lateGo[0][0] += 400;
  assert.equal(codeFor(lateGo), "stamp");
  const bunched = copyLog();
  bunched[1][0] = bunched[2][0] - 50;
  assert.equal(codeFor(bunched), "too_fast");
  const party = started(11, macrocosm.coop.contextFor(["Ana"]));
  const partyTrace = evaluate(macrocosm, party.seed, party.context, party.session.log, {}).traceResult;
  assert.equal(checkStampedLog(partyTrace).code, "coop");
  assert.throws(() => { checkMacrocosmRun(macrocosm, partyTrace); }, (error) => { return error.status === 409; });
  checkMacrocosmRun({ id: "verity" }, null);
});

check("places are named the way teams call them, and every move has a caption", () => {
  assert.deepEqual([0, 2, 3, 6, 11, 13].map(placeName), ["L1", "L3", "R1", "L4", "R6", "front plate"]);
  assert.equal(describeAction({ k: "lieutenant", n: 3 }), "Shot the right far Lieutenant");
  assert.equal(describeAction({ k: "take", p: 10 }), "Took the planet at R5");
  assert.equal(describeAction({ k: "send", p: 12 }), "Sent a planet to the left plate");
  assert.equal(describeAction({ k: "drop" }), "Put a planet back");
  for (const action of [null, { k: "take" }, { k: "lieutenant" }, { k: "take", p: 99 }, { k: "toString", p: 1 }]) {
    assert.equal(describeAction(action), "A move");
  }
});

console.log(`${passed} checks passed`);
