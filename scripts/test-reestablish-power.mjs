// Checks the rules of Reestablish Power (main-site/js/games/reestablish-power*.js) and the
// server's clock check (main-site/api/_lib/verify-reestablish-power.js). Real GameSessions
// run with a fake clock, pretend players read only what viewFor() gives them, and the
// server's judge replays the logs. Run: node scripts/test-reestablish-power.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkReestablishPowerRun } from "../main-site/api/_lib/verify-reestablish-power.js";
import { cleanIntent } from "../main-site/js/play/coop-core.js";
import { LAST_NODE_WAIT_MILLISECONDS } from "../main-site/js/games/reestablish-power-bots.js";
import {
  BOXES, CRAWLSPACE, EDGE, HATCH, LAB, LEFT_FAR_ROOF, LEFT_HALL, LEFT_ROOF, LOW_ROOM, nextSpot, nodeNumber, RAVINE, RIGHT_FAR_ROOF, RIGHT_HALL, RIGHT_ROOF, SPIRE_END,
  STREET, TOP_ROOM, TUNNEL, WAYS,
} from "../main-site/js/games/reestablish-power-map.js";
import {
  CHARGE_MILLISECONDS, cloneState, DAZED_MILLISECONDS, ESCAPE_MILLISECONDS, MINOTAUR_BACK_MILLISECONDS, MINOTAUR_SPOTS, MOST_CHARGE_MILLISECONDS, NODE_CHARGE_MILLISECONDS, OPEN_MILLISECONDS,
  POOL_MILLISECONDS, SOLO_MINOTAUR_HITS, SWARM_FUSE_MILLISECONDS, SWARM_SPOTS, TEAM_MINOTAUR_HITS,
} from "../main-site/js/games/reestablish-power-ops.js";
import reestablishPower, {
  advanceTo, autoAction, checkStampedLog, CIRCUITS, describeAction, HINT_CODES, neighboursOf, NODES, PACE, SPOTS, travelTime, viewFor,
} from "../main-site/js/games/reestablish-power.js";

import { anglesOf, createEye, createWay } from "../main-site/js/play/reestablish-power-scene-walk.js";
import { VIEWS } from "../main-site/js/play/reestablish-power-scene-cameras.js";

const MINOTAUR = 0;
const SUPPLICANTS = 1;
const TOP_LEFT = 0;
const BOTTOM_LEFT = 1;
const TOP_RIGHT = 2;
const BOTTOM_RIGHT = 3;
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
// A game on a fake clock, and players
// ---------------------------------------------------------------------------

const HOUR_MILLISECONDS = 3600000;

// A game on a fake clock. `context` is {} alone, or a party's context.
function makeTable(seedNumber, context) {
  const box = { now: 0 };
  const seed = seedFromNumber("RP", seedNumber);
  const session = new GameSession(reestablishPower, seed, context, { clock: () => { return box.now; } });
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
    // Moves the clock on, acting what the game asks for by itself.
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
    go(spot, seat = 0) {
      if (table.view(seat).spot !== spot) {
        table.must({ k: "walk", a: spot }, seat);
        while (table.view(seat).seats[seat].walk !== null) {
          table.wait(table.view(seat).seats[seat].walk.at - box.now);
        }
      }
      assert.equal(table.view(seat).spot, spot);
    },
    // Finds a Minotaur, beats it and steps into the light.
    charge(seat = 0) {
      while (table.view(seat).minotaurs.length === 0) {
        table.wait(200);
      }
      table.go(table.view(seat).minotaurs[0].spot, seat);
      while (table.view(seat).foes.some((foe) => { return foe.kind === "minotaur"; })) {
        table.must({ k: "shoot", n: MINOTAUR }, seat);
      }
      table.must({ k: "pool" }, seat);
    },
    // Shoots one node of a circuit from the nearest place that sees it.
    shoot(circuit, order, seat = 0) {
      const node = NODES[nodeNumber(circuit, order)];
      const from = table.view(seat).spot;
      const nearest = [...node.spots].sort((first, second) => { return travelTime(from, first) - travelTime(from, second); })[0];
      table.go(nearest, seat);
      table.must({ k: "node", n: nodeNumber(circuit, order) }, seat);
    },
    // Does a whole circuit, fetching Arctrician whenever there's too little left.
    finish(circuit, seat = 0) {
      const round = session.state.round;
      while (!session.over && session.state.round === round) {
        const view = table.view(seat);
        if (view.chargedUntil === null || view.chargedUntil - box.now < 12000) {
          table.charge(seat);
        }
        table.shoot(circuit, table.view(seat).circuits[circuit].powered, seat);
      }
    },
    // The kinds of the last few events.
    get kinds() { return table.now.events.map((event) => { return event.kind; }); },
  };
  return table;
}

// A fresh table with its game started.
function started(seedNumber, context = {}) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go", v: PACE }), true);
  return table;
}

function party(...names) {
  return reestablishPower.coop.contextFor(names);
}

// A pretend player that uses only views, and not even the hint. It takes the circuits one by one:
// follows the cable back from the hatch until it sees the next node, and fetches Arctrician once
// it knows where to shoot. Returns its next move, or null to wait.
function viewPlayer(view, order) {
  if (view.foes.some((foe) => { return foe.target === SUPPLICANTS; })) {
    return { k: "shoot", n: SUPPLICANTS };
  }
  const circuit = order.find((index) => { return !view.circuits[index].isDone; });
  const { path, powered } = view.circuits[circuit];
  const wanted = view.nodes.find((node) => { return node.circuit === circuit && node.order === powered; });
  if (wanted.spots === null) {
    const unseen = [...path].reverse().find((spot) => { return spot !== null && !view.visited.includes(spot); });
    return { k: "walk", a: unseen };
  }
  const target = [...wanted.spots].sort((first, second) => { return travelTime(view.spot, first) - travelTime(view.spot, second); })[0];
  let left = 0;
  if (view.chargedUntil !== null) {
    left = view.chargedUntil - view.t;
  }
  if (left > travelTime(view.spot, target)) {
    if (wanted.isHere) {
      return { k: "node", n: wanted.index };
    }
    return { k: "walk", a: target };
  }
  if (view.canPool) {
    return { k: "pool" };
  }
  const goals = [...view.pools.filter((pool) => { return pool.isForYou; }), ...view.minotaurs];
  if (goals.length === 0) {
    return null;
  }
  if (goals[0].spot !== view.spot) {
    return { k: "walk", a: goals[0].spot };
  }
  return { k: "shoot", n: MINOTAUR };
}

// Does what the hint says, like somebody who has never played: one place at a time, or the way the
// hint button does it, which stops at every place only while following a cable.
function hintPlayer(view, isStraight = false) {
  const { hint } = view;
  assert.ok(HINT_CODES.includes(hint.code), hint.code);
  if (hint.code === "wait") {
    return null;
  }
  if (hint.way !== null) {
    assert.ok(view.ways.some((way) => { return way.spot === hint.way; }), "the hint sends you somewhere next door");
    if (isStraight && hint.code !== "follow") {
      return { k: "walk", a: hint.spot };
    }
    return { k: "walk", a: hint.way };
  }
  const moves = {
    node: { k: "node", n: hint.node },
    pool: { k: "pool" },
    minotaur: { k: "shoot", n: MINOTAUR },
    supplicants: { k: "shoot", n: SUPPLICANTS },
  };
  return moves[hint.code];
}

// Plays a whole run with a player, thinking `pause` ms before each move (less between shots).
function playWith(player, seedNumber, pause = 0, context = {}) {
  return playOut(started(seedNumber, context), player, pause);
}

// Plays a started run on to its end.
function playOut(table, player, pause = 0) {
  let freeSince = 0;
  while (!table.session.over) {
    const view = table.view();
    if (view.seats[view.you].walk !== null) {
      table.wait(view.seats[view.you].walk.at - table.box.now);
      freeSince = table.box.now;
      continue;
    }
    const move = player(view);
    let extra = pause;
    if (move !== null && move.k === "shoot") {
      extra = Math.min(pause, pause / 4);
    }
    if (move === null || table.box.now < Math.max(view.readyAt, freeSince) + extra) {
      table.wait(50);
      continue;
    }
    assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
    freeSince = table.box.now;
  }
  return table;
}

function playFromViews(seedNumber, pause = 0, order = [TOP_LEFT, BOTTOM_LEFT, TOP_RIGHT, BOTTOM_RIGHT], context = {}) {
  return playWith((view) => { return viewPlayer(view, order); }, seedNumber, pause, context);
}

