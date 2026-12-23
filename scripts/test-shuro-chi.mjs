// Checks the rules of Shuro Chi (main-site/js/games/shuro-chi*.js) and the server's
// clock check (main-site/api/_lib/verify-shuro-chi.js). Real GameSessions run with a
// fake clock, a pretend player reads only what viewFor() gives it, and the server's
// judge replays the logs. Run: node scripts/test-shuro-chi.mjs

import assert from "node:assert/strict";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge } from "../main-site/api/_lib/verify.js";
import { checkShuroChiRun } from "../main-site/api/_lib/verify-shuro-chi.js";
import { cleanIntent } from "../main-site/js/play/coop-core.js";
import shuroChi, {
  autoAction, checkStampedLog, describeAction, HINT_CODES, LEVELS, plateForPiece, plateName, prismOnTheRight, viewFor,
} from "../main-site/js/games/shuro-chi.js";
import { AWAY_MILLISECONDS } from "../main-site/js/games/shuro-chi-ops.js";

const GAP = 250;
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
  const seed = seedFromNumber("SC", seedNumber);
  const session = new GameSession(shuroChi, seed, context, { clock: () => { return box.now; } });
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
      table.wait(GAP);
      assert.equal(table.act(action, seat), true, `${JSON.stringify(action)} was refused`);
    },
    clearTaken() {
      for (const foe of table.view().foes) {
        for (let hit = 0; hit < foe.hitsLeft; hit += 1) {
          table.must({ k: "shoot", n: foe.foe });
        }
      }
      assert.equal(table.state.phase, "prisms");
    },
    takeCrystals() {
      for (const p of [0, 1, 2]) {
        table.must({ k: "prism", p });
      }
    },
    breakShield() {
      table.takeCrystals();
      for (const p of [0, 1, 2]) {
        table.must({ k: "beam", p, q: prismOnTheRight(p) });
      }
      assert.equal(table.state.phase, "damage");
    },
    takeBar() {
      for (let hit = table.view().damage.hits; hit < 14; hit += 1) {
        table.must({ k: "fire" });
      }
    },
    fight() {
      table.clearTaken();
      table.breakShield();
      table.takeBar();
    },
    toPuzzle() {
      table.fight();
      table.fight();
      assert.equal(table.state.phase, "puzzle");
    },
    // The plates that fill the picture in play.
    wanted() {
      const puzzle = table.view().puzzle;
      return puzzle.missing.map((piece) => { return plateForPiece(puzzle.picture, piece); });
    },
    // Fills the picture in play without a mistake.
    solve() {
      table.wait(Math.max(0, table.view().puzzle.openAt - table.box.now));
      const plan = planFor(table.wanted(), table.state.used);
      plan.forEach((p, h) => { table.must({ k: "step", h, p }); });
    },
  };
  return table;
}

// A plate for each Guardian that they haven't used, or null when there is no way.
function planFor(wanted, used, guardian = 0) {
  if (guardian === 4) {
    return [];
  }
  for (const plate of wanted) {
    if (used[guardian].includes(plate)) {
      continue;
    }
    const rest = planFor(wanted.filter((other) => { return other !== plate; }), used, guardian + 1);
    if (rest !== null) {
      return [plate, ...rest];
    }
  }
  return null;
}

// A fresh table with its first floor started.
function started(seedNumber, context = {}) {
  const table = makeTable(seedNumber, context);
  assert.equal(table.act({ k: "go" }), true);
  return table;
}

// A pretend player that uses only views and its own memory of who stood where. Returns its next move or null.
function viewPlayer(view, memory) {
  if (memory.floor !== view.floor) {
    Object.assign(memory, { floor: view.floor, used: [[], [], [], []], plan: null, picture: -1 });
  }
  if (view.phase === "adds") {
    return { k: "shoot", n: view.foes.find((foe) => { return foe.hitsLeft > 0; }).foe };
  }
  if (view.phase === "prisms") {
    const free = view.prisms.find((prism) => { return prism.guardian === null; });
    if (free !== undefined) {
      return { k: "prism", p: free.prism };
    }
    const idle = view.prisms.find((prism) => { return prism.target === null; });
    return { k: "beam", p: idle.prism, q: prismOnTheRight(idle.prism) };
  }
  if (view.phase === "damage") {
    if (view.hint === "essence") {
      return { k: "super" };
    }
    return { k: "fire" };
  }
  if (view.phase !== "puzzle" || view.t < view.puzzle.openAt) {
    return null;
  }
  if (view.puzzle.phalanx !== null) {
    return { k: "phalanx" };
  }
  if (memory.picture !== view.puzzle.picture) {
    if (memory.plan !== null) {
      memory.plan.forEach((plate, guardian) => { memory.used[guardian].push(plate); });
    }
    memory.picture = view.puzzle.picture;
    memory.plan = planFor(view.puzzle.missing.map((piece) => { return plateForPiece(view.puzzle.picture, piece); }), memory.used);
  }
  const next = view.guardians.find((guardian) => { return guardian.plate === null; });
  return { k: "step", h: next.guardian, p: memory.plan[next.guardian] };
}