function outcomes(table) {
  return table.session.state.results.map((result) => { return result.outcome; });
}

function baseSum(table) {
  return table.session.state.results.reduce((sum, result) => { return sum + result.base; }, 0);
}

const ALL_WON = ["won", "won", "won", "won"];

// ---------------------------------------------------------------------------
// The town
// ---------------------------------------------------------------------------

check("the town is whole: 6, 4, 4 and 6 nodes, and every place can be reached and left again", () => {
  assert.deepEqual(CIRCUITS.map((circuit) => { return circuit.nodes.length; }), [6, 4, 4, 6]);
  assert.equal(NODES.length, 20);
  assert.equal(new Set(WAYS.map(([first, second]) => { return [first, second].sort().join(); })).size, WAYS.length);
  for (let from = 0; from < SPOTS.length; from += 1) {
    assert.ok(neighboursOf(from).length > 0);
    for (let to = 0; to < SPOTS.length; to += 1) {
      assert.ok(Number.isFinite(travelTime(from, to)));
      assert.equal(travelTime(from, to), travelTime(to, from));
      let spot = from;
      let time = 0;
      while (spot !== to) {
        const next = nextSpot(spot, to);
        assert.ok(neighboursOf(spot).includes(next));
        time += travelTime(spot, next);
        spot = next;
      }
      assert.equal(time, travelTime(from, to));
    }
  }
});

check("every cable runs along ways that exist, past its nodes in order, and ends on the hatch", () => {
  for (const circuit of CIRCUITS) {
    const orders = circuit.path.map((step) => { return step.node; }).filter((node) => { return node !== null; });
    assert.deepEqual(orders, circuit.nodes.map((node, order) => { return order; }));
    assert.equal(circuit.path[0].node, 0);
    assert.equal(lastOf(circuit.path).spot, HATCH);
    circuit.path.forEach((step, index) => {
      assert.ok(step.about.length > 20);
      if (step.node !== null) {
        assert.ok(circuit.nodes[step.node].spots.includes(step.spot), "you see a node where the cable goes into it");
      }
      if (index > 0 && circuit.path[index - 1].spot !== step.spot) {
        assert.ok(neighboursOf(step.spot).includes(circuit.path[index - 1].spot), `${circuit.name}, step ${index}`);
      }
    });
  }
});

check("the nodes are where the guides say", () => {
  const spotsOf = (circuit) => { return CIRCUITS[circuit].nodes.map((node) => { return node.spots[0]; }); };
  assert.deepEqual(spotsOf(TOP_LEFT), [LOW_ROOM, LEFT_ROOF, STREET, LEFT_FAR_ROOF, LEFT_FAR_ROOF, HATCH]);
  assert.deepEqual(spotsOf(BOTTOM_LEFT), [RAVINE, LEFT_HALL, LEFT_HALL, HATCH]);
  assert.deepEqual(spotsOf(TOP_RIGHT), [SPIRE_END, RIGHT_ROOF, RIGHT_FAR_ROOF, HATCH]);
  assert.deepEqual(spotsOf(BOTTOM_RIGHT), [CRAWLSPACE, RIGHT_HALL, RIGHT_HALL, RIGHT_HALL, BOXES, HATCH]);
  assert.equal(nextSpot(LEFT_HALL, RAVINE), TUNNEL, "the ravine is only reached through the tunnel");
  assert.deepEqual(neighboursOf(LOW_ROOM), [LEFT_ROOF], "over the bridge and back");
  assert.ok(SPOTS[LEFT_ROOF].about.includes("bridge") && SPOTS[LOW_ROOM].about.includes("bridge"));
  const places = CIRCUITS[BOTTOM_LEFT].path.map((step) => { return step.spot; });
  assert.deepEqual(places, [RAVINE, TUNNEL, LEFT_HALL, HATCH, STREET, LEFT_HALL, STREET, HATCH], "out of one doorway and in at the other");
});

check("where a picture shows a node from a second place, it can be shot from there", () => {
  const second = [[TOP_LEFT, 3, LEFT_FAR_ROOF, TOP_ROOM], [BOTTOM_LEFT, 1, LEFT_HALL, TUNNEL], [TOP_RIGHT, 2, RIGHT_FAR_ROOF, LAB]];
  for (const [circuit, order, first, other] of second) {
    for (const spot of [first, other]) {
      const state = cloneState(started(1).now);
      state.circuits[circuit].powered = order;
      state.spots[0] = spot;
      state.chargedUntil[0] = 20000;
      const after = reestablishPower.apply(state, { k: "node", n: nodeNumber(circuit, order), t: 1000, g: 0 });
      assert.equal(after.circuits[circuit].powered, order + 1, `${CIRCUITS[circuit].name}, node ${order + 1}`);
    }
  }
});

check("texts for players have no em dashes and no stiff leftovers", () => {
  const texts = [...SPOTS.flatMap((spot) => { return [spot.name, spot.about]; }), ...NODES.map((node) => { return node.place; }),
    ...CIRCUITS.flatMap((circuit) => { return circuit.path.map((step) => { return step.about; }); }), reestablishPower.blurb];
  for (const text of texts) {
    assert.ok(!/[\u2013\u2014]/.test(text), text);
  }
});

// ---------------------------------------------------------------------------
// The seed
// ---------------------------------------------------------------------------

check("the same seed gives the same game, others don't, and the routes never change", () => {
  const setupOf = (number, context = {}) => { return setupState(reestablishPower, seedFromNumber("RP", number), context); };
  assert.deepEqual(setupOf(5), setupOf(5));
  assert.notDeepEqual(setupOf(5).fixed, setupOf(6).fixed);
  const swarms = new Set();
  const minotaurs = new Set();
  for (let number = 0; number < 40; number += 1) {
    setupOf(number).fixed.swarmSpots.forEach((spot) => { swarms.add(spot); });
    const table = started(number);
    const first = table.view().minotaurs[0].spot;
    assert.notEqual(first, EDGE, "the first one is ahead of you");
    minotaurs.add(first);
    table.charge();
    table.wait(MINOTAUR_BACK_MILLISECONDS);
    const later = table.view().minotaurs[0].spot;
    assert.notEqual(later, first, "never where the last one fell");
    minotaurs.add(later);
  }
  assert.deepEqual([...swarms].sort(), [...SWARM_SPOTS].sort());
  assert.deepEqual([...minotaurs].sort(), [...MINOTAUR_SPOTS].sort());
});

check("a short game starts with two circuits lit, and different ones on different seeds", () => {
  const seen = new Set();
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, { q: 1 });
    const view = table.view();
    const lit = view.circuits.map((circuit, index) => { return index; }).filter((index) => { return view.circuits[index].isDone; });
    assert.equal(lit.length, 2);
    assert.equal(view.rounds, 2);
    assert.ok(lit.every((index) => { return view.circuits[index].wasLit; }));
    seen.add(lit.join());
  }
  assert.equal(seen.size, 6);
  const table = playFromViews(3, 200, [3, 2, 1, 0], { q: 1 });
  assert.deepEqual(outcomes(table), ["won", "won"]);
  assert.equal(table.view().isWon, true);
  assert.ok(table.session.localResult().score > 0);
});

// ---------------------------------------------------------------------------
// Whole runs
// ---------------------------------------------------------------------------

check("a quick run from views alone does every circuit in any order, near 1000 each, and passes the judge", () => {
  const orders = [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]];
  for (let number = 0; number < 12; number += 1) {
    const order = orders[number % orders.length];
    const table = playFromViews(number, 300, order);
    const { results } = table.session.state;
    assert.deepEqual(outcomes(table), ALL_WON);
    assert.deepEqual(results.map((result) => { return result.circuit; }), order);
    assert.ok(baseSum(table) >= 3700, `${results.map((result) => { return result.base; })}`);
    const judged = judge(reestablishPower, table.seed, {}, table.session.log, table.box.now);
    checkReestablishPowerRun(reestablishPower, judged.traceResult);
    assert.equal(judged.result.score, table.session.localResult().score);
  }
});

check("slower players still finish, in about 2 to 4 minutes, for clearly fewer points", () => {
  for (let number = 0; number < 8; number += 1) {
    const quick = playFromViews(number, 200);
    const steady = playFromViews(number, 1800);
    const slow = playFromViews(number, 3500);
    assert.deepEqual(outcomes(slow), ALL_WON);
    assert.ok(steady.box.now > 120000 && steady.box.now < 240000, `${steady.box.now}`);
    assert.ok(slow.box.now < 400000, `${slow.box.now}`);
    assert.ok(baseSum(slow) < baseSum(quick) - 300, `${baseSum(slow)} and ${baseSum(quick)}`);
    assert.ok(slow.session.localResult().score < quick.session.localResult().score * 0.7);
  }
});