// Plays a whole run alone from views, thinking `pause` ms before each move. Returns the finished table.
function playFromViews(seedNumber, pause = 0) {
  const table = started(seedNumber);
  const memory = {};
  for (let step = 0; step < 6000 && !table.session.over; step += 1) {
    table.wait(100);
    if (table.session.over) {
      break;
    }
    const view = table.view();
    assert.ok(view.hint === null || HINT_CODES.includes(view.hint));
    let extra = pause;
    if (view.phase === "damage" || view.phase === "adds") {
      extra = pause / 3;
    }
    if (table.box.now >= view.readyAt + extra) {
      const move = viewPlayer(view, memory);
      if (move !== null) {
        assert.equal(table.act(move), true, `${JSON.stringify(move)} was refused`);
      }
    }
  }
  assert.equal(table.session.over, true);
  return table;
}

const FOUR = shuroChi.coop.contextFor(["Ana", "Ben", "Cal", "Dee"]);

check("the same seed lays out the same game, and other seeds don't", () => {
  const first = setupState(shuroChi, seedFromNumber("SC", 5), {});
  assert.deepEqual(first, setupState(shuroChi, seedFromNumber("SC", 5), {}));
  assert.notDeepEqual(first.fixed.rooms, setupState(shuroChi, seedFromNumber("SC", 6), {}).fixed.rooms);
});

check("each puzzle room has three different symbols with four pieces missing", () => {
  for (let number = 0; number < 200; number += 1) {
    const rooms = setupState(shuroChi, seedFromNumber("SC", number), {}).fixed.rooms;
    assert.equal(rooms.length, 2);
    for (const room of rooms) {
      assert.equal(new Set(room.map((picture) => { return picture.symbol; })).size, 3);
      for (const picture of room) {
        assert.equal(new Set(picture.missing).size, 4);
        assert.ok(picture.missing.every((piece) => { return piece >= 0 && piece < 9; }));
      }
    }
  }
});

check("a picture is read facing it, with the nearest plates as its top row", () => {
  // Facing the left wall: the left column is nearest, and the front of the room is on your left.
  assert.deepEqual([0, 1, 2, 6].map((piece) => { return plateForPiece(0, piece); }), [6, 3, 0, 8]);
  assert.deepEqual([0, 4, 8].map((piece) => { return plateForPiece(1, piece); }), [0, 4, 8]);
  // Facing the right wall: the right column is nearest, and the back of the room is on your left.
  assert.deepEqual([0, 1, 2, 6].map((piece) => { return plateForPiece(2, piece); }), [2, 5, 8, 0]);
  for (const picture of [0, 1, 2]) {
    const plates = [...Array(9).keys()].map((piece) => { return plateForPiece(picture, piece); });
    assert.equal(new Set(plates).size, 9);
  }
  assert.equal(plateName(0), "back left");
  assert.equal(plateName(4), "centre");
  assert.equal(plateName(8), "front right");
});

check("a perfect run from views alone does everything and passes the judge", () => {
  for (let number = 0; number < 40; number += 1) {
    const table = playFromViews(number);
    assert.deepEqual(table.state.results.map((result) => { return result.base; }), [1000, 1000, 1000]);
    assert.equal(table.state.isFreed, true);
    assert.equal(table.view().bars.left, 0);
    const judged = judge(shuroChi, table.seed, {}, table.session.log, table.box.now);
    checkShuroChiRun(shuroChi, judged.traceResult);
    assert.equal(judged.result.score, table.session.localResult().score);
  }
});

check("somebody slower (over a second a move) still clears every floor", () => {
  for (let number = 0; number < 10; number += 1) {
    const table = playFromViews(number, 900);
    for (const result of table.state.results) {
      assert.equal(result.outcome, "won", JSON.stringify(table.state.results));
      assert.equal(result.slips, 0);
    }
    if (number === 0) {
      console.log(`     (one such run took ${Math.round(table.box.now / 1000)} s)`);
    }
  }
});

check("a replay gives the same state at every step", () => {
  const table = playFromViews(3);
  const first = evaluate(shuroChi, table.seed, {}, table.session.log, { isStrict: true });
  const second = evaluate(shuroChi, table.seed, {}, JSON.parse(JSON.stringify(table.session.log)), { isStrict: true });
  assert.deepEqual(first.traceResult.frames, second.traceResult.frames);
  assert.deepEqual(first.traceResult.path[first.traceResult.path.length - 1].state, table.state);
});

check("moves and views never change the state they are given", () => {
  const table = started(8);
  const before = JSON.stringify(table.state);
  shuroChi.apply(table.state, { k: "shoot", n: 0, t: 900, g: 0 });
  viewFor(table.state, 0, 90000);
  assert.equal(JSON.stringify(table.state), before);
});

check("the crystals come only when all the Taken are gone, and then the song runs twice as fast", () => {
  const table = started(1);
  assert.equal(table.act({ k: "prism", p: 0 }), false);
  const before = table.view().song.left;
  table.wait(1000);
  assert.equal(before - table.view().song.left, 1000);
  assert.deepEqual(table.view().foes.map((foe) => { return foe.name; }), ["Thrall", "Thrall", "Thrall", "Thrall", "Knight", "Eye of Riven"]);
  table.clearTaken();
  assert.equal(table.view().song.isQuick, true);
  const quick = table.view().song.left;
  table.wait(1000);
  assert.equal(quick - table.view().song.left, 2000);
  table.breakShield();
  assert.equal(table.view().song.isQuick, false);
});

check("the beams must all go the same way round, and either way works", () => {
  const table = started(1);
  table.clearTaken();
  table.takeCrystals();
  assert.equal(table.act({ k: "beam", p: 0, q: 0 }), false);
  table.must({ k: "beam", p: 0, q: 1 });
  table.must({ k: "beam", p: 1, q: 0 });
  table.must({ k: "beam", p: 2, q: 0 });
  assert.equal(table.state.phase, "prisms");
  assert.equal(table.state.slips, 1);
  assert.equal(table.view().lastEvent.kind, "crossed");
  assert.equal(table.view().lastEvent.guardian, 2, "alone too, it names the Guardian who shot last");
  for (const p of [0, 1, 2]) {
    table.must({ k: "beam", p, q: (p + 1) % 3 });
  }
  assert.equal(table.state.phase, "damage");
});

check("a crystal plate burns whoever stands on it too long", () => {
  const table = started(1);
  table.clearTaken();
  table.must({ k: "prism", p: 1 });
  table.must({ k: "prism", p: 0 });
  assert.equal(table.act({ k: "beam", p: 0, q: 2 }), false, "nobody stands there yet");
  table.must({ k: "beam", p: 0, q: 1 });
  table.wait(LEVELS[0].prismBurnMilliseconds - 500);
  const view = table.view();
  assert.equal(view.prisms[1].guardian, null);
  assert.equal(view.prisms[0].target, null, "a beam at somebody who left goes out");
  assert.equal(view.slips, 1);
});

check("her attack wipes the floor unless the bar goes in time", () => {
  const table = started(2);
  table.clearTaken();
  table.breakShield();
  for (let hit = 0; hit < 13; hit += 1) {
    table.must({ k: "fire" });
  }
  table.wait(9000);
  assert.deepEqual(table.state.results[0], { outcome: "wipe", reason: "attack", base: 0, bars: 0, pictures: 0, slips: 0 });
  assert.equal(table.act({ k: "go" }), false);
  table.wait(5400);
  assert.equal(table.state.round, 1);
  assert.equal(table.state.phase, "adds");
  assert.equal(table.view().foes[0].name, "Psion");
});

check("the Taken Essence buys time once a fight", () => {
  const table = started(2);
  table.clearTaken();
  table.breakShield();
  const endsAt = table.view().damage.endsAt;
  table.wait(6000);
  assert.equal(table.view().hint, "essence");
  table.must({ k: "super" });
  assert.equal(table.view().damage.endsAt, endsAt + 7000);
  assert.equal(table.view().essenceAt, 0, "alone there's no wait for the next one");
  table.wait(GAP);
  assert.equal(table.act({ k: "super" }), false);
  table.takeBar();
  assert.equal(table.state.bars, 1);
  assert.equal(table.view().foes[4].name, "Ogre");
});