check("somebody who only does what the hint says always finishes, even at 8 seconds a step", () => {
  for (const pause of [0, 700, 2500, 5000, 8000]) {
    for (let number = 0; number < 12; number += 1) {
      const table = playWith((view) => { return hintPlayer(view, pause >= 5000); }, number, pause);
      assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}, ${pause} ms`);
    }
  }
});

check("the hint stays with one circuit until it's done, and the first node comes before a second cable", () => {
  for (const pause of [600, 1800, 3000]) {
    for (let number = 0; number < 20; number += 1) {
      let round = 0;
      let circuit = null;
      playWith((view) => {
        if (view.round !== round) {
          round = view.round;
          circuit = null;
        }
        if (view.hint.circuit !== null) {
          if (circuit !== null) {
            assert.equal(view.hint.circuit, circuit, `seed ${number}, ${pause} ms: another circuit halfway`);
          }
          circuit = view.hint.circuit;
        }
        return hintPlayer(view);
      }, number, pause);
    }
  }
});

check("the hint goes along when you follow another cable, but not when you only fetch a Minotaur", () => {
  const table = started(1);
  table.go(HATCH);
  assert.equal(table.view().hint.circuit, TOP_LEFT);
  table.go(RIGHT_HALL);
  assert.equal(table.view().hint.circuit, BOTTOM_RIGHT);
  const state = cloneState(table.now);
  state.visited = SPOTS.map((spot, index) => { return index; });
  state.focus[0] = TOP_LEFT;
  let after = reestablishPower.apply(state, { k: "walk", a: SPIRE_END, t: state.t, g: 0 });
  after = advanceTo(after, state.t + travelTime(RIGHT_HALL, SPIRE_END));
  assert.equal(after.spots[0], SPIRE_END);
  assert.equal(viewFor(after, 0, after.t).hint.circuit, TOP_LEFT);
});

check("on a walk the hint counts the rest of the way, for Arctrician and for a pool", () => {
  const state = cloneState(started(1).now);
  state.t = 10000;
  state.spots[0] = HATCH;
  state.visited = [EDGE, STREET, HATCH, SPIRE_END, LEFT_HALL, TUNNEL, RAVINE];
  state.minotaurs = [{ spot: SPIRE_END, hits: SOLO_MINOTAUR_HITS, at: 0 }];
  state.focus[0] = BOTTOM_LEFT;
  const onWalk = (spare, hold) => {
    const before = cloneState(state);
    hold(before, spare);
    const walking = reestablishPower.apply(before, { k: "walk", a: LEFT_HALL, t: 10000, g: 0 });
    return viewFor(walking, 0, 10100).hint.code;
  };
  const charge = (before, spare) => { before.chargedUntil[0] = 10000 + travelTime(HATCH, RAVINE) + spare; };
  assert.equal(onWalk(500, charge), "minotaur");
  assert.equal(onWalk(1500, charge), "node");
  const pool = (before, spare) => {
    before.pools = [{ spot: HATCH, until: 10000 + 2 * travelTime(HATCH, LEFT_HALL) + spare, takenBy: [] }];
  };
  assert.equal(onWalk(500, pool), "minotaur");
  assert.equal(onWalk(1500, pool), "pool");
});

check("the advice is good from anywhere: after any muddle, the hint still leads to the end", () => {
  for (let number = 0; number < 15; number += 1) {
    const table = started(number);
    let random = number * 7919 + 1;
    const draw = (count) => {
      random = (random * 48271) % 2147483647;
      return random % count;
    };
    for (let step = 0; step < 60 && !table.session.over; step += 1) {
      const moves = [{ k: "walk", a: draw(SPOTS.length) }, { k: "shoot", n: draw(2) }, { k: "pool" }, { k: "node", n: draw(NODES.length) }];
      table.act(moves[draw(moves.length)]);
      table.wait(300 + draw(1500));
    }
    while (!table.session.over) {
      const view = table.view();
      const move = hintPlayer(view);
      if (move === null || view.seats[0].walk !== null || table.box.now < view.readyAt) {
        table.wait(50);
      } else {
        assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
      }
    }
    assert.deepEqual(outcomes(table), ALL_WON, `seed ${number}`);
  }
});

check("a replay gives the same state at every step, however often you look", () => {
  const table = playFromViews(4, 500);
  const replayed = evaluate(reestablishPower, table.seed, {}, table.session.log, { isStrict: true });
  assert.deepEqual(lastOf(replayed.traceResult.path).state, table.session.state);
  const state = started(4, party("Ana")).session.state;
  let often = state;
  for (let time = 0; time <= 240000; time += 130) {
    often = advanceTo(often, time);
  }
  assert.deepEqual(advanceTo(often, 240000), advanceTo(state, 240000));
});

check("moves and views never change the state they are given", () => {
  const table = started(1, party("Ana", "Ben"));
  table.wait(20000);
  const { state } = table.session;
  const before = JSON.stringify(state);
  viewFor(state, 0, table.box.now + 5000);
  viewFor(state, 1, table.box.now + 90000);
  reestablishPower.apply(state, { k: "walk", a: STREET, t: table.box.now, g: 0 });
  autoAction(state, table.box.now + 60000);
  assert.equal(JSON.stringify(state), before);
});

check("there is no time limit: doing nothing goes on, and the circuits still count hours later", () => {
  const table = started(3);
  const begun = Date.now();
  table.wait(3 * HOUR_MILLISECONDS, 60000);
  assert.equal(table.session.over, false);
  assert.equal(table.view().phase, "town");
  assert.equal(table.view().startedAt, 0);
  assert.equal(table.session.log.length, 1, "standing still writes nothing down");
  assert.ok(Date.now() - begun < 2000);
  playOut(table, (view) => { return viewPlayer(view, [TOP_LEFT, BOTTOM_LEFT, TOP_RIGHT, BOTTOM_RIGHT]); });
  assert.equal(table.session.over, true);
  assert.deepEqual(outcomes(table), ALL_WON);
  assert.equal(table.view().isWon, true);
  assert.equal(table.view().hint, null);
  for (const result of table.session.state.results) {
    assert.equal(result.timePoints, 0, "a slow run only misses the points for its time");
    assert.ok(result.base > 0);
  }
  const judged = judge(reestablishPower, table.seed, {}, table.session.log, table.box.now);
  assert.equal(judged.result.score, table.session.localResult().score, "the server takes it");
  checkReestablishPowerRun(reestablishPower, judged.traceResult);
  const { state } = started(3, party("Ana")).session;
  const start = Date.now();
  advanceTo(state, 600000);
  assert.ok(Date.now() - start < 500, `${Date.now() - start} ms`);
});

// ---------------------------------------------------------------------------
// Every rule
// ---------------------------------------------------------------------------

check("nothing but the start works before the start, and it works once", () => {
  const table = makeTable(1, {});
  assert.equal(table.view().hint.code, "start");
  for (const action of [{ k: "walk", a: STREET }, { k: "shoot", n: 0 }, { k: "pool" }, { k: "node", n: 0 }]) {
    assert.equal(table.act(action), false);
  }
  assert.equal(autoAction(table.session.state, 50000), null);
  assert.equal(table.act({ k: "go", v: PACE }), true);
  assert.equal(table.act({ k: "go", v: PACE }), false);
});

check("a walk takes its time, goes past the places between, and can be changed on the way", () => {
  const table = started(1);
  table.must({ k: "walk", a: HATCH });
  table.mustNot({ k: "walk", a: HATCH });
  table.wait(travelTime(EDGE, STREET) - 1);
  assert.equal(table.view().spot, EDGE);
  table.wait(1);
  assert.equal(table.view().spot, STREET);
  assert.deepEqual(table.view().visited, [EDGE, STREET]);
  assert.equal(table.act({ k: "shoot", n: MINOTAUR }), false, "no shooting on the way");
  table.must({ k: "walk", a: EDGE });
  table.wait(travelTime(STREET, HATCH));
  assert.equal(table.view().spot, HATCH, "the stretch is finished first");
  table.wait(travelTime(HATCH, EDGE));
  assert.equal(table.view().spot, EDGE);
  assert.equal(table.view().seats[0].walk, null);
  table.mustNot({ k: "walk", a: EDGE });
});

check("a Minotaur takes its hits, leaves a pool, and another comes somewhere else", () => {
  const table = started(2);
  const { spot } = table.view().minotaurs[0];
  assert.deepEqual(table.view().minotaurs, [{ spot, hits: SOLO_MINOTAUR_HITS, mostHits: SOLO_MINOTAUR_HITS, isHere: false }]);
  table.mustNot({ k: "shoot", n: MINOTAUR });
  table.go(spot);
  for (let hit = 0; hit < SOLO_MINOTAUR_HITS; hit += 1) {
    assert.equal(table.view().canPool, false);
    table.must({ k: "shoot", n: MINOTAUR });
    assert.equal(table.act({ k: "shoot", n: MINOTAUR }), false, "one shot at a time");
  }
  const felled = table.box.now;
  assert.equal(table.view().minotaurs.length, 0);
  assert.equal(table.view().canPool, true);
  table.wait(MINOTAUR_BACK_MILLISECONDS - 1);
  assert.equal(table.view().minotaurs.length, 0);
  table.wait(1);
  assert.equal(table.view().minotaurs.length, 1);
  assert.notEqual(table.view().minotaurs[0].spot, spot);
  table.wait(felled + POOL_MILLISECONDS - 1 - table.box.now);
  assert.equal(table.view().canPool, true);
  table.wait(1);
  assert.equal(table.view().canPool, false);
  table.mustNot({ k: "pool" });
});

check("the light gives 30 seconds, once from each pool, and each node adds 5, up to 45", () => {
  const table = started(2);
  table.charge();
  const charged = table.box.now;
  assert.equal(table.view().chargedUntil, charged + CHARGE_MILLISECONDS);
  table.mustNot({ k: "pool" });
  table.shoot(TOP_RIGHT, 0);
  assert.equal(table.view().chargedUntil, charged + CHARGE_MILLISECONDS + NODE_CHARGE_MILLISECONDS);
  const state = cloneState(table.now);
  state.chargedUntil[0] = state.t + 43000;
  state.spots[0] = RIGHT_ROOF;
  state.freeAt[0] = state.t;
  const after = reestablishPower.apply(state, { k: "node", n: nodeNumber(TOP_RIGHT, 1), t: state.t, g: 0 });
  assert.equal(after.chargedUntil[0], state.t + MOST_CHARGE_MILLISECONDS);
});

check("without Arctrician no node can be shot, nor one you can't see, nor one that has power", () => {
  const table = started(2);
  table.go(SPIRE_END);
  assert.equal(table.view().nodes[nodeNumber(TOP_RIGHT, 0)].isHere, true);
  assert.equal(table.view().nodes[nodeNumber(TOP_RIGHT, 0)].canShoot, false);
  table.mustNot({ k: "node", n: nodeNumber(TOP_RIGHT, 0) });
  table.charge();
  table.go(STREET);
  table.mustNot({ k: "node", n: nodeNumber(TOP_RIGHT, 0) });
  table.shoot(TOP_RIGHT, 0);
  table.mustNot({ k: "node", n: nodeNumber(TOP_RIGHT, 0) });
});

check("a node shot too early opens for a moment, gives nothing, and costs 100 once it shuts", () => {
  const table = started(2);
  table.charge();
  table.go(HATCH);
  const { chargedUntil } = table.view();
  const node = nodeNumber(TOP_LEFT, 5);
  table.must({ k: "node", n: node });
  const opened = table.box.now;
  assert.equal(table.view().nodes[node].openUntil, opened + OPEN_MILLISECONDS);
  assert.equal(table.view().chargedUntil, chargedUntil);
  assert.equal(table.view().circuits[TOP_LEFT].powered, 0);
  table.mustNot({ k: "node", n: node });
  table.wait(opened + OPEN_MILLISECONDS - table.box.now);
  assert.equal(table.view().nodes[node].openUntil, null);
  assert.equal(table.view().circuits[TOP_LEFT].wrongs, 1);
  assert.equal(lastOf(table.kinds), "shut");
  table.finish(TOP_LEFT);
  assert.equal(table.session.state.results[0].wrongs, 1);
  const clean = started(2);
  clean.charge();
  clean.finish(TOP_LEFT);
  assert.ok(clean.session.state.results[0].base > table.session.state.results[0].base);
});

check("an open node keeps its power when the one before it gets some in time", () => {
  const table = started(2);
  table.charge();
  table.shoot(BOTTOM_LEFT, 0);
  table.go(LEFT_HALL);
  table.must({ k: "node", n: nodeNumber(BOTTOM_LEFT, 2) });
  assert.equal(table.view().circuits[BOTTOM_LEFT].powered, 1);
  const before = table.view().chargedUntil;
  table.must({ k: "node", n: nodeNumber(BOTTOM_LEFT, 1) });
  assert.equal(table.view().circuits[BOTTOM_LEFT].powered, 3);
  assert.equal(table.view().chargedUntil, Math.min(before + 2 * NODE_CHARGE_MILLISECONDS, table.box.now + MOST_CHARGE_MILLISECONDS));
  table.wait(OPEN_MILLISECONDS + 100);
  assert.equal(table.view().circuits[BOTTOM_LEFT].wrongs, 0);
});

check("when Arctrician runs out, the nodes keep their power and you go on from the next one", () => {
  const table = started(2);
  table.charge();
  table.shoot(TOP_LEFT, 0);
  table.shoot(TOP_LEFT, 1);
  const until = table.view().chargedUntil;
  table.wait(until - table.box.now - 1);
  assert.equal(table.view().canShoot, true);
  table.wait(1);
  assert.equal(table.view().canShoot, false);
  assert.equal(table.view().chargedUntil, null);
  assert.equal(table.view().circuits[TOP_LEFT].powered, 2);
  table.wait(60000);
  assert.equal(table.view().circuits[TOP_LEFT].powered, 2);
  table.finish(TOP_LEFT);
  assert.equal(table.view().circuits[TOP_LEFT].isOneCharge, false);
  assert.equal(table.session.state.results[0].isInOneGo, false);
  assert.ok(table.session.state.results[0].base <= 500);
});

check("one charge means one: a second pool halfway costs the bonus, even when the first never ran out", () => {
  const results = [false, true].map((isToppedUp) => {
    const state = cloneState(started(1).now);
    state.spots[0] = SPIRE_END;
    state.chargedUntil[0] = 30000;
    state.charges[0] = 1;
    state.pools = [{ spot: SPIRE_END, until: 90000, takenBy: [] }];
    let now = reestablishPower.apply(state, { k: "node", n: nodeNumber(TOP_RIGHT, 0), t: 1000, g: 0 });
    if (isToppedUp) {
      now = reestablishPower.apply(now, { k: "pool", t: 2000, g: 0 });
    }
    now = cloneState(now);
    now.spots[0] = RIGHT_ROOF;
    now = cloneState(reestablishPower.apply(now, { k: "node", n: nodeNumber(TOP_RIGHT, 1), t: 3000, g: 0 }));
    now.spots[0] = RIGHT_FAR_ROOF;
    now = reestablishPower.apply(now, { k: "node", n: nodeNumber(TOP_RIGHT, 2), t: 4000, g: 0 });
    return reestablishPower.apply(now, { k: "node", n: nodeNumber(TOP_RIGHT, 3), t: 5000, g: 0 }).results[0];
  });
  assert.deepEqual(results.map((result) => { return result.isInOneGo; }), [true, false]);
  assert.ok(results[0].base > results[1].base);
});

check("cables turn blue between two nodes with power, and lead both ways", () => {
  const table = started(2);
  table.charge();
  table.shoot(BOTTOM_LEFT, 0);
  const cable = () => { return table.view().cables.find((entry) => { return entry.circuit === BOTTOM_LEFT; }); };
  assert.equal(cable().isLit, false);
  assert.equal(cable().back, null);
  assert.equal(cable().on.spot, TUNNEL);
  table.shoot(BOTTOM_LEFT, 1);
  table.go(LEFT_HALL);
  assert.deepEqual(table.view().cables.map((entry) => { return entry.isLit; }), [true, false]);
  assert.deepEqual(table.view().cables.map((entry) => { return [entry.back.spot, entry.on.spot]; }), [[TUNNEL, HATCH], [STREET, STREET]]);
  table.go(TUNNEL);
  assert.equal(cable().isLit, true);
  table.go(HATCH);
  assert.equal(table.view().cables.length, 6, "one end for each circuit, and two that only pass");
});

// Somebody who knows the town: does the circuits one by one, or leaves the last node of each and
// shoots all four in a row at the end. Thinks `pause` ms before each move.
function playKnowing(seedNumber, pause, isBatch) {
  const circuits = [BOTTOM_RIGHT, TOP_LEFT, BOTTOM_LEFT, TOP_RIGHT];
  return playWith((view) => {
    if (view.foes.some((foe) => { return foe.target === SUPPLICANTS; })) {
      return { k: "shoot", n: SUPPLICANTS };
    }
    let circuit = circuits.find((index) => {
      const { powered, count } = view.circuits[index];
      return powered < count - 1 || (!isBatch && powered < count);
    });
    if (circuit === undefined) {
      circuit = circuits.find((index) => { return !view.circuits[index].isDone; });
    }
    const node = nodeNumber(circuit, view.circuits[circuit].powered);
    const nearest = (spots) => { return [...spots].sort((first, second) => { return travelTime(view.spot, first) - travelTime(view.spot, second); })[0]; };
    const target = nearest(NODES[node].spots);
    let left = 0;
    if (view.chargedUntil !== null) {
      left = view.chargedUntil - view.t;
    }
    if (left > travelTime(view.spot, target) + 2 * pause) {
      if (target === view.spot) {
        return { k: "node", n: node };
      }
      return { k: "walk", a: target };
    }
    if (view.canPool) {
      return { k: "pool" };
    }
    const goals = [...view.pools.filter((pool) => { return pool.isForYou; }), ...view.minotaurs];
    if (goals.length === 0) {
      return null;
    }
    if (goals[0].spot !== view.spot) {
      return { k: "walk", a: goals[0].spot };
    }
    return { k: "shoot", n: MINOTAUR };
  }, seedNumber, pause);
}

function playInOrder(seedNumber, pause) {
  return playKnowing(seedNumber, pause, false);
}

function playInOneBatch(seedNumber, pause) {
  return playKnowing(seedNumber, pause, true);
}

// A table where the first circuit has just been finished.
function afterFirst(seedNumber, context = {}) {
  const table = started(seedNumber, context);
  table.charge();
  table.finish(TOP_RIGHT);
  return table;
}

check("a finished circuit brings Supplicants, who follow you, and one shot each stops them", () => {
  const table = afterFirst(6);
  assert.deepEqual(table.kinds.slice(-2), ["complete", "supplicants"]);
  const [swarm] = table.view().swarms;
  assert.equal(swarm.spot, table.session.state.fixed.swarmSpots[0]);
  while (!table.view().swarms[0].isHere) {
    table.wait(100);
  }
  assert.equal(table.view().hint.code, "supplicants");
  const { blowAt } = table.view().swarms[0];
  assert.ok(blowAt - table.box.now > 2000, "there's time to shoot them all");
  for (let left = swarm.count; left > 0; left -= 1) {
    assert.equal(table.view().foes.find((foe) => { return foe.target === SUPPLICANTS; }).left, left);
    table.must({ k: "shoot", n: SUPPLICANTS });
  }
  assert.equal(table.view().swarms.length, 0);
  assert.ok(table.box.now < blowAt);
  assert.equal(lastOf(table.kinds), "cleared");
  assert.equal(table.view().slips, 0);
});

check("whoever stays is knocked down and loses 50 points; whoever leaves is followed", () => {
  const table = afterFirst(6);
  while (!table.view().swarms[0].isHere) {
    table.wait(100);
  }
  table.wait(table.view().swarms[0].blowAt - table.box.now);
  assert.equal(table.view().swarms.length, 0);
  assert.equal(table.view().slips, 1);
  assert.equal(table.view().readyAt, table.box.now + DAZED_MILLISECONDS);
  assert.equal(table.act({ k: "walk", a: STREET }), false);
  const runner = afterFirst(6);
  while (!runner.view().swarms[0].isHere) {
    runner.wait(100);
  }
  const from = runner.view().spot;
  const { blowAt } = runner.view().swarms[0];
  runner.wait(blowAt - ESCAPE_MILLISECONDS - runner.box.now);
  runner.must({ k: "walk", a: neighboursOf(from)[0] });
  runner.wait(ESCAPE_MILLISECONDS);
  assert.equal(runner.view().slips, 0, "half a second is enough");
  assert.notEqual(runner.view().seats[0].walk, null, "and the walk goes on");
  runner.wait(100);
  assert.equal(runner.view().swarms.length, 1);
  assert.notEqual(runner.view().swarms[0].spot, from);
  const late = afterFirst(6);
  while (!late.view().swarms[0].isHere) {
    late.wait(100);
  }
  late.wait(late.view().swarms[0].blowAt - ESCAPE_MILLISECONDS + 100 - late.box.now);
  late.must({ k: "walk", a: neighboursOf(from)[0] });
  late.wait(ESCAPE_MILLISECONDS);
  assert.equal(late.view().slips, 1, "any later is too late");
  assert.equal(late.view().seats[0].walk, null);
});

check("leaving each circuit almost done keeps the Supplicants away, as in the dungeon", () => {
  const table = playInOneBatch(8, 0);
  assert.deepEqual(outcomes(table), ALL_WON);
  assert.equal(table.now.swarms.length, 0, "with the last one every foe is gone");
  assert.equal(lastOf(table.kinds), "hatch");
});

check("shooting the four last nodes in a row is no way to more points than its time is worth", () => {
  for (const pause of [300, 1000, 2000, 3000]) {
    let normal = 0;
    let batch = 0;
    for (let number = 0; number < 12; number += 1) {
      const plain = playInOrder(number, pause);
      const together = playInOneBatch(number, pause);
      const lateStart = cloneState(together.session.state);
      assert.deepEqual(outcomes(together), ALL_WON);
      assert.equal(new Set(lateStart.results.map((result) => { return result.timePoints; })).size, 1);
      normal += plain.session.localResult().score;
      batch += together.session.localResult().score;
    }
    assert.ok(batch <= normal * 1.05, `${pause} ms: ${batch} in one batch, ${normal} one by one`);
  }
  const { score } = playInOrder(1, 0).session.localResult();
  assert.ok(score > 3700 && score <= 4000, `${score}`);
});

check("points never leave 0 to 1000, and a finished circuit is always worth something", () => {
  const table = started(2);
  for (let count = 0; count < 9; count += 1) {
    if (table.view().chargedUntil === null || table.view().chargedUntil - table.box.now < 4000) {
      table.charge();
    }
    table.go(HATCH);
    table.must({ k: "node", n: nodeNumber(TOP_LEFT, 5) });
    table.wait(OPEN_MILLISECONDS + 100);
  }
  table.finish(TOP_LEFT);
  assert.equal(table.session.state.results[0].base, 100);
});

// ---------------------------------------------------------------------------
// What a view shows
// ---------------------------------------------------------------------------

check("a view is the same whatever the things are that you can't know", () => {
  const table = started(5);
  table.charge();
  table.finish(BOTTOM_LEFT);
  const { state } = table.session;
  const other = cloneState(state);
  other.fixed = { ...state.fixed, botSeed: 1, foeSeed: 2, swarmSpots: [EDGE, EDGE, EDGE, EDGE] };
  for (const minotaur of other.minotaurs) {
    if (minotaur.hits === 0) {
      minotaur.spot = SPIRE_END;
      minotaur.at += 1;
    }
  }
  assert.deepEqual(viewFor(other, 0, table.box.now), viewFor(state, 0, table.box.now));
  const text = JSON.stringify(table.view());
  for (const word of ["Seed", "swarmSpots", "botAt"]) {
    assert.ok(!text.includes(word), word);
  }
});

check("a node nobody has been near has no place in the view, and the hint doesn't name it", () => {
  const table = started(5);
  const hidden = () => { return table.view().nodes.filter((node) => { return node.place === null; }).length; };
  assert.equal(hidden(), 20);
  table.go(HATCH);
  assert.equal(hidden(), 15, "the street's node and the four on the hatch");
  assert.equal(table.view().hint.code, "follow");
  assert.equal(table.view().hint.node, null);
  assert.deepEqual(table.view().circuits[BOTTOM_LEFT].path, [null, null, LEFT_HALL, HATCH, STREET, LEFT_HALL, STREET, HATCH]);
  table.go(LEFT_HALL);
  assert.deepEqual(table.view().circuits[BOTTOM_LEFT].path, [null, TUNNEL, LEFT_HALL, HATCH, STREET, LEFT_HALL, STREET, HATCH]);
});

check("what a view says you can do is just what the rules allow", () => {
  const table = playFromViews(7, 900);
  for (const frame of evaluate(reestablishPower, table.seed, {}, table.session.log).traceResult.frames.slice(1, -1)) {
    const view = viewFor(frame.state, 0, frame.time);
    const time = Math.max(view.readyAt, view.t);
    const later = viewFor(frame.state, 0, time);
    const isLegal = (action) => { return reestablishPower.validAction(frame.state, { ...action, t: time, g: 0 }); };
    later.nodes.forEach((node) => {
      assert.equal(isLegal({ k: "node", n: node.index }), node.canShoot);
    });
    assert.equal(isLegal({ k: "pool" }), later.canPool);
    for (const target of [MINOTAUR, SUPPLICANTS]) {
      assert.equal(isLegal({ k: "shoot", n: target }), later.foes.some((foe) => { return foe.target === target; }));
    }
    for (const way of later.ways) {
      const isGoingThere = later.seats[0].walk !== null && later.seats[0].walk.to === way.spot;
      assert.equal(isLegal({ k: "walk", a: way.spot }), !isGoingThere);
    }
  }
});

// ---------------------------------------------------------------------------
// Parties and bots
// ---------------------------------------------------------------------------

check("bots finish the town around one, two or three people who do nothing, on every seed", () => {
  for (const names of [["Ana"], ["Ana", "Ben"], ["Ana", "Ben", "Cal"]]) {
    for (let number = 0; number < 40; number += 1) {
      const table = started(number, party(...names));
      table.wait(HOUR_MILLISECONDS / 2, 1000);
      assert.deepEqual(outcomes(table), ALL_WON, `${names.length} people, seed ${number}`);
      assert.ok(table.box.now > 60000);
    }
  }
});

check("bots only go by what somebody has seen", () => {
  for (let number = 0; number < 10; number += 1) {
    const table = started(number, party("Ana"));
    let before = table.now;
    while (!table.session.over) {
      const view = table.view();
      table.wait(50, 50);
      const after = table.now;
      after.walks.forEach((walk, seat) => {
        const old = before.walks[seat];
        if (seat === 0 || walk === null || (old !== null && old.to === walk.to)) {
          return;
        }
        const known = [...view.visited, ...view.circuits.flatMap((circuit) => { return circuit.path; }), ...MINOTAUR_SPOTS, HATCH];
        assert.ok(known.includes(walk.to), `seed ${number}: a bot set off for ${SPOTS[walk.to].name}`);
      });
      for (const event of after.events) {
        if (event.kind === "powered") {
          assert.ok(after.visited.some((spot) => { return NODES[event.node].spots.includes(spot); }));
        }
      }
      assert.ok(!after.events.some((event) => { return event.kind === "opened"; }), "bots never shoot a wrong node");
      before = after;
    }
  }
});

check("bots call out the last node, leave it to the people for a while, and then do it themselves", () => {
  const table = started(1, party("Ana"));
  const called = {};
  while (!table.session.over) {
    table.wait(100, 100);
    for (const event of table.now.events) {
      if (event.kind === "ready" && called[event.circuit] === undefined) {
        called[event.circuit] = event.at;
      }
      if (event.kind === "complete") {
        assert.ok(event.at >= called[event.circuit] + LAST_NODE_WAIT_MILLISECONDS);
      }
    }
  }
  assert.equal(Object.keys(called).length, 4);
});

check("a person beside three bots still has plenty to do", () => {
  for (let number = 0; number < 10; number += 1) {
    const table = playWith((view) => { return hintPlayer(view); }, number, 1500, party("Ana"));
    assert.deepEqual(outcomes(table), ALL_WON);
    const nodes = table.session.log.filter((entry) => { return entry[2].k === "node"; }).length;
    assert.ok(nodes >= 4, `seed ${number}: only ${nodes} nodes`);
  }
});

check("friends who stand still for good, from the start or halfway, never lose the run", () => {
  for (const [names, stopsAt] of [[["Ana", "Ben"], 0], [["Ana", "Ben", "Cal"], 40000], [["Ana", "Ben", "Cal", "Dee"], 0], [["Ana", "Ben", "Cal", "Dee"], 60000]]) {
    for (let number = 0; number < 8; number += 1) {
      const table = started(number, party(...names));
      const nextAt = names.map(() => { return 0; });
      while (!table.session.over) {
        names.forEach((name, seat) => {
          const view = table.view(seat);
          const isGone = seat > 0 && table.box.now >= stopsAt;
          if (isGone || view.hint === null || view.seats[seat].walk !== null || table.box.now < Math.max(nextAt[seat], view.readyAt)) {
            return;
          }
          const move = hintPlayer(view, true);
          if (move !== null && table.act(move, seat)) {
            nextAt[seat] = table.box.now + 900;
          }
        });
        table.wait(200);
      }
      assert.deepEqual(outcomes(table), ALL_WON, `${names.length} people, seed ${number}`);
      assert.ok(table.box.now < 600000, "it never drags on");
    }
  }
});

check("once a circuit has power, the hint follows its cable on from there, not back to the start", () => {
  const table = started(1);
  table.charge();
  table.go(LOW_ROOM);
  const state = cloneState(table.now);
  state.visited = [EDGE, STREET, HATCH, LOW_ROOM];
  state.circuits[TOP_LEFT].powered = 1;
  state.circuits[TOP_LEFT].lastSeat = 0;
  state.focus[0] = TOP_LEFT;
  const { hint } = viewFor(state, 0, state.t);
  assert.equal(hint.code, "follow");
  assert.equal(hint.spot, LEFT_ROOF);
  const seen = cloneState(state);
  seen.visited.push(LEFT_ROOF);
  assert.equal(viewFor(seen, 0, seen.t).hint.code, "node");
});

check("a pool charges everybody who stands in it, and a circuit can be handed over halfway", () => {
  const table = started(4, party("Ana", "Ben", "Cal", "Dee"));
  const { spot } = table.view().minotaurs[0];
  table.must({ k: "walk", a: spot }, 1);
  table.go(spot, 0);
  for (let hit = 0; hit < TEAM_MINOTAUR_HITS; hit += 1) {
    table.must({ k: "shoot", n: MINOTAUR }, 0);
  }
  table.must({ k: "pool" }, 0);
  table.must({ k: "pool" }, 1);
  assert.equal(table.view(2).canPool, false, "not from afar");
  table.shoot(TOP_RIGHT, 0, 0);
  table.shoot(TOP_RIGHT, 1, 1);
  table.shoot(TOP_RIGHT, 2, 1);
  table.shoot(TOP_RIGHT, 3, 1);
  assert.deepEqual(outcomes({ session: { state: { results: [table.session.state.results[0]] } } }), ["won"]);
  assert.equal(table.session.state.results[0].isInOneGo, true);
  assert.equal(table.view(3).nodes[nodeNumber(TOP_RIGHT, 1)].place !== null, true, "what one has seen, all know");
});

check("a person who leaves gets a bot, the last one can't, and the log replays the same", () => {
  const context = party("Ana", "Ben");
  const table = started(9, context);
  table.wait(30000);
  assert.equal(table.act({ k: "bot", h: 2 }), false, "that's a bot already");
  assert.equal(table.act(reestablishPower.coop.leaveAction(1)), true);
  assert.equal(table.act({ k: "bot", h: 0 }), false);
  assert.equal(table.view().seats[1].isHuman, false);
  assert.equal(table.act({ k: "walk", a: STREET }, 1), false);
  table.wait(HOUR_MILLISECONDS / 2, 1000);
  assert.deepEqual(outcomes(table), ALL_WON);
  const replayed = evaluate(reestablishPower, table.seed, context, table.session.log, { isStrict: true });
  assert.deepEqual(lastOf(replayed.traceResult.path).state, table.session.state);
});

check("each person starts with a circuit of their own in the hints", () => {
  const table = started(3, party("Ana", "Ben", "Cal", "Dee"));
  for (const seat of [0, 1, 2, 3]) {
    table.must({ k: "walk", a: HATCH }, seat);
  }
  table.wait(travelTime(EDGE, HATCH));
  const circuits = [0, 1, 2, 3].map((seat) => { return table.view(seat).hint.circuit; });
  assert.equal(new Set(circuits).size, 4, circuits.join());
});

// ---------------------------------------------------------------------------
// Mashing and the server
// ---------------------------------------------------------------------------

check("nonsense moves are refused, and button mashing never breaks anything", () => {
  const table = started(1);
  const { state } = table.session;
  const bad = [null, 5, "go", [], {}, { k: "fly", t: 0, g: 0 }, { k: "walk", t: 0, g: 0 }, { k: "walk", a: 17, t: 0, g: 0 }, { k: "walk", a: -1, t: 0, g: 0 },
    { k: "walk", a: "1", t: 0, g: 0 }, { k: "walk", a: 1.5, t: 0, g: 0 }, { k: "walk", a: 1, t: 0, g: 1 }, { k: "walk", a: 1, t: 0.5, g: 0 }, { k: "walk", a: 1, t: -1, g: 0 },
    { k: "walk", a: 1, t: 0, g: 0, z: 1 }, { k: "shoot", n: "length", t: 0, g: 0 }, { k: "node", n: 20, t: 0, g: 0 }, { k: "constructor", t: 0, g: 0 }, { k: "w", t: 0, g: 1 }];
  for (const action of bad) {
    assert.equal(reestablishPower.validAction(state, action), false, JSON.stringify(action));
  }
  const met = new Set();
  let random = 12345;
  const draw = (count) => {
    random = (random * 48271) % 2147483647;
    return random % count;
  };
  for (let number = 0; number < 12; number += 1) {
    let context = {};
    let people = 1;
    if (number % 2 === 1) {
      context = party("Ana", "Ben");
      people = 2;
    }
    const mashed = started(number, context);
    for (let step = 0; step < 1500 && !mashed.session.over; step += 1) {
      const view = mashed.view(0);
      const moves = [{ k: "walk", a: draw(SPOTS.length) }, { k: "shoot", n: draw(3) }, { k: "pool" }, { k: "node", n: draw(NODES.length) }];
      const here = view.nodes.filter((node) => { return node.canShoot; });
      if (here.length > 0) {
        moves.push({ k: "node", n: here[draw(here.length)].index });
      }
      for (const foe of view.foes) {
        moves.push(...new Array(12).fill({ k: "shoot", n: foe.target }));
      }
      if (view.canPool) {
        moves.push(...new Array(4).fill({ k: "pool" }));
      }
      mashed.act(moves[draw(moves.length)], draw(people));
      mashed.wait(50 + draw(500));
      for (const event of mashed.now.events) {
        met.add(event.kind);
      }
    }
    for (const result of mashed.session.state.results) {
      assert.ok(result === null || (result.base >= 0 && result.base <= 1000));
    }
    const replayed = evaluate(reestablishPower, mashed.seed, context, mashed.session.log, { isStrict: true });
    assert.deepEqual(lastOf(replayed.traceResult.path).state, mashed.session.state);
  }
  for (const kind of ["opened", "shut", "powered", "expired", "charged", "pool", "minotaur"]) {
    assert.ok(met.has(kind), `mashing never met "${kind}"`);
  }
});

check("the server refuses a party's log, a short game, a leaver and a wrong stamp", () => {
  const table = playFromViews(2, 300);
  const problemWith = (log, context = {}) => {
    return checkStampedLog(evaluate(reestablishPower, table.seed, context, log, { isStrict: true }).traceResult);
  };
  assert.equal(problemWith(table.session.log), null);
  assert.equal(problemWith([[0, "a", { k: "go", v: PACE, t: 0, g: 0 }]], party("Ana")).code, "coop");
  assert.equal(problemWith([[0, "a", { k: "go", v: PACE, t: 0, g: 0 }]], { q: 1 }).code, "short");
  const partyTrace = evaluate(reestablishPower, table.seed, party("Ana"), [], { isStrict: true }).traceResult;
  assert.throws(() => { checkReestablishPowerRun(reestablishPower, partyTrace); }, /alone/);
  checkReestablishPowerRun({ id: "other" }, null);
  const late = copyOf(table.session.log);
  lastOf(late)[0] += 251;
  assert.equal(problemWith(late).code, "stamp");
  lastOf(late)[0] -= 1;
  assert.equal(problemWith(late), null);
  const early = copyOf(table.session.log);
  early[3][0] -= 1;
  assert.equal(problemWith(early).code, "stamp");
  // A move that a slow phone logs a little late never spoils a run, whichever it is.
  for (let index = 2; index < table.session.log.length - 1; index += 1) {
    const { k: kind } = table.session.log[index][2];
    for (const lag of [130, 200, 240, 900]) {
      const slow = copyOf(table.session.log);
      const time = slow[index][0] + lag;
      if (time <= slow[index + 1][0] && (lag <= 250 || kind !== "node")) {
        slow[index][0] = time;
        assert.equal(problemWith(slow), null, `a "${kind}" logged ${lag} ms late`);
      }
    }
  }
  const shot = table.session.log.findIndex((entry) => { return entry[2].k === "walk"; });
  const tooLate = copyOf(table.session.log);
  tooLate[shot][0] += 1001;
  assert.equal(problemWith(tooLate).code, "stamp");
});

check("a phone that hangs in the middle of quick shots still has a ranked run", () => {
  for (const lag of [100, 130, 200, 240, 300, 900]) {
    const box = { now: 0 };
    const seed = seedFromNumber("RP", 1);
    const session = new GameSession(reestablishPower, seed, {}, { clock: () => { return box.now; } });
    const act = (move, hang = 0) => {
      const action = { ...move, t: box.now, g: 0 };
      box.now += hang;
      assert.equal(session.act(action), true);
    };
    act({ k: "go", v: PACE });
    const { spot } = viewFor(session.state, 0, 0).minotaurs[0];
    act({ k: "walk", a: spot });
    box.now += travelTime(EDGE, spot);
    for (let hit = 0; hit < SOLO_MINOTAUR_HITS; hit += 1) {
      box.now = Math.max(box.now, viewFor(session.state, 0, box.now).readyAt);
      let hang = 0;
      if (hit === 2) {
        hang = lag;
      }
      act({ k: "shoot", n: MINOTAUR }, hang);
    }
    assert.equal(checkStampedLog(evaluate(reestablishPower, seed, {}, session.log, { isStrict: true }).traceResult), null, `${lag} ms`);
  }
});

check("the server refuses a run that was changed", () => {
  const table = playFromViews(2, 300);
  const judgeIt = (log, seed = table.seed, elapsed = table.box.now) => {
    const judged = judge(reestablishPower, seed, {}, log, elapsed);
    checkReestablishPowerRun(reestablishPower, judged.traceResult);
    return judged;
  };
  judgeIt(table.session.log);
  assert.throws(() => { judgeIt(copyOf(table.session.log).slice(0, -1)); }, /played to the end/);
  for (const kind of ["pool", "node"]) {
    const without = copyOf(table.session.log);
    without.splice(without.findIndex((entry) => { return entry[2].k === kind; }), 1);
    assert.throws(() => { judgeIt(without); }, undefined, `without a "${kind}"`);
  }
  assert.throws(() => { judgeIt(copyOf(table.session.log), table.seed, table.box.now / 2); }, /more time/);
  const undone = copyOf(table.session.log);
  undone.splice(3, 0, [undone[2][0], "u"]);
  assert.throws(() => { judgeIt(undone); }, /undo/);
});

check("a party's moves can be sent, a shared link leaves the names out, and every move has a caption", () => {
  for (const kind of reestablishPower.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, n: 2, a: 1, t: 5, g: 3 }), { k: kind, n: 2, a: 1 });
  }
  assert.deepEqual(cleanIntent({ k: "go", v: PACE }), { k: "go", v: PACE }, "a guest may start the game too");
  assert.ok(!reestablishPower.coop.allowedKinds.includes("w") && !reestablishPower.coop.allowedKinds.includes("bot"));
  assert.deepEqual(reestablishPower.coop.sharedContext(party("Ana", "Ben")), { h: 2 });
  const moves = [{ k: "walk", a: 2 }, { k: "shoot", n: 1 }, { k: "pool" }, { k: "node", n: 19 }, { k: "w" }, { k: "go" }, { k: "bot", h: 1 }];
  for (const action of moves) {
    assert.notEqual(describeAction(action), "A move");
  }
  assert.equal(describeAction({ k: "node", n: 19 }), "Shot node 6 of the bottom right circuit");
});

// Two runs saved under rules version 2, when a walk took more than twice as long: one alone, and one of
// a person with three bots. Each move is the milliseconds since the one before it, its first letter,
// and its number.
const OLD_RUNS = [
  {
    seedNumber: 2, context: {}, bases: [518, 518, 470, 516],
    moves: "0g 3500w2 10400w9 6300w10 5300w7 8000w8 5700w3 11900s0 1150s0 1150s0 1150s0 1150s0 1150s0 3750p 3900w8 " +
      "14500n0 3950w7 5700n1 3950w1 6300n2 3300s0 1150s0 1150s0 1150s0 1150s0 1150s0 3750p 3900w9 6900n3 3950n4 " +
      "3950n5 3300s1 1150s1 1150s1 3750w4 8500w5 6100w6 6100w3 11600s0 1150s0 1150s0 1150s0 1150s0 1150s0 3750p " +
      "3900w6 14200n6 3950w5 6100n7 3950w4 6100n8 3950w2 3100s0 1150s0 1150s0 1150s0 1150s0 1150s0 3750p 3900n9 " +
      "3300s1 1150s1 1150s1 3750w3 6800n10 3950w15 6500w16 5300w14 8000w0 7300s0 1150s0 1150s0 1150s0 1150s0 1150s0 " +
      "3750p 3900w14 9900n11 3950w15 6200n12 3950n13 1350s1 1150s1 6400w13 8500w11 6100w12 5700w2 7900s0 1150s0 " +
      "1150s0 1150s0 1150s0 1150s0 3750p 3900w12 10500n14 3950w11 5700n15 3950n16 3950n17 3950w13 6100n18 3950w2 " +
      "5700n19",
  },
  {
    seedNumber: 0, context: { h: 1, n: ["A"] }, bases: [990, 990, 916, 798],
    moves: "0g 1200w1 4800w2 4500w9 4000w10 3000w9 3000w7 3900w8 3400w2 8000s0 550s0 550s0 550s0 550s0 550s0 550s0 550s0 " +
      "550s0 550s0 1450p 1600w8 8900n0 1650w7 3400n1 1650w1 4000n2 1650w9 4600n3 1650n4 1650n5 1650w4 6200n8 1650w2 " +
      "3400n9 1650w14 7550w14 3900n11 1650w15 3900n12 1650n13 1650w11 8800n16 1650n17 1650w13 3800n18 1650w2 " +
      "3400n19",
  },
];

// The log of an old run, written out.
function oldLog(moves) {
  const kinds = { g: ["go"], w: ["walk", "a"], s: ["shoot", "n"], p: ["pool"], n: ["node", "n"] };
  let time = 0;
  return moves.split(" ").map((text) => {
    const [, gap, letter, number] = /^(\d+)([a-z])(\d*)$/.exec(text);
    const [kind, key] = kinds[letter];
    time += Number(gap);
    const action = { k: kind, t: time, g: 0 };
    if (key !== undefined) {
      action[key] = Number(number);
    }
    return [time, "a", action];
  });
}

check("runs saved before walking got quicker still play back to the same points, but don't count as new ones", () => {
  for (const { seedNumber, context, bases, moves } of OLD_RUNS) {
    const seed = seedFromNumber("RP", seedNumber);
    const log = oldLog(moves);
    const { traceResult } = evaluate(reestablishPower, seed, context, log);
    const state = lastOf(traceResult.frames).state;
    assert.deepEqual(state.results.map((result) => { return result.base; }), bases);
    assert.throws(() => { evaluate(reestablishPower, seed, context, log, { isStrict: true }); });
  }
  const state = setupState(reestablishPower, seedFromNumber("RP", 1), {});
  for (const go of [{ k: "go" }, { k: "go", v: 2 }, { k: "go", v: "3" }]) {
    assert.equal(reestablishPower.validAction(state, { ...go, t: 0, g: 0 }), false);
  }
  assert.equal(reestablishPower.legacyValidAction(state, { k: "go", v: 2, t: 0, g: 0 }), false);
});

check("walking is quick: no way next door takes two seconds, and right through town takes about six", () => {
  assert.ok(WAYS.every(([, , milliseconds]) => { return milliseconds >= 800 && milliseconds <= 1700; }));
  const all = SPOTS.flatMap((from, start) => { return SPOTS.map((to, end) => { return travelTime(start, end); }); });
  assert.ok(Math.max(...all) < 6500, `${Math.max(...all)}`);
});

// The way round from one angle to another, the short way.
function turnTo(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// Follows the view on the whole walk between two places, 60 times a second or as often as `pictures`
// says, and tells how it moved.
function followWalk(from, goal, pictures = 60) {
  const gap = 1000 / pictures;
  const { eye, isFar, jumpTo, step } = createEye();
  const way = createWay();
  const still = { from: VIEWS[goal].from, ...anglesOf(VIEWS[goal].from, VIEWS[goal].to), light: 1, isWalk: false };
  jumpTo({ from: VIEWS[from].from, ...anglesOf(VIEWS[from].from, VIEWS[from].to), light: 1 });
  let spot = from;
  let walk = { to: goal, next: nextSpot(from, goal), from: 0, at: travelTime(from, nextSpot(from, goal)) };
  const seen = { tiltSpeed: 0, turnSpeed: 0, nods: 0, tilted: 0, jerk: 0, slowest: Infinity, tooFar: 0, away: 0, turnAway: 0, jumps: 0 };
  let direction = 0;
  let left = 3000;
  for (let time = 0; left > 0; time += gap) {
    while (walk !== null && time >= walk.at) {
      spot = walk.next;
      if (spot === goal) {
        walk = null;
      } else {
        const next = nextSpot(spot, goal);
        walk = { to: goal, next, from: walk.at, at: walk.at + travelTime(spot, next) };
      }
    }
    let wanted = still;
    if (walk === null) {
      left -= gap;
    } else {
      wanted = { ...way.at(spot, walk, time, VIEWS[goal]), isWalk: true };
    }
    const before = { pitch: eye.pitch, tiltSpeed: eye.tiltSpeed, turnLeft: turnTo(eye.yaw, still.yaw) };
    if (isFar(wanted)) {
      seen.jumps += 1;
    }
    step(wanted, 1 / pictures);
    if (walk === null) {
      // Once it's there it has to stay: a turn past the goal is a wobble.
      const turnLeft = turnTo(eye.yaw, still.yaw);
      if (Math.abs(turnLeft) < 1 && turnLeft * before.turnLeft < 0) {
        seen.tooFar = Math.max(seen.tooFar, Math.abs(turnLeft));
      }
    } else if (spot !== from && walk.next !== goal) {
      seen.slowest = Math.min(seen.slowest, Math.hypot(...eye.speed));
    }
    seen.tiltSpeed = Math.max(seen.tiltSpeed, Math.abs(eye.tiltSpeed));
    seen.turnSpeed = Math.max(seen.turnSpeed, Math.abs(eye.turnSpeed));
    seen.jerk = Math.max(seen.jerk, Math.abs(eye.tiltSpeed - before.tiltSpeed) * pictures);
    seen.tilted += Math.abs(eye.pitch - before.pitch);
    if (Math.abs(eye.tiltSpeed) > 0.03) {
      if (direction !== 0 && Math.sign(eye.tiltSpeed) !== direction) {
        seen.nods += 1;
      }
      direction = Math.sign(eye.tiltSpeed);
    }
  }
  seen.away = Math.hypot(...eye.from.map((value, axis) => { return value - still.from[axis]; }));
  seen.turnAway = Math.abs(Math.sin((eye.yaw - still.yaw) / 2));
  return seen;
}

check("the view walks softly between all places: it hardly tilts, never jerks, and gets there", () => {
  for (let from = 0; from < SPOTS.length; from += 1) {
    for (let to = 0; to < SPOTS.length; to += 1) {
      if (from !== to) {
        const seen = followWalk(from, to);
        const name = `${from} to ${to}: ${JSON.stringify(seen)}`;
        assert.ok(seen.tiltSpeed < 0.35 && seen.turnSpeed < 3.6 && seen.jerk < 4, name);
        assert.ok(seen.tooFar < 0.02 && seen.slowest > 4, name);
        assert.ok(seen.nods <= 4 && seen.tilted < 0.7, name);
        assert.ok(seen.away < 0.05 && seen.turnAway < 0.02, name);
      }
    }
  }
});

check("the view doesn't leap on a slow phone either, at four pictures a second", () => {
  for (let from = 0; from < SPOTS.length; from += 1) {
    for (let to = 0; to < SPOTS.length; to += 1) {
      if (from !== to) {
        const seen = followWalk(from, to, 4);
        assert.ok(seen.jumps === 0 && seen.away < 0.05, `${from} to ${to}: ${JSON.stringify(seen)}`);
      }
    }
  }
});

console.log(`${passed} checks passed`);