check("the Taken Essence buys the same time however early it's used", () => {
  const table = started(2);
  table.clearTaken();
  table.breakShield();
  const endsAt = table.view().damage.endsAt;
  table.must({ k: "super" });
  assert.equal(table.view().damage.endsAt, endsAt + 7000);
});

check("in a party, whoever used the Essence can't use one again for 90 seconds", () => {
  const table = started(2, FOUR);
  const breakIt = () => {
    for (const foe of table.view().foes) {
      for (let hit = 0; hit < foe.hitsLeft; hit += 1) {
        table.must({ k: "shoot", n: foe.foe }, hit % 4);
      }
    }
    for (const seat of [0, 1, 2]) {
      table.must({ k: "prism", p: seat }, seat);
    }
    assert.equal(table.act({ k: "prism", p: 0 }, 3), false);
    assert.equal(table.act({ k: "beam", p: 1, q: 0 }, 0), false, "not your crystal");
    for (const seat of [0, 1, 2]) {
      table.must({ k: "beam", p: seat, q: prismOnTheRight(seat) }, seat);
    }
    assert.equal(table.state.phase, "damage");
  };
  breakIt();
  table.must({ k: "super" }, 1);
  for (let hit = 0; hit < 28; hit += 1) {
    if (hit % 4 === 0) {
      table.wait(GAP);
    }
    assert.equal(table.act({ k: "fire" }, hit % 4), true);
  }
  breakIt();
  table.wait(GAP);
  assert.equal(table.view(1).damage.canUseEssence, false);
  assert.equal(table.act({ k: "super" }, 1), false);
  assert.equal(table.act({ k: "super" }, 2), true);
});

check("a picture fills only while all four plates are held, and mistakes cost 25", () => {
  const table = started(4);
  table.toPuzzle();
  const wanted = table.wanted();
  const wrong = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((plate) => { return !wanted.includes(plate); });
  table.must({ k: "step", h: 0, p: wrong });
  assert.equal(table.view().slips, 1);
  assert.equal(table.view().guardians[0].isRight, false);
  table.must({ k: "step", h: 0, p: wanted[0] });
  assert.deepEqual(table.view().puzzle.filled, [table.view().puzzle.missing[0]]);
  table.wait(GAP);
  assert.equal(table.act({ k: "step", h: 1, p: wanted[0] }), false, "somebody stands there");
  table.must({ k: "step", h: 1, p: wanted[1] });
  table.must({ k: "off", h: 1 });
  assert.equal(table.view().puzzle.filled.length, 1);
  table.must({ k: "step", h: 1, p: wanted[1] });
  table.must({ k: "step", h: 2, p: wanted[2] });
  table.must({ k: "step", h: 3, p: wanted[3] });
  assert.equal(table.state.pictures, 1);
  assert.deepEqual(table.view().guardians[0].used, [wanted[0]]);
  table.solve();
  table.solve();
  assert.deepEqual(table.state.results[0], { outcome: "won", reason: null, base: 975, bars: 2, pictures: 3, slips: 1 });
});

check("only somebody who stands right is told to hold, alone and in a party", () => {
  const table = started(4);
  table.toPuzzle();
  const wanted = table.wanted();
  const wrong = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((plate) => { return !wanted.includes(plate); });
  assert.equal(table.view().hint, "read");
  table.must({ k: "step", h: 1, p: wanted[1] });
  assert.equal(table.view().hint, "stand");
  table.must({ k: "step", h: 0, p: wrong });
  assert.equal(table.view().hint, "move");
  table.must({ k: "step", h: 2, p: wanted[2] });
  table.must({ k: "step", h: 3, p: wanted[3] });
  assert.equal(table.view().hint, "move", "all four stand, but one stands wrong");

  const party = started(4, FOUR);
  clearFight(party);
  clearFight(party);
  const plates = party.wanted();
  const wrongPlate = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((plate) => { return !plates.includes(plate); });
  party.must({ k: "step", h: 0, p: wrongPlate }, 0);
  party.must({ k: "step", h: 1, p: plates[1] }, 1);
  assert.deepEqual([0, 1, 2].map((seat) => { return party.view(seat).hint; }), ["move", "hold", "read"]);
});

// A party of four people takes a bar.
function clearFight(table) {
  for (const foe of table.view().foes) {
    for (let hit = 0; hit < foe.hitsLeft; hit += 1) {
      table.must({ k: "shoot", n: foe.foe }, hit % 4);
    }
  }
  for (const seat of [0, 1, 2]) {
    table.must({ k: "prism", p: seat }, seat);
  }
  for (const seat of [0, 1, 2]) {
    table.must({ k: "beam", p: seat, q: prismOnTheRight(seat) }, seat);
  }
  for (let hit = 0; hit < 28; hit += 1) {
    if (hit % 4 === 0) {
      table.wait(GAP);
    }
    assert.equal(table.act({ k: "fire" }, hit % 4), true);
  }
}

check("people who block the picture are told to swap, one at a time, and then it can be filled", () => {
  let swaps = 0;
  const games = [[44, 3], [257, 1], [292, 1], [32, 3], [124, 3], [107, 3]];
  for (let number = 0; number < 60; number += 1) {
    games.push([number, 1 + (number % 3)]);
  }
  for (const [number, peopleCount] of games) {
    const table = started(number, shuroChi.coop.contextFor(["Ana", "Ben", "Cal"].slice(0, peopleCount)));
    const memories = [];
    for (let seat = 0; seat < peopleCount; seat += 1) {
      memories.push({ used: [], floor: -1, picture: 0, last: null });
    }
    for (let step = 0; step < 9000 && !table.session.over; step += 1) {
      table.wait(200);
      const told = [];
      for (let seat = 0; seat < peopleCount && !table.session.over; seat += 1) {
        const view = table.view(seat);
        const memory = rememberPlates(memories[seat], view, seat);
        if (view.hint === "swap") {
          told.push(seat);
        }
        if (table.box.now < view.readyAt + 600 + seat * 90) {
          continue;
        }
        const move = heedingMove(view, seat, memory);
        if (move !== null) {
          table.act(move, seat);
        }
      }
      swaps += told.length;
    }
    const outcomes = table.state.results.map((result) => { return result.outcome; });
    assert.deepEqual(outcomes, ["won", "won", "won"], `seed ${number}, ${peopleCount} people: ${JSON.stringify(table.state.results)}`);
  }
  assert.ok(swaps > 0, "nobody was ever told to swap");
});

// Keeps note of the plates somebody has used up, from what they see.
function rememberPlates(memory, view, seat) {
  if (memory.floor !== view.floor) {
    Object.assign(memory, { used: [], floor: view.floor, picture: 0, last: null });
  }
  if (view.puzzle !== null) {
    if (view.puzzle.picture !== memory.picture) {
      memory.used.push(memory.last);
      memory.picture = view.puzzle.picture;
    }
    if (view.guardians[seat].plate !== null) {
      memory.last = view.guardians[seat].plate;
    }
  }
  return memory;
}

// Somebody who takes the first free plate they haven't used, and goes to another one when told to swap.
function heedingMove(view, seat, memory) {
  if (view.phase !== "puzzle") {
    const move = partyMove(view);
    if (view.hint === "essence") {
      return { k: "super" };
    }
    return move;
  }
  const isStanding = view.guardians[seat].plate !== null;
  if (view.t < view.puzzle.openAt || (isStanding && view.hint !== "swap") || view.hint === "wait") {
    return null;
  }
  const taken = view.guardians.map((guardian) => { return guardian.plate; });
  const plate = view.puzzle.missing.map((piece) => { return plateForPiece(view.puzzle.picture, piece); }).find((candidate) => {
    return !taken.includes(candidate) && !memory.used.includes(candidate);
  });
  if (plate === undefined) {
    return null;
  }
  return { k: "step", h: seat, p: plate };
}

check("nobody can use the same plate twice, whichever picture it is for", () => {
  let tried = 0;
  for (let number = 0; number < 30; number += 1) {
    const table = started(number);
    table.toPuzzle();
    table.solve();
    table.wait(1300);
    const usedPlate = table.wanted().find((plate) => { return table.state.used.flat().includes(plate); });
    if (usedPlate === undefined) {
      continue;
    }
    tried += 1;
    const guardian = table.state.used.findIndex((plates) => { return plates.includes(usedPlate); });
    table.must({ k: "step", h: guardian, p: usedPlate });
    assert.equal(table.view().lastEvent.kind, "reused");
    assert.equal(table.view().guardians[guardian].plate, null);
    table.wait(GAP);
    assert.equal(table.act({ k: "step", h: guardian, p: 0 }), false, "still dazed");
    table.must({ k: "step", h: (guardian + 1) % 4, p: usedPlate });
    assert.equal(table.view().guardians[(guardian + 1) % 4].isRight, true);
  }
  assert.ok(tried > 10);
});

check("whatever plates two pictures took, the third can always be filled", () => {
  for (let number = 0; number < 300; number += 1) {
    const room = setupState(shuroChi, seedFromNumber("SC", number), {}).fixed.rooms[number % 2];
    const used = [[], [], [], []];
    room.forEach((picture, index) => {
      const wanted = picture.missing.map((piece) => { return plateForPiece(index, piece); });
      const turned = [...wanted.slice(number % 4), ...wanted.slice(0, number % 4)];
      const plan = planFor(turned, used);
      assert.notEqual(plan, null);
      plan.forEach((plate, guardian) => { used[guardian].push(plate); });
    });
  }
});

check("a plate burns, and a Phalanx pushes off whoever stood longest", () => {
  const table = started(4);
  table.toPuzzle();
  const wanted = table.wanted();
  table.must({ k: "step", h: 2, p: wanted[0] });
  table.wait(LEVELS[0].plateBurnMilliseconds + 200);
  assert.equal(table.view().guardians[2].plate, null);
  assert.equal(table.view().lastEvent.kind, "burnt");
  assert.equal(table.view().slips, 1);
  assert.notEqual(table.view().puzzle.phalanx, null);
  table.wait(1500);
  table.must({ k: "step", h: 3, p: wanted[1] });
  table.must({ k: "step", h: 1, p: wanted[2] });
  table.wait(4000);
  assert.equal(table.view().lastEvent.kind, "pushed");
  assert.equal(table.view().lastEvent.guardian, 3);
  assert.equal(table.view().slips, 1, "a push is no mistake");
  table.wait(LEVELS[0].phalanxGapMilliseconds);
  table.must({ k: "phalanx" });
  assert.equal(table.view().puzzle.phalanx, null);
});

check("the second puzzle floor doesn't show used plates, and no view gives the next picture away", () => {
  const table = started(4);
  table.toPuzzle();
  const rooms = table.state.fixed.rooms;
  const text = JSON.stringify(table.view());
  assert.ok(!text.includes("rooms"));
  assert.ok(!text.includes("botSeed"));
  assert.equal(table.view().puzzle.symbol, rooms[0][0].symbol);
  table.solve();
  table.solve();
  table.solve();
  table.wait(5400);
  table.toPuzzle();
  table.solve();
  assert.equal(table.view().guardians[0].used, null);
});

check("the song wipes a floor that takes too long, and the run goes on to the end", () => {
  const table = started(6);
  table.clearTaken();
  table.wait(LEVELS[0].songMilliseconds);
  assert.equal(table.state.results[0].reason, "song");
  table.wait(LEVELS[1].songMilliseconds + LEVELS[2].songMilliseconds + 12000);
  assert.equal(table.session.over, true);
  assert.equal(table.state.isFreed, false);
  assert.deepEqual(table.state.results.map((result) => { return result.outcome; }), ["wipe", "wipe", "wipe"]);
});

check("three bots and somebody who plays along clear every floor", () => {
  let perfect = 0;
  for (let number = 0; number < 40; number += 1) {
    const table = started(number, shuroChi.coop.contextFor(["Ana"]));
    for (let step = 0; step < 9000 && !table.session.over; step += 1) {
      table.wait(200);
      if (table.session.over) {
        break;
      }
      const view = table.view();
      if (table.box.now < view.readyAt + 700) {
        continue;
      }
      const move = partyMove(view);
      if (move !== null) {
        table.act(move);
      }
    }
    assert.deepEqual(table.state.results.map((result) => { return result.outcome; }), ["won", "won", "won"], `seed ${number}: ${JSON.stringify(table.state.results)}`);
    if (table.state.results.every((result) => { return result.slips === 0; })) {
      perfect += 1;
    }
  }
  assert.ok(perfect > 20, `only ${perfect} without a slip`);
});

// What somebody in seat 0 of a party does: shoots, and goes to a right plate they haven't used that is free.
function partyMove(view) {
  if (view.phase === "adds") {
    const foe = view.foes.find((entry) => { return entry.hitsLeft > 0; });
    if (foe === undefined) {
      return null;
    }
    return { k: "shoot", n: foe.foe };
  }
  if (view.phase === "damage") {
    return { k: "fire" };
  }
  if (view.phase === "prisms") {
    const mine = view.prisms.find((prism) => { return prism.isYours; });
    if (mine !== undefined) {
      if (view.hint === "beam") {
        return { k: "beam", p: mine.prism, q: prismOnTheRight(mine.prism) };
      }
      return null;
    }
    const free = view.prisms.find((prism) => { return prism.guardian === null; });
    if (free === undefined) {
      return null;
    }
    return { k: "prism", p: free.prism };
  }
  if (view.phase !== "puzzle" || view.guardians[0].plate !== null || view.t < view.puzzle.openAt) {
    return null;
  }
  const taken = view.guardians.map((guardian) => { return guardian.plate; });
  const plate = view.puzzle.missing.map((piece) => { return plateForPiece(view.puzzle.picture, piece); }).find((candidate) => {
    const isUsed = view.guardians[0].used !== null && view.guardians[0].used.includes(candidate);
    return !taken.includes(candidate) && !isUsed;
  });
  if (plate === undefined) {
    return null;
  }
  return { k: "step", h: 0, p: plate };
}

check("somebody who left is played by a bot, and bots alone clear the game on every seed", () => {
  for (let number = 0; number < 60; number += 1) {
    const table = started(number, shuroChi.coop.contextFor(["Ana", "Ben"]));
    table.wait(3000);
    assert.equal(table.act(shuroChi.coop.leaveAction(0)), true);
    assert.equal(table.act(shuroChi.coop.leaveAction(1)), false, "the last person can't be replaced");
  }
  let won = 0;
  for (let number = 0; number < 100; number += 1) {
    const state = setupState(shuroChi, seedFromNumber("SC", number), shuroChi.coop.contextFor(["Ana"]));
    state.humans = [];
    let current = shuroChi.apply({ ...state, humans: [0] }, { k: "go", t: 0, g: 0 });
    current = { ...current, humans: [], botAt: [500, 700, 900, 1100] };
    const end = playBots(current);
    won += end.results.filter((result) => { return result.outcome === "won"; }).length;
  }
  assert.equal(won, 300);
});

// Lets time run for a table of nothing but bots until the game is over.
function playBots(state) {
  let current = state;
  for (let time = current.t; time < 900000 && current.phase !== "done"; time += 1000) {
    current = JSON.parse(JSON.stringify(viewless(current, time)));
  }
  return current;
}

// The state at `time`, with the next floor started when its break is over.
function viewless(state, time) {
  const action = autoAction(state, time);
  if (action !== null && action.k === "go") {
    const next = shuroChi.apply({ ...state, humans: [0] }, action);
    return { ...next, humans: [], botAt: [time + 500, time + 700, time + 900, time + 1100] };
  }
  return shuroChi.apply(state, { k: "w", t: time, g: 0 });
}

check("a bot stands in for somebody who stands still, and they get their Guardian back with a move", () => {
  for (let number = 0; number < 20; number += 1) {
    const table = started(number, shuroChi.coop.contextFor(["Ana", "Ben", "Cas"]));
    table.wait(AWAY_MILLISECONDS - 400);
    assert.deepEqual(table.view().seats.map((seat) => { return seat.isAway; }), [false, false, false, false]);
    table.wait(600);
    assert.deepEqual(table.view().seats.map((seat) => { return seat.isAway; }), [true, true, true, false]);
    // Nobody ever moves, and still no floor is lost.
    if (number % 2 === 0) {
      table.wait(500000);
      assert.deepEqual(table.state.results.map((result) => { return result.outcome; }), ["won", "won", "won"], `seed ${number}`);
      continue;
    }
    while (table.state.phase !== "puzzle" || table.state.openAt > table.box.now) {
      table.wait(200);
    }
    const wrongPlate = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((plate) => { return !table.wanted().includes(plate); });
    table.must({ k: "step", h: 1, p: wrongPlate }, 1);
    assert.deepEqual(table.view(1).seats.map((seat) => { return seat.isAway; }), [true, false, true, false]);
    table.wait(2000);
    assert.equal(table.view(1).guardians[1].plate, wrongPlate, "no bot moves the Guardian of somebody who's back");
  }
});

check("standing still counts on over a lost floor, and never for somebody who plays alone", () => {
  const party = started(3, FOUR);
  const lost = { ...party.state, phase: "break", round: 1, t: 20000, phaseAt: 20000, breakEndsAt: 25000, actedAt: [0, 18000, 0, 0] };
  const next = shuroChi.apply(lost, { k: "go", t: 25000, g: 0 });
  assert.deepEqual(next.actedAt, [5000, 23000, 5000, 5000]);
  assert.deepEqual(viewFor(next, 0, 5000 + AWAY_MILLISECONDS).seats.map((seat) => { return seat.isAway; }), [true, false, true, true]);
  const alone = started(3);
  alone.wait(AWAY_MILLISECONDS + 5000);
  assert.equal(alone.view().seats[0].isAway, false);
  assert.equal(alone.view().foes.every((foe) => { return foe.hitsLeft > 0; }), true);
});

check("you can only move your own Guardian in a party", () => {
  const table = started(1, FOUR);
  assert.equal(shuroChi.validAction(table.state, { k: "step", h: 1, p: 0, t: 500, g: 0 }), false);
  assert.equal(shuroChi.validAction(table.state, { k: "w", t: 500, g: 1 }), false);
  assert.equal(shuroChi.validAction(table.state, { k: "shoot", n: 0, t: 500, g: 3 }), true);
});

check("nonsense moves are refused, and button mashing never breaks anything", () => {
  const table = started(1);
  const bad = [
    null, 5, [], {}, { k: "x", t: 1, g: 0 }, { k: "shoot", t: 400, g: 0 }, { k: "shoot", n: 9, t: 400, g: 0 }, { k: "shoot", n: 0.5, t: 400, g: 0 },
    { k: "shoot", n: 0, t: 400, g: 1 }, { k: "shoot", n: 0, t: "400", g: 0 }, { k: "shoot", n: 0, t: 400, g: 0, z: 1 }, { k: "toString", t: 400, g: 0 },
    { k: "shoot", n: "0", t: 400, g: 0 }, { k: "shoot", n: 0, t: 99999999, g: 0 },
  ];
  for (const action of bad) {
    assert.equal(shuroChi.validAction(table.state, action), false, JSON.stringify(action));
    assert.equal(typeof describeAction(action), "string");
  }
  for (let number = 0; number < 12; number += 1) {
    let context = {};
    let seats = 1;
    if (number % 2 === 1) {
      context = shuroChi.coop.contextFor(["Ana", "Ben"]);
      seats = 2;
    }
    const mashed = started(number, context);
    let roll = number * 7919 + 1;
    const pick = (count) => {
      roll = (roll * 48271) % 2147483647;
      return roll % count;
    };
    for (let step = 0; step < 4000 && !mashed.session.over; step += 1) {
      mashed.wait(pick(220));
      const moves = [
        { k: "shoot", n: pick(6) }, { k: "prism", p: pick(3) }, { k: "beam", p: pick(3), q: pick(3) }, { k: "fire" }, { k: "super" },
        { k: "step", h: pick(4), p: pick(9) }, { k: "off", h: pick(4) }, { k: "phalanx" }, { k: "fire" },
      ];
      mashed.act(moves[pick(moves.length)], pick(seats));
      JSON.stringify(mashed.view());
    }
    for (const result of mashed.state.results) {
      assert.ok(result === null || (result.base >= 0 && result.base <= 1000));
    }
    const replayed = evaluate(shuroChi, mashed.seed, context, mashed.session.log, { isStrict: true });
    assert.deepEqual(replayed.traceResult.path[replayed.traceResult.path.length - 1].state, mashed.state);
  }
});

check("the server refuses a party's log, a wrong stamp and moves that came too fast", () => {
  const table = playFromViews(2);
  const good = evaluate(shuroChi, table.seed, {}, table.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(good), null);
  const party = started(1, FOUR);
  const partyTrace = evaluate(shuroChi, party.seed, FOUR, party.session.log, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(partyTrace).code, "coop");
  assert.throws(() => { checkShuroChiRun(shuroChi, partyTrace); }, /alone/);
  checkShuroChiRun({ id: "other" }, null);
  const late = JSON.parse(JSON.stringify(table.session.log));
  late[2][0] += 1500;
  for (let index = 3; index < late.length; index += 1) {
    late[index][0] = Math.max(late[index][0], late[2][0]);
  }
  const lateTrace = evaluate(shuroChi, table.seed, {}, late, { isStrict: true }).traceResult;
  assert.equal(checkStampedLog(lateTrace).code, "stamp");
});

check("a party's moves can be sent, and a shared link leaves the names out", () => {
  for (const kind of shuroChi.coop.allowedKinds) {
    assert.deepEqual(cleanIntent({ k: kind, h: 1, p: 2, t: 5, g: 3 }), { k: kind, h: 1, p: 2 });
  }
  assert.deepEqual(shuroChi.coop.sharedContext(FOUR), { h: 4 });
  for (const action of [{ k: "step", h: 2, p: 4 }, { k: "off", h: 0 }, { k: "prism", p: 1 }, { k: "w" }, { k: "go" }]) {
    assert.notEqual(describeAction(action), "A move");
  }
});

console.log(`${passed} checks passed`);
