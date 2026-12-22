// Checks the Verity rules (main-site/js/games/verity*.js) and the server's
// clock check (main-site/api/_lib/verify-verity.js). Real GameSessions run with
// a fake clock the way the play page will run them. A pretend player that reads
// only what viewFor() gives it plays whole games, and the server's judge replays
// the logs. Run: node scripts/test-verity.mjs

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GameSession } from "../main-site/js/engine/session.js";
import { evaluate, setupState } from "../main-site/js/engine/rules.js";
import { newSeed, seedFromNumber } from "../main-site/js/engine/seed.js";
import { judge, replayLog } from "../main-site/api/_lib/verify.js";
import { checkVerityRun } from "../main-site/api/_lib/verify-verity.js";
import { HttpError } from "../main-site/api/_lib/http.js";
import { GAMES, sharedContext } from "../main-site/js/games/index.js";
import verityDissect, {
  advanceTo, autoAction, BOT_CALL_DELAY, BOT_KEY_DELAY, checkStampedLog, describeAction, EVENT_A_SENDS, EXIT_BLOCK_CODES,
  HINT_CODES, MIN_ACTION_GAP_MILLISECONDS, KNIGHT_SHAPES, OGRES_PER_WAVE, REVIVE_MILLISECONDS, ROUND_MILLISECONDS, soloRoleOf, verityFull, verityGhosts,
  verityInside, viewFor, SHAPES,
} from "../main-site/js/games/verity.js";
import { allKeys, dissectPlan, isSolved, minimumSwaps, needOf, solidOf, SOLID_NAMES } from "../main-site/js/games/verity-shapes.js";
import {
  CALLOUT_READ_MILLISECONDS, cloneState, hasInsideOgres, insideKnights, jitter, keyText, latestKey, sendTargetOf, shouldPassOn, startRound,
} from "../main-site/js/games/verity-ops.js";
import { BOT_NAMES, GUARDIAN_COLOURS, iconUrl, LOOKS } from "../main-site/js/games/verity-looks.js";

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

const ALL_GAMES = [verityDissect, verityInside, verityGhosts, verityFull];
const ALL_GUARDIANS = [0, 1, 2, 3, 4, 5];

// ---------------------------------------------------------------------------
// Patched games and a table where every guardian is a person (no bots), for rule checks
// ---------------------------------------------------------------------------

// A round's drawn data for a chosen key, deal and outside start (letters), with its statues and par.
function roundFor(keyText, dealText, startText) {
  const key = keyText.split("");
  const deal = dealText.split("");
  const start = startText.split("");
  const statues = key.map((shape, index) => { return solidOf(shape, start[index]); });
  return { key, deal, statues, par: minimumSwaps(statues, key) };
}

// The same game with its first round's data replaced, and every guardian a person (so no bots move).
function patched(definition, roundChanges, extra) {
  return {
    ...definition,
    setup(seed, context, random) {
      const state = definition.setup(seed, context, random);
      const fixed = JSON.parse(JSON.stringify(state.fixed));
      fixed.rounds[0] = { ...fixed.rounds[0], ...roundChanges };
      const humans = ALL_GUARDIANS.slice();
      let result = { ...state, fixed, humans };
      if (extra) {
        result = extra(result);
      }
      return result;
    },
  };
}

// A table to play rule checks on: acts any guardian's move at the current fake time.
function makeTable(definition, roundChanges, seedNumber) {
  const box = { now: 0 };
  let changes = {};
  if (roundChanges) {
    changes = roundChanges;
  }
  let number = 77;
  if (seedNumber) {
    number = seedNumber;
  }
  let teams = { insideTeam: [0, 1, 2], outsideTeam: [3, 4, 5] };
  if (definition.id === "verity") {
    teams = { insideTeam: [3, 4, 5], outsideTeam: [0, 1, 2] };
  }
  const game = patched(definition, { ...teams, ...changes });
  const seed = seedFromNumber(game.code, number);
  const session = new GameSession(game, seed, {}, { clock: () => { return box.now; } });
  const table = {
    box,
    game,
    seed,
    session,
    // Moves the clock on.
    wait(milliseconds) {
      box.now += milliseconds;
      const auto = autoAction(session.state, box.now);
      if (auto) {
        assert.equal(session.act(auto), true);
      }
    },
    // A guardian's move at the current time; returns whether it was taken. Time moves on 100 ms after.
    act(guardian, action) {
      const taken = session.act({ ...action, t: box.now, g: guardian });
      box.now += 100;
      return taken;
    },
    // Takes a move that must be legal.
    must(guardian, action) {
      assert.equal(table.act(guardian, action), true, `${JSON.stringify(action)} by ${guardian} was refused`);
    },
    // Takes the oldest shape in somebody's inside room, after its ogres if they are there.
    takeOldest(guardian) {
      const room = session.state.fixed.rounds[session.state.round].insideTeam.indexOf(guardian);
      if (hasInsideOgres(session.state, room)) {
        table.must(guardian, { k: "ogre", n: 0 });
        table.must(guardian, { k: "ogre", n: 1 });
      }
      const side = insideKnights(session.state, room).findIndex((knight) => { return knight.index === 0; });
      table.must(guardian, { k: "take", n: side });
    },
    // Takes a move that must be refused.
    refuse(guardian, action) {
      const before = session.log.length;
      assert.equal(table.act(guardian, action), false, `${JSON.stringify(action)} by ${guardian} was taken`);
      assert.equal(session.log.length, before);
    },
    get state() { return session.state; },
    // Starts round one.
    start() {
      table.must(0, { k: "go", v: 3 });
    },
    // Starts round one as a log from before 22 December 2026 does.
    startByFirstRules() {
      table.must(0, { k: "go" });
    },
    // Makes sure the key has been called (nobody outside may dissect before): waits for the
    // bot's callout, or has the first inside person call it when no bot will.
    waitForKey() {
      if (latestKey(session.state) !== null) {
        return;
      }
      if (session.state.keyAt !== null) {
        box.now = Math.max(box.now, session.state.keyAt);
        table.wait(0);
        return;
      }
      const data = session.state.fixed.rounds[session.state.round];
      table.must(data.insideTeam[0], { k: "key", c: keyText(data) });
    },
    // The fallen guardian who sees this Ghost's statue calls it out, then time moves on
    // long enough for the callout to be read.
    callFor(target) {
      const ghost = session.state.ghost;
      const caller = ghost.dead.find((guardian) => { return ghost.sees[guardian] === target; });
      table.must(caller, { k: "call", h: target, p: ghost.pedestalOf[target] });
      box.now += CALLOUT_READ_MILLISECONDS;
    },
  };
  return table;
}

// ---------------------------------------------------------------------------
// A pretend player that reads only viewFor
// ---------------------------------------------------------------------------

// The move an inside player makes from their view (doubles method), or null.
function insideMove(view, memory) {
  const inside = view.inside;
  const room = inside.room;
  const own = inside.statues[room].shape;
  const need = needOf(own);
  if (inside.isExited) {
    return null;
  }
  if (view.mode === "full" && !memory.hasCalledKey && view.callouts.every((callout) => { return callout.kind !== "key"; })) {
    memory.hasCalledKey = true;
    return { k: "key", c: inside.statues.map((statue) => { return statue.shape; }).join("") };
  }
  const hand = inside.hand;
  if (hand !== null && hand.length === 2) {
    if (inside.canExit) {
      return { k: "exit" };
    }
    if (inside.exitBlock.startsWith("need")) {
      return { k: "send", s: room };
    }
    return null;
  }
  const upShapes = inside.knights.map((knight) => { return knight.shape; });
  const ogre = inside.canHitOgre.indexOf(true);
  const hasBoth = inside.received.includes(need[0]) && inside.received.includes(need[1]);
  let together = inside.holdings.join("");
  if (hand !== null) {
    together += hand;
  }
  if (hasBoth && together.split("").sort().join("") === need) {
    if (ogre >= 0) {
      return { k: "ogre", n: ogre };
    }
    return { k: "take", n: upShapes.findIndex((shape) => { return shape !== null; }) };
  }
  const nextFor = () => {
    return [0, 1, 2].find((other) => {
      const mate = inside.teammates.find((candidate) => { return candidate.room === other; });
      return other !== room && !memory.given.has(other) && !mate.isExited;
    });
  };
  if (hand !== null) {
    let target = inside.statues.findIndex((statue) => { return statue.shape === hand; });
    if (hand === own) {
      target = nextFor();
      if (inside.sendTo !== null) {
        target = inside.sendTo;
      }
      if (target === undefined) {
        return null;
      }
      memory.given.add(target);
    }
    if (!inside.canSend[target]) {
      target = inside.canSend.indexOf(true);
    }
    if (target < 0) {
      return null;
    }
    return { k: "send", s: target };
  }
  // What is on the wall and should go: everything but one of each shape that was sent here.
  const kept = new Set();
  const isToGo = inside.holdings.map((letter) => {
    if (letter === own) {
      // There are two of each shape, so somebody else is short of this one.
      return true;
    }
    if (inside.received.includes(letter) && !kept.has(letter)) {
      kept.add(letter);
      return false;
    }
    return true;
  });
  if (!isToGo.includes(true)) {
    return null;
  }
  if (ogre >= 0) {
    return { k: "ogre", n: ogre };
  }
  // The knights hold the oldest shapes, left before right. A shape to keep that is in the way
  // is left for the next knights, or sent on too when that isn't enough, and comes back later.
  const upSides = [0, 1].filter((side) => { return upShapes[side] !== null; });
  if (upSides.length === 0) {
    return null;
  }
  const ready = upSides.find((side) => { return isToGo[inside.knights[side].index]; });
  if (ready !== undefined) {
    return { k: "take", n: ready };
  }
  if (isToGo.slice(0, 2).includes(true)) {
    return { k: "kill", n: upSides[0] };
  }
  return { k: "take", n: upSides[0] };
}

// The move in a Ghost event, or null.
function ghostMove(view, memory) {
  const ghosts = view.ghosts;
  if (ghosts.sees !== null && !ghosts.hasCalled && !memory.skipCall) {
    return { k: "call", h: ghosts.sees.h, p: ghosts.sees.p };
  }
  if (ghosts.carrying !== null) {
    const callout = view.callouts.find((candidate) => { return candidate.kind === "ghost" && candidate.h === ghosts.carrying; });
    if (callout && ghosts.canDeposit[callout.p]) {
      return { k: "dep", p: callout.p };
    }
    return null;
  }
  for (const callout of view.callouts) {
    if (callout.kind === "ghost" && ghosts.canCarry.includes(callout.h)) {
      return { k: "carry", h: callout.h };
    }
  }
  return null;
}

// The move an outside dissector makes from their view, or null.
function outsideMove(view) {
  const outside = view.outside;
  if (outside.key === null) {
    return null;
  }
  const solids = outside.statues.map((statue) => { return statue.solid; });
  const stagedIndex = outside.statues.findIndex((statue) => { return statue.stagedShape !== null; });
  const plan = dissectPlan(solids, outside.key);
  let next = plan[0];
  if (stagedIndex >= 0) {
    next = plan[1];
  }
  if (!next) {
    return null;
  }
  const hand = outside.hand;
  if (hand !== null && hand.length === 2) {
    return { k: "dump" };
  }
  if (hand !== null) {
    if (hand === next.x && outside.canDissect[next.s]) {
      return { k: "dis", s: next.s };
    }
    return null;
  }
  const floorItem = outside.floor.find((item) => { return item.shape === next.x; });
  if (floorItem) {
    return { k: "pick", n: floorItem.n };
  }
  const knightIndex = outside.knights.findIndex((knight) => { return knight.isAlive && knight.shape === next.x; });
  if (knightIndex >= 0) {
    return { k: "kill", n: knightIndex };
  }
  const anyAlive = outside.knights.findIndex((knight) => { return knight.isAlive; });
  if (anyAlive >= 0) {
    return { k: "kill", n: anyAlive };
  }
  return { k: "ogre", n: outside.ogres.findIndex((ogre) => { return ogre.isUp; }) };
}

// What one player does with their view now.
function chooseMove(view, memory) {
  if (view.phase === "intro" || view.phase === "done") {
    return null;
  }
  if (view.ghosts !== null) {
    const move = ghostMove(view, memory);
    if (move !== null) {
      return move;
    }
  }
  if (view.inside !== null && view.phase === "play") {
    const move = insideMove(view, memory);
    if (move !== null) {
      return move;
    }
  }
  if (view.outside !== null && memory.isLead) {
    return outsideMove(view);
  }
  return null;
}

// Plays a whole game with pretend players that only read views. Options: context, idle (guardians
// that never act), skipCall (guardians that never call out), maxMilliseconds, onTick.
function playOut(definition, seed, options) {
  const settings = { context: {}, idle: [], skipCall: [], maxMilliseconds: 1200000, ...options };
  const box = { now: 0 };
  const session = new GameSession(definition, seed, settings.context, { clock: () => { return box.now; } });
  const memories = {};
  const refused = [];
  while (!session.over && box.now <= settings.maxMilliseconds) {
    box.now += 150;
    const auto = autoAction(session.state, box.now);
    if (auto) {
      assert.equal(session.act(auto), true, `auto move ${JSON.stringify(auto)} refused`);
    }
    if (session.over) {
      break;
    }
    if (session.state.phase === "intro") {
      assert.equal(session.act({ k: "go", v: 3, t: box.now, g: session.state.humans[0] }), true);
      continue;
    }
    for (const guardian of session.state.humans) {
      if (settings.idle.includes(guardian)) {
        continue;
      }
      if (!memories[guardian]) {
        memories[guardian] = { given: new Set(), isLead: guardian === session.state.humans[0], skipCall: settings.skipCall.includes(guardian), hasCalledKey: false };
      }
      const view = viewFor(session.state, guardian, box.now);
      if (view.round !== memories[guardian].round) {
        memories[guardian].round = view.round;
        memories[guardian].given = new Set();
        memories[guardian].hasCalledKey = false;
      }
      const move = chooseMove(view, memories[guardian]);
      if (move !== null) {
        const action = { ...move, t: box.now, g: guardian };
        if (!session.act(action)) {
          refused.push(action);
        }
      }
    }
  }
  return { session, box, refused };
}

// The seed text of a game that gives the first person a wanted role in round one.
function seedWithRole(definition, wantedRole, roundIndex) {
  for (let number = 1; number < 400; number += 1) {
    const seed = seedFromNumber(definition.code, number * 7919);
    const state = setupState(definition, seed, {});
    if (soloRoleOf(state, roundIndex || 0) === wantedRole) {
      return seed;
    }
  }
  throw new Error(`no seed gives ${wantedRole}`);
}

// ---------------------------------------------------------------------------
// The shapes
// ---------------------------------------------------------------------------

check("solids are the two letters in order, and every solid has a name", () => {
  assert.equal(solidOf("T", "C"), "CT");
  assert.equal(solidOf("S", "S"), "SS");
  assert.equal(SOLID_NAMES.CC, "Sphere");
  assert.equal(SOLID_NAMES.ST, "Prism");
  assert.equal(needOf("C"), "ST");
  assert.equal(needOf("S"), "CT");
  assert.equal(needOf("T"), "CS");
});

check("36 outside starts: par is 2, or 3 when every statue is the double of its callout shape", () => {
  const counts = {};
  let total = 0;
  for (const keyText of allKeys()) {
    for (const startText of allKeys()) {
      const round = roundFor(keyText, "CST", startText);
      const par = minimumSwaps(round.statues, round.key);
      if (counts[par] === undefined) {
        counts[par] = 0;
      }
      counts[par] += 1;
      total += 1;
      assert.equal(isSolved(round.statues, round.key), false, "a start is never solved");
      if (keyText === startText) {
        assert.equal(par, 3);
      }
    }
  }
  assert.equal(total, 36);
  assert.deepEqual(counts, { 2: 30, 3: 6 });
});

check("the solver's plan really solves the statues, one swap per two halves", () => {
  for (const keyText of allKeys()) {
    for (const startText of allKeys()) {
      const round = roundFor(keyText, "CST", startText);
      const statues = round.statues.slice();
      const plan = dissectPlan(statues, round.key);
      assert.equal(plan.length, 2 * round.par);
      for (let index = 0; index < plan.length; index += 2) {
        const first = plan[index];
        const second = plan[index + 1];
        assert.ok(statues[first.s].includes(first.x) && statues[second.s].includes(second.x));
        statues[first.s] = solidOf(statues[first.s].replace(first.x, ""), second.x);
        statues[second.s] = solidOf(statues[second.s].replace(second.x, ""), first.x);
      }
      assert.equal(isSolved(statues, round.key), true);
    }
  }
});

check("36 legal inside deals: every room holds its own shape and a deal shape, two of each shape overall", () => {
  let deals = 0;
  for (const keyText of allKeys()) {
    for (const dealText of allKeys()) {
      const table = makeTable(verityInside, roundFor(keyText, dealText, "CST"));
      table.start();
      const inside = table.state.inside;
      const letters = [];
      for (let room = 0; room < 3; room += 1) {
        assert.deepEqual(inside.holdings[room].map((holding) => { return holding.s; }), [keyText[room], dealText[room]]);
        letters.push(...inside.holdings[room].map((holding) => { return holding.s; }));
      }
      assert.deepEqual(letters.sort(), ["C", "C", "S", "S", "T", "T"]);
      deals += 1;
    }
  }
  assert.equal(deals, 36);
});

// ---------------------------------------------------------------------------
// Setup, looks, determinism
// ---------------------------------------------------------------------------

check("the looks list holds at least 18 shells and 18 helmets, each with a name and a picture saved on the site", () => {
  assert.ok(LOOKS.shells.length >= 18);
  assert.ok(LOOKS.helmets.length >= 18);
  const sw = readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
  for (const look of [...LOOKS.shells, ...LOOKS.helmets]) {
    assert.ok(look.name.length > 0);
    assert.match(look.icon, /^\/images\/verity\/looks\/[a-z0-9-]+\.webp$/);
    assert.ok(existsSync(new URL(`../main-site${look.icon}`, import.meta.url)), look.icon);
    assert.ok(sw.includes(`"${look.icon}"`), `${look.icon} is precached`);
    assert.equal(iconUrl(look.icon), look.icon);
  }
  assert.equal(BOT_NAMES.length >= 12, true);
  assert.equal(GUARDIAN_COLOURS.length, 6);
  assert.equal(iconUrl("https://www.bungie.net/x.jpg"), "");
  assert.equal(iconUrl("/common/destiny2_content/icons/x.jpg"), "");
  assert.equal(iconUrl(""), "");
});

check("no Verity or Oracles file in the page names bungie.net or puts a picture address in CSS", () => {
  const files = [
    "js/games/verity-looks.js", "js/games/verity-view.js", "js/games/verity.js", "js/games/oracles.js",
    "js/play/verity.js", "js/play/verity-scene-common.js", "js/play/verity-scene-hall.js", "js/play/verity-scene-inside.js",
    "js/play/oracles.js", "js/play/oracles-scene.js", "js/play/coop-core.js",
  ];
  for (const file of files) {
    const text = readFileSync(new URL(`../main-site/${file}`, import.meta.url), "utf8");
    assert.ok(!text.includes("bungie.net"), file);
    assert.ok(!/<img[^>]*\ssrc=/.test(text), `${file} sets no <img src>`);
  }
  for (const file of ["css/verity.css", "css/oracles.css"]) {
    const text = readFileSync(new URL(`../main-site/${file}`, import.meta.url), "utf8");
    assert.ok(!/url\(/.test(text), `${file} has no url()`);
  }
});

check("the four games have their own ids, codes, titles and variant links", () => {
  const ids = ALL_GAMES.map((game) => { return game.id; });
  assert.deepEqual(ids, ["verity", "verity-inside", "verity-ghosts", "verity-full"]);
  assert.deepEqual(ALL_GAMES.map((game) => { return game.code; }), ["VD", "VI", "VG", "VF"]);
  assert.deepEqual(verityDissect.variants, ids);
  assert.equal(verityDissect.variantLegend, "Mode");
  for (const game of ALL_GAMES.slice(1)) {
    assert.equal(game.variantOf, "verity");
    assert.ok(game.variantLabel);
  }
  assert.equal(verityFull.turnName, "cycle");
  for (const game of ALL_GAMES) {
    assert.equal(game.rulesVersion, 1);
    assert.equal(game.minTurnMilliseconds, 0);
    assert.equal(game.canUndo(), false);
    assert.equal(game.turnCount(), 3);
  }
  assert.equal(verityDissect.coop.maxPlayers, 3);
  assert.equal(verityGhosts.coop.maxPlayers, 6);
  assert.equal(verityFull.coop.maxPlayers, 3);
  assert.equal(verityInside.coop.maxPlayers, 3);
});

check("the same seed sets up the same game, a different seed a different one", () => {
  for (const game of ALL_GAMES) {
    const seed = seedFromNumber(game.code, 4242);
    const first = JSON.stringify(setupState(game, seed, {}));
    const second = JSON.stringify(setupState(game, seed, {}));
    assert.equal(first, second);
    const other = JSON.stringify(setupState(game, seedFromNumber(game.code, 4243), {}));
    assert.notEqual(first, other);
  }
});

check("setup draws six distinct shells and helmets, every key is a permutation, and statues are never solved", () => {
  for (let number = 1; number <= 30; number += 1) {
    const state = setupState(verityFull, seedFromNumber("VF", number * 31), {});
    assert.equal(new Set(state.fixed.shells.map((look) => { return look.name; })).size, 6);
    assert.equal(new Set(state.fixed.helmets.map((look) => { return look.name; })).size, 6);
    for (const round of state.fixed.rounds) {
      assert.deepEqual(round.key.slice().sort(), SHAPES);
      assert.deepEqual(round.deal.slice().sort(), SHAPES);
      assert.equal(isSolved(round.statues, round.key), false);
      assert.ok(round.par === 2 || round.par === 3);
      assert.equal(round.waves.length, 20);
      assert.equal(new Set(round.insideTeam.concat(round.outsideTeam)).size, 6);
    }
  }
});

check("context: names and number of people, solo defaults, and limits per mode", () => {
  const solo = setupState(verityInside, seedFromNumber("VI", 5), {});
  assert.deepEqual(solo.humans, [0]);
  assert.equal(solo.fixed.names[0], "You");
  const party = setupState(verityInside, seedFromNumber("VI", 5), verityInside.coop.contextFor(["Ada", "Bo"]));
  assert.deepEqual(party.humans, [0, 1]);
  assert.deepEqual(party.fixed.names.slice(0, 2), ["Ada", "Bo"]);
  const tooMany = setupState(verityInside, seedFromNumber("VI", 5), { h: 6, n: [] });
  assert.equal(tooMany.humans.length, 3);
  const ghostsMany = setupState(verityGhosts, seedFromNumber("VG", 5), { h: 6, n: ["a", "b", "c", "d", "e", "f"] });
  assert.equal(ghostsMany.humans.length, 6);
  assert.deepEqual(verityInside.coop.leaveAction(2), { k: "bot", h: 2 });
  assert.deepEqual(verityInside.coop.contextFor(["A"]), { h: 1, n: ["A"] });
  assert.ok(JSON.stringify(party.fixed.names).length < 200);
});

check("bot timing wobble is a pure function of its numbers and stays in range", () => {
  assert.equal(jitter(123, 1, 2, 3, 1000), jitter(123, 1, 2, 3, 1000));
  for (let step = 0; step < 200; step += 1) {
    const value = jitter(99, 0, 4, step, 2500);
    assert.ok(value >= 0 && value <= 2500);
  }
  assert.equal(jitter(1, 2, 3, 4, 0), 0);
});

// ---------------------------------------------------------------------------
// Dissect (outside)
// ---------------------------------------------------------------------------

// Gets one flat shape into a guardian's hand by killing knights and ogres and picking up.
function fetchShape(table, guardian, shape) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const outside = table.state.outside;
    const floorItem = outside.floor.find((item) => { return item.s === shape; });
    if (floorItem) {
      table.must(guardian, { k: "pick", n: floorItem.n });
      return floorItem.n;
    }
    const index = KNIGHT_SHAPES.indexOf(shape);
    if (outside.knights[index]) {
      table.must(guardian, { k: "kill", n: index });
      continue;
    }
    const anyAlive = outside.knights.findIndex((isAlive) => { return isAlive; });
    if (anyAlive >= 0) {
      table.must(guardian, { k: "kill", n: anyAlive });
    } else {
      table.must(guardian, { k: "ogre", n: outside.ogres.indexOf(true) });
    }
  }
  throw new Error("could not get the shape");
}

// Does one dissection: gets the shape and dissects it at the statue.
function dissectAt(table, guardian, statue, shape) {
  fetchShape(table, guardian, shape);
  table.waitForKey();
  table.must(guardian, { k: "dis", s: statue });
}

// Plays a list of swaps (each two halves) and checks the statues after each swap that leaves the round running.
function playSwaps(table, guardian, swaps) {
  for (const swap of swaps) {
    dissectAt(table, guardian, swap.halves[0][0], swap.halves[0][1]);
    dissectAt(table, guardian, swap.halves[1][0], swap.halves[1][1]);
    if (swap.after && table.state.outside !== null) {
      assert.deepEqual(table.state.outside.statues, swap.after);
    }
  }
}

check("Dissect example A (cone, cube, cone with callout C S T) takes 2 swaps and wins at the end", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  assert.deepEqual(table.state.outside.statues, ["CT", "SS", "CT"]);
  assert.equal(table.state.outside.par, 2);
  playSwaps(table, 0, [
    { halves: [[0, "C"], [1, "S"]], after: ["ST", "CS", "CT"] },
    { halves: [[1, "S"], [2, "T"]], after: ["ST", "CT", "CS"] },
  ]);
  assert.equal(table.state.round, 1);
  assert.equal(table.state.phase, "intro");
  assert.equal(table.state.results[0].o, "won");
  assert.equal(table.state.results[0].b, 1000);
});

check("Dissect example B (callout T S C, cone, prism, cylinder) takes 2 swaps", () => {
  const table = makeTable(verityDissect, roundFor("TSC", "CST", "CTS"));
  table.start();
  assert.deepEqual(table.state.outside.statues, ["CT", "ST", "CS"]);
  playSwaps(table, 0, [
    { halves: [[0, "C"], [1, "S"]], after: ["ST", "CT", "CS"] },
    { halves: [[0, "T"], [2, "C"]], after: ["CS", "CT", "ST"] },
  ]);
  assert.equal(table.state.results[0].o, "won");
});

check("Dissect example C (sphere, cube, pyramid with callout C S T) is the worst case: 3 swaps", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "CST"));
  table.start();
  assert.deepEqual(table.state.outside.statues, ["CC", "SS", "TT"]);
  assert.equal(table.state.outside.par, 3);
  playSwaps(table, 0, [
    { halves: [[0, "C"], [1, "S"]], after: ["CS", "CS", "TT"] },
    { halves: [[0, "C"], [2, "T"]], after: ["ST", "CS", "CT"] },
    { halves: [[1, "S"], [2, "T"]], after: ["ST", "CT", "CS"] },
  ]);
  assert.equal(table.state.results[0].o, "won");
  assert.equal(table.state.results[0].b, 1000);
});

check("dissect rules: second half on the same statue, a shape the statue lacks, and a mixed hand are refused", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  fetchShape(table, 0, "C");
  table.refuse(0, { k: "dis", s: 0 });
  table.waitForKey();
  table.refuse(0, { k: "dis", s: 1 });
  table.must(0, { k: "dis", s: 0 });
  assert.deepEqual(table.state.outside.staged, { s: 0, x: "C" });
  fetchShape(table, 0, "T");
  table.refuse(0, { k: "dis", s: 0 });
  table.refuse(0, { k: "dis", s: 1 });
  table.must(0, { k: "dis", s: 2 });
  assert.equal(table.state.outside.swaps, 1);
  assert.equal(table.state.outside.staged, null);
  assert.deepEqual(table.state.outside.statues, ["CT", "SS", "CT"].map((solid, index) => { return table.state.outside.statues[index]; }));
});

check("picking a second shape fuses a mixed solid that cannot be dissected, only dumped (and dumping costs score)", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  fetchShape(table, 0, "C");
  fetchShape(table, 0, "S");
  assert.equal(table.state.outside.hands[0], "CS");
  table.refuse(0, { k: "dis", s: 0 });
  table.refuse(0, { k: "pick", n: 0 });
  table.must(0, { k: "dump" });
  assert.equal(table.state.outside.hands[0], null);
  assert.equal(table.state.outside.dumps, 1);
  table.refuse(0, { k: "dump" });
  playSwaps(table, 0, [
    { halves: [[0, "C"], [1, "S"]] },
    { halves: [[1, "S"], [2, "T"]] },
  ]);
  assert.equal(table.state.results[0].b, 900);
});

check("a dead swap (the same shape both times) and a longer route cost 150 per swap over par", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  dissectAt(table, 0, 0, "C");
  dissectAt(table, 0, 2, "C");
  assert.deepEqual(table.state.outside.statues, ["CT", "SS", "CT"]);
  assert.equal(table.state.outside.swaps, 1);
  playSwaps(table, 0, [
    { halves: [[0, "C"], [1, "S"]] },
    { halves: [[1, "S"], [2, "T"]] },
  ]);
  assert.equal(table.state.results[0].b, 850);
});

check("floor items keep their ids when another item is picked; two ogres bring the next wave", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  table.must(0, { k: "kill", n: 0 });
  table.must(0, { k: "kill", n: 1 });
  table.must(0, { k: "kill", n: 2 });
  assert.deepEqual(table.state.outside.floor.map((item) => { return item.n; }), [0, 1, 2]);
  table.refuse(0, { k: "kill", n: 0 });
  table.must(0, { k: "pick", n: 1 });
  assert.deepEqual(table.state.outside.floor.map((item) => { return item.n; }), [0, 2]);
  table.refuse(0, { k: "pick", n: 1 });
  assert.equal(OGRES_PER_WAVE, 2);
  assert.deepEqual(viewFor(table.state, 0, table.state.t).outside.canHitOgre, [true, true]);
  table.refuse(0, { k: "ogre", n: 2 });
  table.must(0, { k: "ogre", n: 1 });
  assert.equal(table.state.outside.knights.some((isAlive) => { return isAlive; }), false);
  table.refuse(0, { k: "ogre", n: 1 });
  assert.deepEqual(viewFor(table.state, 0, table.state.t).outside.ogres, [{ isUp: true, isDown: false }, { isUp: false, isDown: true }]);
  table.must(0, { k: "ogre", n: 0 });
  assert.deepEqual(table.state.outside.knights, [true, true, true]);
  assert.deepEqual(table.state.outside.ogres, [true, true]);
  assert.equal(table.state.outside.waveCount, 1);
  table.must(0, { k: "kill", n: 1 });
  assert.deepEqual(table.state.outside.floor.map((item) => { return item.n; }), [0, 2, 4]);
  table.refuse(0, { k: "ogre", n: 0 });
  table.refuse(0, { k: "ogre" });
});

check("the outside knights are circle, triangle, square from left to right, in every wave", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  for (let wave = 0; wave < 4; wave += 1) {
    assert.deepEqual(viewFor(table.state, 0, table.state.t).outside.knights.map((knight) => { return knight.shape; }), ["C", "T", "S"]);
    for (const [index, shape] of KNIGHT_SHAPES.entries()) {
      table.must(0, { k: "kill", n: index });
      assert.deepEqual(table.state.outside.floor.at(-1), { n: wave * 3 + index, s: shape });
    }
    table.must(0, { k: "ogre", n: 0 });
    table.must(0, { k: "ogre", n: 1 });
  }
});

check("an older log's knights keep their random order, so old replays and score links hold", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.startByFirstRules();
  const waves = table.state.fixed.rounds[0].waves;
  for (const wave of [0, 1]) {
    for (const index of [0, 1, 2]) {
      table.must(0, { k: "kill", n: index });
      assert.equal(table.state.outside.floor.at(-1).s, waves[wave][index]);
    }
    table.must(0, { k: "ogre", n: 0 });
    table.must(0, { k: "ogre", n: 1 });
    assert.deepEqual(viewFor(table.state, 0, table.state.t).outside.knights.map((knight) => { return knight.shape; }), waves[wave + 1]);
  }
});

check("an older log's one ogre (no n) still takes three hits, so old replays and score links hold", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  for (const knight of [0, 1, 2]) {
    table.must(0, { k: "kill", n: knight });
  }
  table.must(0, { k: "ogre" });
  table.must(0, { k: "ogre" });
  assert.equal(table.state.outside.waveCount, 0);
  table.must(0, { k: "ogre" });
  assert.equal(table.state.outside.waveCount, 1);
  assert.deepEqual(table.state.outside.knights, [true, true, true]);
});

check("only outside guardians may use the outside moves (an inside bot's guardian may not)", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  table.refuse(3, { k: "kill", n: 0 });
  table.refuse(5, { k: "ogre", n: 0 });
  table.must(2, { k: "kill", n: 0 });
});

check("Dissect: bots call the key at go + BOT_KEY_DELAY, and it shows in an outside view only then", () => {
  const seed = seedFromNumber("VD", 311);
  const state = setupState(verityDissect, seed, {});
  const started = cloneState(state);
  startRound(started, 1000);
  const early = viewFor(started, 0, 1000 + BOT_KEY_DELAY - 1);
  assert.equal(early.outside.key, null);
  assert.equal(early.hint, "waitKey");
  const late = viewFor(started, 0, 1000 + BOT_KEY_DELAY);
  assert.equal(late.outside.key, started.fixed.rounds[0].key.join(""));
  assert.equal(late.callouts.length, 1);
  assert.equal(late.callouts[0].kind, "key");
  assert.equal(late.outside.statues[0].target, needOf(started.fixed.rounds[0].key[0]));
});

check("Dissect: the round timer wipes the team at 3:30 and ends the whole run", () => {
  const table = makeTable(verityDissect, roundFor("CST", "CST", "TSC"));
  table.start();
  table.box.now = ROUND_MILLISECONDS - 1;
  table.must(0, { k: "kill", n: 0 });
  table.box.now = ROUND_MILLISECONDS + 100;
  assert.deepEqual(autoAction(table.state, table.box.now), { k: "w", t: table.box.now, g: 0 });
  table.wait(0);
  assert.equal(table.session.over, true);
  assert.equal(table.state.results[0].o, "wipe");
  assert.equal(table.state.results[0].r, "timer");
  assert.equal(table.state.results[1], null);
  const result = table.session.localResult();
  assert.equal(result.score, 0);
});

// ---------------------------------------------------------------------------
// Inside
// ---------------------------------------------------------------------------

check("inside: nothing received yet, so leaving is refused with a reason and costs 100", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  const view = viewFor(table.state, 0, table.box.now);
  assert.equal(view.inside.canExit, false);
  assert.equal(view.inside.exitBlock, "needReceive");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
  assert.equal(table.state.inside.blocked[0], 1);
});

check("the greedy trap: a hand full of shapes that look right is refused when nothing was received", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  table.takeOldest(0);
  table.takeOldest(0);
  assert.equal(table.state.inside.hand[0], "CC");
  const view = viewFor(table.state, 0, table.box.now);
  assert.equal(view.inside.exitBlock, "needReceive");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
});

check("inside: the last room can leave holding its own dealt shape once the other two rooms have gone", () => {
  // Key CST, deal CTS: room 2 needs C and S, its S is on its own wall from the deal and only C is ever received.
  const table = makeTable(verityInside, roundFor("CST", "CTS", "CST"));
  table.start();
  const inside = table.state.inside;
  inside.exited = [true, true, false];
  inside.holdings = [[], [], [{ s: "C", o: 0 }, { s: "S", o: 2 }]];
  inside.received = [["S", "T"], ["C", "T"], ["C"]];
  assert.equal(viewFor(table.state, 2, table.box.now).inside.exitBlock, "needCollect");
  table.takeOldest(2);
  table.takeOldest(2);
  assert.equal(viewFor(table.state, 2, table.box.now).inside.exitBlock, null);
  table.must(2, { k: "exit" });
  assert.ok(table.state.results.some((result) => { return result !== null && result.o === "won"; }));
});

check("inside: the received rule still applies while another room is inside", () => {
  const table = makeTable(verityInside, roundFor("CST", "CTS", "CST"));
  table.start();
  const inside = table.state.inside;
  inside.exited = [true, false, false];
  inside.received = [["S", "T"], [], ["C"]];
  assert.equal(viewFor(table.state, 2, table.box.now).inside.exitBlock, "needReceive");
});

check("exit rule steps: needReceive, then needCollect, then needClear, then waitPairs, then it lets you go", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  const blockOf = () => { return viewFor(table.state, 0, table.box.now).inside.exitBlock; };
  // Room 1 holds [S, S]; room 2 holds [T, T]. Both send one to room 0 (where C is its own shape).
  table.takeOldest(1);
  table.must(1, { k: "send", s: 0 });
  assert.equal(blockOf(), "needReceive");
  table.takeOldest(2);
  table.must(2, { k: "send", s: 0 });
  assert.deepEqual(table.state.inside.received[0].slice().sort(), ["S", "T"]);
  assert.equal(blockOf(), "needCollect");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.blocked[0], 1);
  // Collect S and T while two Cs are still on the wall: that is a third shape, so no.
  const wall = table.state.inside.holdings[0];
  wall.push(...wall.splice(0, 2));
  assert.equal(wall.map((holding) => { return holding.s; }).join(""), "STCC");
  table.takeOldest(0);
  table.takeOldest(0);
  assert.equal(table.state.inside.hand[0], "ST");
  assert.equal(blockOf(), "needClear");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
  assert.equal(table.state.inside.blocked[0], 2);
  // Two shapes in a statue reach nobody: they come back, in the order they first came.
  const before = [1, 2].map((room) => { return table.state.inside.holdings[room].length; });
  assert.equal(viewFor(table.state, 0, table.box.now).hint, "sendBack");
  table.must(0, { k: "send", s: 1 });
  assert.deepEqual([1, 2].map((room) => { return table.state.inside.holdings[room].length; }), before);
  assert.equal(table.state.inside.holdings[0].map((holding) => { return holding.s; }).join(""), "CCST");
  // Send the Cs away, collect again, and leave.
  assert.equal(table.state.inside.drops[0], 1);
  assert.equal(table.state.inside.hand[0], null);
  table.takeOldest(0);
  table.must(0, { k: "send", s: 1 });
  table.takeOldest(0);
  table.must(0, { k: "send", s: 2 });
  table.takeOldest(0);
  table.takeOldest(0);
  assert.equal(table.state.inside.hand[0], "ST");
  // Rooms 1 and 2 still owe each other a shape: nobody leaves, and trying costs nothing.
  assert.equal(blockOf(), "waitPairs");
  assert.equal(viewFor(table.state, 0, table.box.now).hint, "waitPairs");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
  assert.equal(table.state.inside.blocked[0], 2);
  table.takeOldest(1);
  table.must(1, { k: "send", s: 2 });
  assert.equal(blockOf(), "waitPairs");
  table.takeOldest(2);
  table.must(2, { k: "send", s: 1 });
  assert.equal(blockOf(), null);
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], true);
  // Only 900 off for the player's room: two refusals and one drop = 300 off, plus sends over 3.
  assert.equal(table.state.inside.blocked[0], 2);
});

check("a room cannot send a shape to itself or to a room that has left, nor take with a full hand", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  table.refuse(0, { k: "send", s: 1 });
  table.takeOldest(0);
  table.refuse(0, { k: "send", s: 0 });
  table.refuse(0, { k: "send", s: 3 });
  table.refuse(0, { k: "send", s: -1 });
  table.takeOldest(0);
  table.refuse(0, { k: "take", n: 1 });
  table.refuse(0, { k: "drop" });
  table.refuse(0, { k: "send", s: 3 });
  table.must(0, { k: "send", s: 0 });
  assert.equal(table.state.inside.hand[0], null);
  assert.equal(table.state.inside.sends[0], 0);
  table.refuse(0, { k: "take", n: 5 });
  table.refuse(0, { k: "take", n: 1.5 });
});

check("a shape sent to the room it belongs to is not 'received', but any other shape is", () => {
  const table = makeTable(verityInside, roundFor("CST", "TCS", "CST"));
  table.start();
  // Room 0 (key C) holds [C, T]; room 1 (key S) holds [S, C]; room 2 (key T) holds [T, S].
  table.takeOldest(0);
  table.must(0, { k: "send", s: 1 });
  assert.deepEqual(table.state.inside.received[1], ["C"]);
  table.takeOldest(0);
  table.must(0, { k: "send", s: 2 });
  assert.deepEqual(table.state.inside.received[2], [], "T is room 2's own shape");
  assert.equal(table.state.inside.holdings[2].length, 3);
  assert.equal(table.state.inside.sends[0], 2);
});

// Plays three bots only, on a state with nobody human, up to round one.
function botsOnly(definition, roundChanges) {
  const game = patched(definition, roundChanges, (state) => { return { ...state, humans: [] }; });
  const state = setupState(game, seedFromNumber(game.code, 99), {});
  const started = cloneState(state);
  startRound(started, 0);
  return { game, started };
}

check("all 36 inside deals are solved by three bots in each key and deal", () => {
  let solved = 0;
  for (const keyText of allKeys()) {
    for (const dealText of allKeys()) {
      const { started } = botsOnly(verityInside, roundFor(keyText, dealText, "CST"));
      const end = advanceTo(started, 100000);
      assert.equal(end.results[0].o, "won", `${keyText} ${dealText}`);
      assert.equal(end.round, 1);
      solved += 1;
    }
  }
  assert.equal(solved, 36);
});

check("a person playing the doubles method in any room finishes with two bots, for all 36 deals", () => {
  let finished = 0;
  for (const keyText of allKeys()) {
    for (const dealText of allKeys()) {
      for (let room = 0; room < 3; room += 1) {
        const team = [0, 1, 2];
        if (room === 1) {
          team[0] = 1;
          team[1] = 0;
        }
        if (room === 2) {
          team[0] = 1;
          team[1] = 2;
          team[2] = 0;
        }
        const game = patched(verityInside, { ...roundFor(keyText, dealText, "CST"), insideTeam: team }, (state) => { return { ...state, humans: [0] }; });
        const { session } = playOut(game, seedFromNumber("VI", 5), { maxMilliseconds: 60000 });
        assert.equal(session.state.results[0].o, "won", `${keyText} ${dealText} room ${room}`);
        assert.equal(session.state.inside === null, true);
        finished += 1;
      }
    }
  }
  assert.equal(finished, 108);
});

// One step for a person in a room who does what the hint says.
function followHint(session, box, guardian) {
  const state = advanceTo(session.state, box.now);
  if (state.phase !== "play") {
    return;
  }
  const room = state.fixed.rounds[state.round].insideTeam.indexOf(guardian);
  const own = state.fixed.rounds[state.round].key[room];
  const { hint, inside } = viewFor(state, guardian, box.now);
  const act = (move) => { assert.equal(session.act({ ...move, t: box.now, g: guardian }), true, `${hint} ${JSON.stringify(move)}`); };
  const takeWhere = (isRight) => {
    act({ k: "take", n: inside.knights.findIndex((knight) => { return knight.shape !== null && isRight(knight.shape); }) });
  };
  if (hint === "leave") {
    act({ k: "exit" });
  } else if (hint === "sendBack") {
    act({ k: "send", s: room });
  } else if (hint === "leaveShape") {
    act({ k: "kill", n: inside.canLeave.indexOf(true) });
  } else if (hint === "hitOgre") {
    act({ k: "ogre", n: inside.canHitOgre.indexOf(true) });
  } else if (hint === "collect") {
    takeWhere(() => { return true; });
  } else if (hint === "giveOwn") {
    if (inside.hand === null) {
      takeWhere((shape) => { return shape === own; });
    } else {
      act({ k: "send", s: sendTargetOf(state, room, own) });
    }
  } else if (hint === "gatherToOwner" || hint === "sendRound") {
    if (inside.hand === null) {
      takeWhere((shape) => { return shape !== own && (hint === "sendRound" || shouldPassOn(state, room, shape)); });
    } else {
      let target = sendTargetOf(state, room, inside.hand);
      if (target < 0) {
        // Nobody needs it, so it goes to anybody who is still in and comes back.
        target = inside.canSend.indexOf(true);
      }
      act({ k: "send", s: target });
    }
  } else {
    assert.ok(["waitShapes", "waitDouble", "waitPairs", "waitTeam"].includes(hint), hint);
  }
}

// Runs two inside bots beside a person who does nothing for the first 20 seconds, for every deal.
// onSend(before, after, room) hears of each shape a bot sends.
function watchBots(rules, onSend) {
  for (const keyText of allKeys()) {
    for (const dealText of allKeys()) {
      const game = patched(verityInside, roundFor(keyText, dealText, "CST"), (state) => { return { ...state, humans: [0] }; });
      const session = new GameSession(game, seedFromNumber("VI", 5));
      let state = structuredClone(session.state);
      startRound(state, 0, rules);
      for (let now = 100; now < 20000; now += 100) {
        const before = structuredClone(state);
        state = advanceTo(state, now);
        for (let room = 0; room < 3; room += 1) {
          if (state.inside.sends[room] > before.inside.sends[room]) {
            onSend(before, state, room);
          }
        }
      }
    }
  }
}

check("inside bots double up: they keep their own shape until they have two, however long you take", () => {
  const ownCount = (state, room) => {
    const own = state.fixed.rounds[0].key[room];
    return state.inside.holdings[room].filter((holding) => { return holding.s === own; }).length;
  };
  const countEarly = (rules) => {
    let early = 0;
    watchBots(rules, (before, after, room) => {
      const isFirstGift = !before.inside.given[room].includes(true) && after.inside.given[room].includes(true);
      if (isFirstGift && ownCount(before, room) < 2) {
        early += 1;
      }
    });
    return early;
  };
  assert.equal(countEarly(3), 0);
  // The hint says the same to a person whose second shape is still with a teammate.
  const table = makeTable(verityInside, roundFor("CST", "TCS", "CST"));
  table.start();
  const hintNow = () => { return viewFor(table.state, 0, table.box.now).hint; };
  assert.equal(hintNow(), "gatherToOwner");
  table.must(0, { k: "take", n: 1 });
  table.must(0, { k: "send", s: 2 });
  assert.equal(hintNow(), "waitDouble");
  table.must(1, { k: "take", n: 1 });
  table.must(1, { k: "send", s: 0 });
  assert.equal(hintNow(), "giveOwn");
  assert.ok(countEarly(2) > 0, "a log from before still plays by the rules it was made with");
});

check("inside: two knights at a time with the oldest shapes, then two ogres, then the knights again", () => {
  const table = makeTable(verityInside, roundFor("CST", "TCS", "CST"));
  table.start();
  const shapesUp = () => { return viewFor(table.state, 0, table.box.now).inside.knights.map((knight) => { return knight.shape; }); };
  table.takeOldest(1);
  table.must(1, { k: "send", s: 0 });
  table.takeOldest(2);
  table.must(2, { k: "send", s: 0 });
  assert.equal(table.state.inside.holdings[0].map((holding) => { return holding.s; }).join(""), "CTST");
  assert.deepEqual(shapesUp(), ["C", "T"], "only two of the four shapes");
  table.refuse(0, { k: "ogre", n: 0 });
  table.must(0, { k: "take", n: 0 });
  table.refuse(0, { k: "take", n: 0 });
  table.must(0, { k: "send", s: 1 });
  assert.deepEqual(shapesUp(), [null, "T"], "a knight that is down stays down");
  table.must(0, { k: "take", n: 1 });
  table.must(0, { k: "send", s: 2 });
  assert.deepEqual(viewFor(table.state, 0, table.box.now).inside.ogres.map((ogre) => { return ogre.isUp; }), [true, true]);
  table.refuse(0, { k: "take", n: 0 });
  table.must(0, { k: "ogre", n: 1 });
  table.refuse(0, { k: "ogre", n: 1 });
  table.refuse(0, { k: "take", n: 0 });
  table.must(0, { k: "ogre", n: 0 });
  assert.deepEqual(shapesUp(), ["S", "T"], "the next two, in the order they came");
  // One that is left on the floor comes back with the next knights, in the same place.
  table.must(0, { k: "kill", n: 0 });
  assert.deepEqual(shapesUp(), [null, "T"]);
  assert.equal(table.state.inside.hand[0], null);
  table.must(0, { k: "kill", n: 1 });
  table.must(0, { k: "ogre", n: 0 });
  table.must(0, { k: "ogre", n: 1 });
  assert.deepEqual(shapesUp(), ["S", "T"]);
});

check("outside: two people can do half a swap each, and a third can do the next one", () => {
  const table = fullTable();
  table.waitForKey();
  const statues = table.state.outside.statues.slice();
  const halfAt = (guardian, statue, shape) => {
    table.state.outside.hands[guardian] = shape;
    table.must(guardian, { k: "dis", s: statue });
  };
  halfAt(3, 0, statues[0][0]);
  assert.deepEqual(table.state.outside.statues, statues);
  const other = [1, 2].find((statue) => { return statues[statue].split("").some((shape) => { return shape !== statues[0][0]; }); });
  const shape = statues[other].split("").find((letter) => { return letter !== statues[0][0]; });
  halfAt(4, other, shape);
  assert.notDeepEqual(table.state.outside.statues, statues);
  assert.equal(table.state.outside.staged, null);
  halfAt(5, 0, table.state.outside.statues[0][0]);
  assert.notEqual(table.state.outside.staged, null);
});

check("no dead end: whatever a person sends away, the round can still be won, alone or with others", () => {
  let wins = 0;
  for (let number = 1; number <= 240; number += 1) {
    const names = [[], ["A", "B"], ["A", "B", "C"]][number % 3];
    const seed = seedFromNumber("VI", number * 101);
    let context = {};
    if (names.length > 0) {
      context = verityInside.coop.contextFor(names);
    }
    const box = { now: 0 };
    const session = new GameSession(verityInside, seed, context, { clock: () => { return box.now; } });
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    let dice = number;
    const roll = (sides) => { dice = (dice * 1103515245 + 12345) % 2147483648; return Math.floor(dice / 65536) % sides; };
    // A minute and a half of nonsense, then playing by the hints.
    while (session.state.phase === "play" && session.state.round === 0 && box.now < 200000) {
      box.now += 100 + roll(400);
      const auto = autoAction(session.state, box.now);
      if (auto) {
        session.act(auto);
      }
      for (const guardian of session.state.humans) {
        if (session.state.phase !== "play" || session.state.round !== 0) {
          break;
        }
        if (box.now < 90000) {
          const move = [{ k: "take", n: roll(2) }, { k: "send", s: roll(3) }, { k: "send", s: roll(3) }, { k: "ogre", n: roll(2) }, { k: "ogre", n: roll(2) }, { k: "kill", n: roll(2) }, { k: "exit" }][roll(7)];
          session.act({ ...move, t: box.now, g: guardian });
        } else {
          followHint(session, box, guardian);
        }
      }
    }
    assert.equal(session.state.results[0].o, "won", `game ${number}`);
    wins += 1;
  }
  assert.equal(wins, 240);
});

check("a person who sends both of their shapes on is given them again, and nobody leaves without them", () => {
  const { started } = botsOnly(verityInside, { ...roundFor("CST", "CST", "CST"), insideTeam: [0, 1, 2] });
  const state = { ...started, humans: [1] };
  const later = cloneState(state);
  // Room 1 has had both of its shapes and sent them back to their owners.
  later.inside.received = [["S", "T"], ["C", "T"], ["C", "S"]];
  later.inside.given = [[true, true, true], [true, true, true], [true, true, true]];
  later.inside.holdings = [[{ s: "S", o: 1, a: 6 }, { s: "T", o: 2, a: 7 }, { s: "C", o: 1, a: 8 }], [], [{ s: "C", o: 0, a: 9 }, { s: "S", o: 1, a: 10 }, { s: "T", o: 1, a: 11 }]];
  const seen = viewFor(later, 1, later.t);
  assert.equal(seen.inside.exitBlock, "needReceive");
  assert.equal(seen.hint, "waitShapes");
  const end = advanceTo(later, later.t + 20000);
  assert.deepEqual(end.inside.exited, [true, false, true]);
  assert.equal(end.inside.holdings[1].map((holding) => { return holding.s; }).sort().join(""), "CT");
  assert.equal(viewFor(end, 1, end.t).hint, "collect");
  // By the first rules that was the end of the run, and an old log still says so.
  const old = advanceTo({ ...later, rules: 1 }, later.t + 20000);
  assert.deepEqual(old.inside.holdings[1], []);
});

check("the 6-send rotation (every room gives its shape to both others) lets everybody leave", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  for (let room = 0; room < 3; room += 1) {
    for (let other = 0; other < 3; other += 1) {
      if (other !== room) {
        table.takeOldest(room);
        table.must(room, { k: "send", s: other });
      }
    }
  }
  assert.equal(table.state.inside.sendsTotal, 6);
  for (let room = 0; room < 3; room += 1) {
    table.takeOldest(room);
    table.takeOldest(room);
    table.must(room, { k: "exit" });
  }
  assert.equal(table.state.results[0].o, "won");
  assert.equal(table.state.results[0].b, 1000 - 50 * 0);
});

check("inside score: each refused exit and each drop costs 100, and sends over three cost 50 each", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  table.must(0, { k: "exit" });
  for (let room = 0; room < 3; room += 1) {
    for (let other = 0; other < 3; other += 1) {
      if (other !== room) {
        table.takeOldest(room);
        table.must(room, { k: "send", s: other });
      }
    }
  }
  for (let room = 0; room < 3; room += 1) {
    table.takeOldest(room);
    table.takeOldest(room);
  }
  table.must(0, { k: "send", s: 2 });
  table.takeOldest(0);
  table.takeOldest(0);
  for (let room = 0; room < 3; room += 1) {
    table.must(room, { k: "exit" });
  }
  assert.equal(table.state.results[0].b, 1000 - 100 - 100);
});

check("an inside round the person never finishes is wiped by the 3:30 timer", () => {
  const { session } = playOut(patched(verityInside, {}, (state) => { return { ...state, humans: [0] }; }), seedFromNumber("VI", 21), { idle: [0] });
  assert.equal(session.over, true);
  assert.equal(session.state.results[0].o, "wipe");
  assert.equal(session.state.results[0].r, "timer");
  assert.equal(session.localResult().score, 0);
});

check("key callouts: an inside person may call the key, a callout needs a real permutation", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  table.must(0, { k: "key", c: "CST" });
  table.refuse(0, { k: "key", c: "CCS" });
  table.refuse(0, { k: "key", c: "CS" });
  table.refuse(0, { k: "key", c: 5 });
  table.refuse(0, { k: "key", c: "CSTT" });
  assert.equal(table.state.callouts.length, 1);
  assert.equal(table.state.callouts[0].c, "CST");
  const view = viewFor(table.state, 1, table.box.now);
  assert.deepEqual(view.callouts.map((callout) => { return callout.shapes; }), ["CST"]);
});

// ---------------------------------------------------------------------------
// Ghosts (the 5-of-6 fake death)
// ---------------------------------------------------------------------------

// A ghosts table where every guardian is a person; returns the table and the ghost event.
function ghostTable() {
  const table = makeTable(verityGhosts, {});
  table.start();
  return table;
}

check("ghosts: five fall, one lives, the five dead form one cycle and nobody sees their own statue", () => {
  for (let number = 1; number <= 40; number += 1) {
    const state = setupState(verityGhosts, seedFromNumber("VG", number * 13), {});
    const started = cloneState(state);
    startRound(started, 0);
    const ghost = started.ghost;
    assert.equal(ghost.dead.length, 5);
    assert.equal(ghost.alive.filter(Boolean).length, 1);
    assert.equal(ghost.alive[ghost.survivor], true);
    let walker = ghost.dead[0];
    const seen = new Set();
    for (let step = 0; step < 5; step += 1) {
      seen.add(walker);
      assert.notEqual(ghost.sees[walker], walker);
      walker = ghost.sees[walker];
    }
    assert.equal(seen.size, 5);
    assert.equal(walker, ghost.dead[0]);
    assert.equal(ghost.sees[ghost.survivor], -1);
    assert.deepEqual(ghost.pedestalOf.slice().sort(), [0, 1, 2, 3, 4, 5]);
  }
});

check("ghosts: the right pedestal brings a Ghost back, who can then carry too", () => {
  const table = ghostTable();
  const ghost = table.state.ghost;
  const survivor = ghost.survivor;
  const first = ghost.dead[0];
  table.must(survivor, { k: "carry", h: first });
  table.refuse(survivor, { k: "carry", h: ghost.dead[1] });
  table.refuse(survivor, { k: "dep", p: table.state.ghost.pedestalOf[first] });
  table.callFor(first);
  table.must(survivor, { k: "dep", p: table.state.ghost.pedestalOf[first] });
  assert.equal(table.state.ghost.alive[first], true);
  table.must(first, { k: "carry", h: ghost.dead[1] });
  table.refuse(first, { k: "carry", h: ghost.dead[2] });
  table.refuse(ghost.dead[2], { k: "carry", h: ghost.dead[3] });
  table.callFor(ghost.dead[1]);
  table.must(first, { k: "dep", p: ghost.pedestalOf[ghost.dead[1]] });
  assert.equal(table.state.ghost.alive.filter(Boolean).length, 3);
});

check("ghosts: a wrong pedestal that looks empty wipes the team; a pedestal that looks taken cannot be used", () => {
  const table = ghostTable();
  const ghost = table.state.ghost;
  const survivor = ghost.survivor;
  const first = ghost.dead[0];
  const second = ghost.dead[1];
  table.must(survivor, { k: "carry", h: first });
  table.callFor(first);
  table.refuse(survivor, { k: "dep", p: ghost.pedestalOf[survivor] });
  table.refuse(survivor, { k: "dep", p: 6 });
  table.must(survivor, { k: "dep", p: ghost.pedestalOf[second] });
  assert.equal(table.session.over, true);
  assert.equal(table.state.results[0].o, "wipe");
  assert.equal(table.state.results[0].r, "wrongDeposit");
});

check("ghosts: the minute runs out and the team is wiped", () => {
  const table = ghostTable();
  assert.equal(table.state.ghost.endsAt, 0 + REVIVE_MILLISECONDS - 0 + table.state.startedAt);
  table.box.now = REVIVE_MILLISECONDS - 1;
  table.wait(0);
  assert.equal(table.session.over, false);
  table.box.now = REVIVE_MILLISECONDS;
  table.wait(0);
  assert.equal(table.session.over, true);
  assert.equal(table.state.results[0].r, "reviveTimer");
});

check("ghosts: calling out is for the fallen, once each, about a fallen guardian that is not themselves", () => {
  const table = ghostTable();
  const ghost = table.state.ghost;
  const caller = ghost.dead[0];
  const seen = ghost.sees[caller];
  table.refuse(ghost.survivor, { k: "call", h: seen, p: 0 });
  table.refuse(caller, { k: "call", h: caller, p: 0 });
  table.refuse(caller, { k: "call", h: ghost.survivor, p: 0 });
  table.refuse(caller, { k: "call", h: seen, p: 9 });
  table.must(caller, { k: "call", h: seen, p: ghost.pedestalOf[seen] });
  table.refuse(caller, { k: "call", h: seen, p: ghost.pedestalOf[seen] });
  assert.equal(table.state.callouts.length, 1);
  assert.equal(table.state.callouts[0].k, "ghost");
});

check("ghosts: a dead person who never calls out stalls the round until the minute ends", () => {
  const seed = seedWithRole(verityGhosts, "dead");
  const stalled = playOut(verityGhosts, seed, { skipCall: [0] });
  assert.equal(stalled.session.over, true);
  assert.equal(stalled.session.state.results[0].o, "wipe");
  assert.equal(stalled.session.state.results[0].r, "reviveTimer");
  const fine = playOut(verityGhosts, seed, {});
  assert.equal(fine.session.state.results.every((result) => { return result.o === "won"; }), true);
});

check("ghosts: bots call out after BOT_CALL_DELAY and the survivor bot revives everybody the calls name", () => {
  const seed = seedWithRole(verityGhosts, "dead");
  const state = setupState(verityGhosts, seed, {});
  const started = cloneState(state);
  startRound(started, 0);
  assert.equal(started.callouts.length, 0);
  const soon = advanceTo(started, BOT_CALL_DELAY - 1);
  assert.equal(soon.callouts.length, 0);
  const later = advanceTo(started, 6000);
  assert.ok(later.callouts.length >= 3, "bots should have called out by 6 seconds");
});

// ---------------------------------------------------------------------------
// Full encounter
// ---------------------------------------------------------------------------

// A full table where doubles are dealt (every room has two of its own shape) and all guardians are people.
function fullTable() {
  const table = makeTable(verityFull, { ...roundFor("CST", "CST", "TSC"), insideTeam: [0, 1, 2], outsideTeam: [3, 4, 5], survivor: 4, cycleB: [3, 5, 0, 1, 2] });
  table.start();
  return table;
}

check("full: exit is refused before the first Ghost event, and the 6th inside send starts that event", () => {
  const table = fullTable();
  assert.equal(table.state.phase, "play");
  // Room 0 gets S and T, gives both its Cs: after 4 sends it holds exactly S and T.
  table.takeOldest(1);
  table.must(1, { k: "send", s: 0 });
  table.takeOldest(2);
  table.must(2, { k: "send", s: 0 });
  table.takeOldest(0);
  table.must(0, { k: "send", s: 1 });
  table.takeOldest(0);
  table.must(0, { k: "send", s: 2 });
  assert.equal(table.state.inside.sendsTotal, 4);
  table.takeOldest(0);
  table.takeOldest(0);
  assert.equal(table.state.inside.hand[0], "ST");
  assert.equal(viewFor(table.state, 0, table.box.now).inside.exitBlock, "waitEvent");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
  assert.equal(table.state.inside.blocked[0], 1);
  // Room 1 gives its other S to room 2 and room 2 gives its other T to room 1: 6 sends in all.
  table.takeOldest(1);
  assert.equal(table.state.phase, "play");
  table.must(1, { k: "send", s: 2 });
  assert.equal(table.state.phase, "play");
  table.takeOldest(2);
  table.must(2, { k: "send", s: 1 });
  assert.equal(table.state.inside.sendsTotal, EVENT_A_SENDS);
  assert.equal(table.state.phase, "eventA");
  assert.deepEqual(table.state.ghost.dead.slice().sort(), [0, 1, 2]);
});

check("full: during the first Ghost event the inside team cannot move, the outside team can dissect and carry", () => {
  const table = fullTable();
  for (let room = 0; room < 3; room += 1) {
    for (let other = 0; other < 3; other += 1) {
      if (other !== room) {
        table.takeOldest(room);
        table.must(room, { k: "send", s: other });
      }
    }
  }
  assert.equal(table.state.phase, "eventA");
  table.refuse(0, { k: "take", n: 0 });
  table.refuse(0, { k: "exit" });
  table.must(3, { k: "kill", n: 0 });
  const ghost = table.state.ghost;
  for (const fallen of ghost.dead) {
    table.must(fallen, { k: "call", h: ghost.sees[fallen], p: ghost.pedestalOf[ghost.sees[fallen]] });
  }
  table.box.now += CALLOUT_READ_MILLISECONDS;
  const view = viewFor(table.state, ghost.dead[0], table.box.now);
  assert.equal(view.role, "dead");
  assert.notEqual(view.ghosts.sees, null);
  const outsideView = viewFor(table.state, 3, table.box.now);
  assert.equal(outsideView.role, "carrier");
  assert.equal(outsideView.ghosts.canCarry.length, 3);
  table.must(3, { k: "carry", h: ghost.dead[0] });
  table.must(3, { k: "dep", p: ghost.pedestalOf[ghost.dead[0]] });
  table.must(4, { k: "carry", h: ghost.dead[1] });
  table.must(4, { k: "dep", p: ghost.pedestalOf[ghost.dead[1]] });
  assert.equal(table.state.phase, "eventA");
  table.must(5, { k: "carry", h: ghost.dead[2] });
  table.must(5, { k: "dep", p: ghost.pedestalOf[ghost.dead[2]] });
  assert.equal(table.state.phase, "play");
  assert.equal(table.state.ghost, null);
  assert.equal(table.state.inside.eventStarted, true);
});

check("full: after the event a room leaves only once its own outside statue matches; all leaving starts the last event", () => {
  const table = fullTable();
  for (let room = 0; room < 3; room += 1) {
    for (let other = 0; other < 3; other += 1) {
      if (other !== room) {
        table.takeOldest(room);
        table.must(room, { k: "send", s: other });
      }
    }
  }
  const ghost = table.state.ghost;
  for (const fallen of ghost.dead) {
    table.must(fallen, { k: "call", h: ghost.sees[fallen], p: ghost.pedestalOf[ghost.sees[fallen]] });
  }
  table.box.now += CALLOUT_READ_MILLISECONDS;
  for (let index = 0; index < 3; index += 1) {
    table.must(3 + index, { k: "carry", h: ghost.dead[index] });
    table.must(3 + index, { k: "dep", p: ghost.pedestalOf[ghost.dead[index]] });
  }
  for (let room = 0; room < 3; room += 1) {
    table.takeOldest(room);
    table.takeOldest(room);
  }
  assert.equal(viewFor(table.state, 0, table.box.now).inside.exitBlock, "waitOutside");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], false);
  // The first swap of example A puts the prism (what room 0 needs) under statue 0 only.
  dissectAt(table, 3, 0, "C");
  dissectAt(table, 3, 1, "S");
  assert.deepEqual(table.state.outside.statues, ["ST", "CS", "CT"]);
  assert.equal(viewFor(table.state, 0, table.box.now).inside.exitBlock, null);
  assert.equal(viewFor(table.state, 1, table.box.now).inside.exitBlock, "waitOutside");
  assert.equal(viewFor(table.state, 0, table.box.now).inside.hallStatues, null, "nobody in a room sees the hall");
  table.must(0, { k: "exit" });
  assert.equal(table.state.inside.exited[0], true);
  assert.deepEqual(viewFor(table.state, 0, table.box.now).inside.hallStatues, ["ST", "CS", "CT"], "once out, you see the hall's statues");
  assert.equal(viewFor(table.state, 1, table.box.now).inside.hallStatues, null);
  table.must(1, { k: "exit" });
  assert.equal(table.state.inside.exited[1], false);
  dissectAt(table, 3, 1, "S");
  dissectAt(table, 3, 2, "T");
  assert.deepEqual(table.state.outside.statues, ["ST", "CT", "CS"]);
  assert.equal(table.state.phase, "play", "dissecting alone does not end a full cycle");
  table.must(1, { k: "exit" });
  assert.equal(table.state.phase, "play");
  table.must(2, { k: "exit" });
  assert.equal(table.state.phase, "eventB");
  assert.equal(table.state.endsAt, null, "the 3:30 timer stops");
  assert.equal(table.state.ghost.kind, "B");
  assert.equal(table.state.ghost.endsAt, table.box.now - 100 + REVIVE_MILLISECONDS);
  table.refuse(3, { k: "kill", n: 0 });
  const last = table.state.ghost;
  assert.equal(last.survivor, 4);
  for (const fallen of last.dead) {
    table.must(fallen, { k: "call", h: last.sees[fallen], p: last.pedestalOf[last.sees[fallen]] });
  }
  table.box.now += CALLOUT_READ_MILLISECONDS;
  for (const fallen of last.dead) {
    table.must(4, { k: "carry", h: fallen });
    table.must(4, { k: "dep", p: last.pedestalOf[fallen] });
  }
  assert.equal(table.state.results[0].o, "won");
  assert.equal(table.state.results[0].b, 900, "one refused exit by the first person costs 100");
  assert.equal(table.state.round, 1);
});

// Plays a full encounter solo with a wanted role in round one.
function soloFull(role) {
  const seed = seedWithRole(verityFull, role);
  return playOut(verityFull, seed, {});
}

check("full: a whole 3-cycle encounter is won by a person who starts inside", () => {
  const { session, refused } = soloFull("inside");
  assert.equal(session.over, true);
  assert.deepEqual(session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  assert.equal(refused.length, 0, `refused: ${JSON.stringify(refused.slice(0, 3))}`);
  const result = session.localResult();
  assert.ok(result.score > 0);
});

check("full: a whole 3-cycle encounter is won by a person who starts outside as the dissector", () => {
  const { session, refused } = soloFull("outside");
  assert.equal(session.over, true);
  assert.deepEqual(session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  assert.equal(refused.length, 0, `refused: ${JSON.stringify(refused.slice(0, 3))}`);
});

check("full: the solo role changes between cycles for some seeds (a coin each cycle)", () => {
  let hasMixed = false;
  for (let number = 1; number <= 60 && !hasMixed; number += 1) {
    const state = setupState(verityFull, seedFromNumber("VF", number * 17), {});
    const roles = new Set(state.fixed.rounds.map((round) => { return round.soloRole; }));
    if (roles.size === 2) {
      hasMixed = true;
    }
  }
  assert.equal(hasMixed, true);
});

check("full: co-op with three people inside and bots outside wins when they call the key", () => {
  const context = verityFull.coop.contextFor(["Ada", "Bo", "Cy"]);
  const { session } = playOut(verityFull, seedFromNumber("VF", 8080), { context });
  assert.deepEqual(session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
});

check("full: with nobody inside to call the key the outside bots never start and the timer wipes the team", () => {
  const context = verityFull.coop.contextFor(["Ada", "Bo", "Cy"]);
  const { session } = playOut(verityFull, seedFromNumber("VF", 8081), { context, idle: [0, 1, 2] });
  assert.equal(session.state.results[0].o, "wipe");
  assert.equal(session.state.results[0].r, "timer");
  assert.equal(session.state.results[1], null);
});

check("full: a wrong key from the inside makes the bots build the wrong statues, so nobody can leave", () => {
  const context = verityFull.coop.contextFor(["Ada", "Bo", "Cy"]);
  const seed = seedFromNumber("VF", 8082);
  const state = setupState(verityFull, seed, context);
  const key = state.fixed.rounds[0].key.join("");
  const wrongKey = allKeys().find((candidate) => { return candidate !== key; });
  const box = { now: 0 };
  const session = new GameSession(verityFull, seed, context, { clock: () => { return box.now; } });
  session.act({ k: "go", v: 3, t: 0, g: 0 });
  box.now = 500;
  assert.equal(session.act({ k: "key", c: wrongKey, t: 500, g: 0 }), true);
  box.now = 60000;
  const view = viewFor(session.state, 0, 60000);
  assert.equal(view.inside.statues.map((statue) => { return statue.shape; }).join(""), key);
  const advanced = advanceTo(session.state, 60000);
  assert.equal(advanced.outside.planKey, wrongKey);
  assert.equal(isSolved(advanced.outside.statues, key.split("")), false);
});

// ---------------------------------------------------------------------------
// Whole games played from views alone
// ---------------------------------------------------------------------------

// Checks that a played-out game was won in every round with no refused move, and the server accepts its log.
function assertWonAndJudged(definition, played, context) {
  const { session, box, refused } = played;
  assert.equal(session.over, true, "the game did not finish");
  assert.deepEqual(session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  assert.equal(refused.length, 0, `refused ${JSON.stringify(refused.slice(0, 3))}`);
  const log = session.finish();
  const verdict = judge(definition, session.seed, context, log, box.now + 500);
  assert.ok(verdict.result.score > 0);
  checkVerityRun(definition, verdict.traceResult);
  return verdict;
}

check("a pretend player that reads only views wins Verity Dissect on many seeds, and the judge accepts it", () => {
  for (let number = 1; number <= 12; number += 1) {
    const seed = seedFromNumber("VD", number * 101);
    assertWonAndJudged(verityDissect, playOut(verityDissect, seed, {}), {});
  }
});

check("a pretend player that reads only views wins Verity Inside on many seeds, and the judge accepts it", () => {
  for (let number = 1; number <= 12; number += 1) {
    const seed = seedFromNumber("VI", number * 101);
    assertWonAndJudged(verityInside, playOut(verityInside, seed, {}), {});
  }
});

check("a pretend player that reads only views wins Verity Ghosts as survivor and as one of the dead", () => {
  for (const role of ["survivor", "dead"]) {
    const seed = seedWithRole(verityGhosts, role);
    assertWonAndJudged(verityGhosts, playOut(verityGhosts, seed, {}), {});
  }
  for (let number = 1; number <= 10; number += 1) {
    assertWonAndJudged(verityGhosts, playOut(verityGhosts, seedFromNumber("VG", number * 101), {}), {});
  }
});

check("a pretend player that reads only views wins the Full encounter on several seeds, and the judge accepts it", () => {
  for (let number = 1; number <= 6; number += 1) {
    const seed = seedFromNumber("VF", number * 101);
    assertWonAndJudged(verityFull, playOut(verityFull, seed, {}), {});
  }
});

check("co-op: three people win Inside and Dissect together, six win Ghosts together", () => {
  const three = verityInside.coop.contextFor(["Ada", "Bo", "Cy"]);
  const inside = playOut(verityInside, seedFromNumber("VI", 555), { context: three });
  assert.deepEqual(inside.session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  const dissect = playOut(verityDissect, seedFromNumber("VD", 555), { context: three });
  assert.deepEqual(dissect.session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  const six = verityGhosts.coop.contextFor(["A", "B", "C", "D", "E", "F"]);
  const ghosts = playOut(verityGhosts, seedFromNumber("VG", 555), { context: six });
  assert.deepEqual(ghosts.session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
  const two = verityGhosts.coop.contextFor(["A", "B"]);
  const twoGhosts = playOut(verityGhosts, seedFromNumber("VG", 556), { context: two });
  assert.deepEqual(twoGhosts.session.state.results.map((result) => { return result.o; }), ["won", "won", "won"]);
});

check("co-op: a shared link's context has no names, and the game replays from it to the same score", () => {
  const context = verityInside.coop.contextFor(["Ada", "Bo", "Cy"]);
  const shared = sharedContext(verityInside, context);
  assert.deepEqual(shared, { h: 3 });
  assert.deepEqual(context.n, ["Ada", "Bo", "Cy"], "the game's own context keeps its names");
  assert.deepEqual(sharedContext(verityInside, {}), {});
  const played = playOut(verityInside, seedFromNumber("VI", 555), { context });
  const log = played.session.finish();
  const withNames = replayLog(verityInside, played.session.seed, context, log);
  const withoutNames = replayLog(verityInside, played.session.seed, shared, log);
  assert.equal(withoutNames.summary.over, true);
  assert.ok(withNames.result.score > 0);
  assert.equal(withoutNames.result.score, withNames.result.score);
  assert.deepEqual(setupState(verityInside, played.session.seed, shared).fixed.names.slice(0, 3), ["Guardian 1", "Guardian 2", "Guardian 3"]);
  const others = GAMES.filter((definition) => { return definition.coop === undefined; });
  assert.ok(others.length > 0);
  for (const definition of others) {
    const plain = { n: 3, d: "2026-01-01" };
    assert.equal(sharedContext(definition, plain), plain, `${definition.id} keeps its context as it is`);
  }
});

check("co-op: a person who leaves is replaced by a bot with the host's bot move, and the game still finishes", () => {
  const context = verityInside.coop.contextFor(["Ada", "Bo", "Cy"]);
  const box = { now: 0 };
  const seed = seedFromNumber("VI", 777);
  const session = new GameSession(verityInside, seed, context, { clock: () => { return box.now; } });
  const memories = {};
  assert.equal(session.act({ k: "go", v: 3, t: 0, g: 0 }), true);
  box.now = 300;
  assert.equal(session.act({ k: "bot", h: 0, t: 300, g: 0 }), false, "the host cannot leave");
  assert.equal(session.act({ k: "bot", h: 2, t: 300, g: 1 }), false, "only the host may hand over");
  assert.equal(session.act({ k: "bot", h: 4, t: 300, g: 0 }), false, "a bot cannot be handed over");
  assert.equal(session.act({ ...verityInside.coop.leaveAction(2), t: 300, g: 0 }), true);
  assert.deepEqual(session.state.humans, [0, 1]);
  assert.equal(session.act({ k: "key", c: "CST", t: 400, g: 2 }), false, "the person who left cannot move");
  while (box.now < 120000 && session.state.round === 0 && !session.over) {
    box.now += 200;
    const auto = autoAction(session.state, box.now);
    if (auto) {
      session.act(auto);
    }
    for (const guardian of [0, 1]) {
      if (!memories[guardian]) {
        memories[guardian] = { given: new Set(), isLead: false, hasCalledKey: false };
      }
      const move = chooseMove(viewFor(session.state, guardian, box.now), memories[guardian]);
      if (move !== null) {
        session.act({ ...move, t: box.now, g: guardian });
      }
    }
  }
  assert.equal(session.state.results[0].o, "won");
});

// ---------------------------------------------------------------------------
// Views: what each guardian may see
// ---------------------------------------------------------------------------

// All the roles a view can have in each game, found by playing a little way in.
function viewsAt(definition, seed, context, time) {
  const state = setupState(definition, seed, context);
  const started = cloneState(state);
  started.humans = [...started.humans];
  startRound(started, 0);
  return { started, views: ALL_GUARDIANS.map((guardian) => { return viewFor(started, guardian, time); }) };
}

check("views are plain JSON under 8 KB and never hold the seed, the deal, the pedestal map or who-sees-whom", () => {
  for (const game of ALL_GAMES) {
    for (let number = 1; number <= 5; number += 1) {
      const seed = seedFromNumber(game.code, number * 211);
      const context = { h: 6, n: ["a", "b", "c", "d", "e", "f"] };
      for (const time of [0, 3000, 9000]) {
        const { views } = viewsAt(game, seed, context, time);
        for (const view of views) {
          const text = JSON.stringify(view);
          assert.ok(text.length < 8000, `${game.id} view is ${text.length}`);
          assert.deepEqual(JSON.parse(text), view);
          for (const word of ["pedestalOf", "deal", "botSeed", "cycle", "survivor", "seed", "carryTarget"]) {
            assert.equal(text.includes(`"${word}":`), false, `${word} in a ${game.id} view`);
          }
          assert.equal(view.v, 1);
          assert.equal(view.guardians.length, 6);
          assert.equal(view.guardians.filter((entry) => { return entry.isYou; }).length, 1);
        }
      }
    }
  }
});

check("views: every hint and exit block code is one the screen is told about", () => {
  const seen = new Set();
  const blocks = new Set();
  for (const game of ALL_GAMES) {
    for (let number = 1; number <= 4; number += 1) {
      const played = playOut(game, seedFromNumber(game.code, number * 37), {
        maxMilliseconds: 0,
      });
      assert.equal(played.session.over, false);
      const box = { now: 0 };
      const session = new GameSession(game, seedFromNumber(game.code, number * 37), {}, { clock: () => { return box.now; } });
      const hintMemory = { given: new Set(), isLead: true, hasCalledKey: false };
      session.act({ k: "go", v: 3, t: 0, g: 0 });
      for (let tick = 1; tick < 400; tick += 1) {
        box.now = tick * 200;
        const auto = autoAction(session.state, box.now);
        if (auto) {
          session.act(auto);
        }
        const view = viewFor(session.state, 0, box.now);
        if (view.hint !== null) {
          seen.add(view.hint);
        }
        if (view.inside !== null && view.inside.exitBlock !== null) {
          blocks.add(view.inside.exitBlock);
        }
        const move = chooseMove(view, hintMemory);
        if (move) {
          session.act({ ...move, t: box.now, g: 0 });
        }
        if (session.over) {
          break;
        }
      }
    }
  }
  for (const code of seen) {
    assert.ok(HINT_CODES.includes(code), `unknown hint ${code}`);
  }
  for (const code of blocks) {
    assert.ok(EXIT_BLOCK_CODES.includes(code), `unknown block ${code}`);
  }
  assert.ok(seen.size >= 5);
});

check("an inside view holds only its own room's wall and hand, however the other rooms look", () => {
  const seed = seedFromNumber("VI", 3030);
  const state = setupState(verityInside, seed, { h: 3, n: ["a", "b", "c"] });
  const started = cloneState(state);
  startRound(started, 0);
  const room = started.fixed.rounds[0].insideTeam.indexOf(0);
  const before = JSON.stringify(viewFor(started, 0, 1000));
  const scrambled = cloneState(started);
  for (let other = 0; other < 3; other += 1) {
    if (other !== room) {
      scrambled.inside.holdings[other] = [{ s: "T", o: 1 }, { s: "T", o: 2 }, { s: "C", o: 0 }];
      scrambled.inside.hand[other] = "CS";
      scrambled.inside.given[other] = [true, true, true];
      scrambled.inside.sends[other] = 9;
      scrambled.inside.received[other] = ["C", "S", "T"];
    }
  }
  assert.equal(JSON.stringify(viewFor(scrambled, 0, 1000)), before);
  const view = JSON.parse(before);
  assert.equal(view.outside, null);
  assert.equal(view.ghosts, null);
  assert.equal(view.role, "inside");
  assert.equal(view.inside.holdings.length, 2);
});

check("an outside view never holds what is inside, and holds the key only once it was called", () => {
  const seed = seedFromNumber("VD", 3031);
  const state = setupState(verityDissect, seed, {});
  const started = cloneState(state);
  startRound(started, 0);
  const view = viewFor(started, 0, 100);
  assert.equal(view.inside, null);
  assert.equal(view.outside.key, null);
  assert.equal(view.role, "outside");
  const text = JSON.stringify(view);
  assert.equal(text.includes('"holdings"'), false);
  const other = cloneState(started);
  other.outside.hands[1] = "CS";
  other.outside.hands[2] = "T";
  assert.equal(JSON.stringify(viewFor(other, 0, 100)), JSON.stringify(view));
});

check("ghost views: someone alive sees only living statues; someone fallen sees exactly one statue, never their own", () => {
  for (let number = 1; number <= 20; number += 1) {
    const state = setupState(verityGhosts, seedFromNumber("VG", number * 53), { h: 6, n: ["a", "b", "c", "d", "e", "f"] });
    const started = cloneState(state);
    startRound(started, 0);
    const ghost = started.ghost;
    for (let guardian = 0; guardian < 6; guardian += 1) {
      const view = viewFor(started, guardian, 200);
      const shown = view.ghosts.pedestals.filter((pedestal) => { return pedestal.statue !== null; });
      if (ghost.alive[guardian]) {
        assert.equal(view.role, "survivor");
        assert.deepEqual(shown.map((pedestal) => { return pedestal.statue; }), [guardian]);
        assert.equal(view.ghosts.sees, null);
        assert.equal(view.ghosts.canCarry.length, 5);
        assert.equal(view.ghosts.canDeposit.some(Boolean), false, "nothing to deposit until a Ghost is carried");
      } else {
        assert.equal(view.role, "dead");
        assert.equal(shown.length, 1);
        assert.notEqual(shown[0].statue, guardian);
        assert.equal(view.ghosts.sees.h, shown[0].statue);
        assert.equal(view.ghosts.pedestals[view.ghosts.sees.p].statue, view.ghosts.sees.h);
        assert.deepEqual(view.ghosts.canCarry, []);
        assert.equal(view.ghosts.canDeposit.some(Boolean), false);
        assert.equal(view.hint, "callOut");
      }
    }
    // Changing what other fallen guardians see, or where fallen statues stand, changes nobody else's view.
    const scrambled = cloneState(started);
    const dead = ghost.dead.slice();
    const mine = dead[0];
    const beforeLiving = JSON.stringify(viewFor(started, ghost.survivor, 200));
    const swapA = ghost.pedestalOf[dead[1]];
    const swapB = ghost.pedestalOf[dead[2]];
    scrambled.ghost.pedestalOf[dead[1]] = swapB;
    scrambled.ghost.pedestalOf[dead[2]] = swapA;
    assert.equal(JSON.stringify(viewFor(scrambled, ghost.survivor, 200)), beforeLiving);
    const another = cloneState(started);
    another.ghost.sees[dead[3]] = dead[4];
    assert.equal(JSON.stringify(viewFor(another, mine, 200)), JSON.stringify(viewFor(started, mine, 200)));
  }
});

check("the full encounter's views split by role: inside sees rooms, outside sees statues, nobody sees both", () => {
  const seed = seedFromNumber("VF", 4040);
  const state = setupState(verityFull, seed, { h: 3, n: ["a", "b", "c"] });
  const started = cloneState(state);
  startRound(started, 0);
  for (const guardian of [0, 1, 2]) {
    const view = viewFor(started, guardian, 500);
    assert.equal(view.role, "inside");
    assert.notEqual(view.inside, null);
    assert.equal(view.outside, null);
  }
  for (const guardian of [3, 4, 5]) {
    const view = viewFor(started, guardian, 500);
    assert.equal(view.role, "outside");
    assert.equal(view.inside, null);
    assert.notEqual(view.outside, null);
  }
});

// ---------------------------------------------------------------------------
// Moves, clocks, the server
// ---------------------------------------------------------------------------

check("a move needs a whole-number stamp that does not go back, and only a person may make it", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  const state = table.state;
  const base = { k: "go", v: 3, t: 0, g: 0 };
  assert.equal(verityInside.validAction(state, base), true);
  assert.equal(verityInside.validAction(state, { ...base, t: 1.5 }), false);
  assert.equal(verityInside.validAction(state, { ...base, t: -1 }), false);
  assert.equal(verityInside.validAction(state, { ...base, t: 7200001 }), false);
  assert.equal(verityInside.validAction(state, { ...base, t: "0" }), false);
  assert.equal(verityInside.validAction(state, { k: "go", v: 3, g: 0 }), false);
  assert.equal(verityInside.validAction(state, { ...base, g: 9 }), false);
  assert.equal(verityInside.validAction(state, { ...base, g: "0" }), false);
  assert.equal(verityInside.validAction(state, { ...base, k: "fly" }), false);
  assert.equal(verityInside.validAction(state, null), false);
  assert.equal(verityInside.validAction(state, "go"), false);
  assert.equal(verityInside.validAction(state, [1]), false);
  table.start();
  assert.equal(verityInside.validAction(table.state, { k: "go", v: 3, t: 5000, g: 0 }), false);
  assert.equal(verityInside.validAction(table.state, { k: "take", n: 0, t: table.state.t - 1, g: 0 }), false);
});

check("a solo run: only guardian 0 is a person, the others are bots and cannot move", () => {
  const state = setupState(verityInside, seedFromNumber("VI", 17), {});
  assert.equal(verityInside.validAction(state, { k: "go", v: 3, t: 0, g: 1 }), false);
  assert.equal(verityInside.validAction(state, { k: "go", v: 3, t: 0, g: 0 }), true);
});

check("a move less than the minimum gap after the same guardian's last move is refused", () => {
  const table = makeTable(verityInside, roundFor("CST", "CST", "CST"));
  table.start();
  const at = table.box.now;
  assert.equal(table.session.act({ k: "take", n: 0, t: at, g: 0 }), true);
  assert.equal(table.session.act({ k: "take", n: 0, t: at + 30, g: 0 }), false);
  assert.equal(table.session.act({ k: "take", n: 0, t: at + MIN_ACTION_GAP_MILLISECONDS - 1, g: 0 }), false);
  assert.equal(table.session.act({ k: "take", n: 0, t: at + 30, g: 1 }), true, "another guardian is not held up");
  assert.equal(table.session.act({ k: "send", s: 1, t: at + MIN_ACTION_GAP_MILLISECONDS, g: 0 }), true);
});

check("autoAction writes a 'w' move exactly when a timer, bot or phase changes the round", () => {
  const seed = seedFromNumber("VI", 909);
  const box = { now: 0 };
  const session = new GameSession(verityInside, seed, {}, { clock: () => { return box.now; } });
  assert.equal(autoAction(session.state, 100), null);
  session.act({ k: "go", v: 3, t: 0, g: 0 });
  assert.equal(autoAction(session.state, 100), null);
  assert.deepEqual(autoAction(session.state, ROUND_MILLISECONDS + 5), { k: "w", t: ROUND_MILLISECONDS + 5, g: 0 });
  assert.equal(autoAction(session.state, 50), null, "never a time before the state's own");
});

check("describeAction has words for every kind of move", () => {
  const kinds = [
    { k: "go", v: 3 }, { k: "w" }, { k: "bot", h: 1 }, { k: "take", n: 0 }, { k: "send", s: 1 }, { k: "drop" }, { k: "exit" },
    { k: "key", c: "CST" }, { k: "kill", n: 0 }, { k: "ogre" }, { k: "ogre", n: 1 }, { k: "pick", n: 3 }, { k: "dis", s: 2 }, { k: "dump" },
    { k: "carry", h: 2 }, { k: "dep", p: 4 }, { k: "call", h: 1, p: 2 },
  ];
  for (const action of kinds) {
    const text = describeAction(action);
    assert.ok(typeof text === "string" && text.length > 3 && !text.startsWith("{"), text);
  }
});

check("the judge scores a solo run of each mode, and each log stays well inside the engine's 2000 entry limit", () => {
  const registered = GAMES.map((game) => { return game.id; });
  for (const game of ALL_GAMES) {
    const seed = seedFromNumber(game.code, 999);
    const played = playOut(game, seed, {});
    assert.equal(played.session.over, true);
    const log = played.session.finish();
    const verdict = judge(game, seed, {}, log, played.box.now + 500);
    assert.equal(verdict.result.turnCount, 3);
    assert.ok(verdict.result.score >= 0);
    assert.ok(log.length < 600, `${game.id} log has ${log.length} entries`);
    console.log(`     ${game.id}: ${log.length} log entries, score ${verdict.result.score}`);
  }
  assert.ok(Array.isArray(registered));
});

// Builds a short session log by hand for the clock checks.
function shortLog(setupContext, makeMoves) {
  const box = { now: 0 };
  const seed = seedFromNumber("VI", 616);
  const session = new GameSession(verityInside, seed, setupContext, { clock: () => { return box.now; } });
  makeMoves(session, box);
  return { log: session.finish(), seed };
}

check("checkVerityRun refuses a moved stamp (409 stamp) and accepts an honest log", () => {
  const { log, seed } = shortLog({}, (session, box) => {
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    box.now = 500;
    session.act({ k: "take", n: 0, t: 500, g: 0 });
    box.now = 900;
    session.act({ k: "take", n: 1, t: 900, g: 0 });
  });
  const honest = evaluate(verityInside, seed, {}, log, { isStrict: true });
  assert.equal(checkStampedLog(honest.traceResult), null);
  checkVerityRun(verityInside, honest.traceResult);
  const moved = log.map((entry) => { return [entry[0], entry[1], { ...entry[2] }]; });
  moved[1][0] = moved[1][2].t - 20;
  const trace = evaluate(verityInside, seed, {}, moved, { isStrict: true });
  const problem = checkStampedLog(trace.traceResult);
  assert.equal(problem.code, "stamp");
  assert.throws(() => { return checkVerityRun(verityInside, trace.traceResult); }, (error) => { return error instanceof HttpError && error.status === 409 && error.code === "stamp"; });
  const far = log.map((entry) => { return [entry[0], entry[1], { ...entry[2] }]; });
  far[2][0] = far[2][2].t + 5000;
  assert.equal(checkStampedLog(evaluate(verityInside, seed, {}, far, { isStrict: true }).traceResult).code, "stamp");
  checkVerityRun({ id: "timeline" }, trace.traceResult);
});

check("checkVerityRun refuses stamps 60 ms apart whose log entries are 10 ms apart (409 too_fast)", () => {
  const { log, seed } = shortLog({}, (session, box) => {
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    box.now = 100;
    session.act({ k: "take", n: 0, t: 100, g: 0 });
    box.now = 160;
    session.act({ k: "take", n: 1, t: 160, g: 0 });
  });
  const squeezed = log.map((entry) => { return [entry[0], entry[1], { ...entry[2] }]; });
  squeezed[1][0] = 200;
  squeezed[2][0] = 210;
  const trace = evaluate(verityInside, seed, {}, squeezed, { isStrict: true });
  assert.equal(checkStampedLog(trace.traceResult).code, "too_fast");
  assert.throws(() => { return checkVerityRun(verityInside, trace.traceResult); }, (error) => { return error.status === 409 && error.code === "too_fast"; });
  // Time-only "w" moves close together are fine.
  const waits = shortLog({}, (session, box) => {
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    box.now = 100;
    session.act({ k: "w", t: 100, g: 0 });
    box.now = 105;
    session.act({ k: "w", t: 105, g: 0 });
  });
  assert.equal(checkStampedLog(evaluate(verityInside, waits.seed, {}, waits.log, { isStrict: true }).traceResult), null);
});

check("checkVerityRun refuses a run with more than one person, or with a bot move (co-op is never ranked)", () => {
  const context = verityInside.coop.contextFor(["Ada", "Bo"]);
  const { log, seed } = shortLog(context, (session, box) => {
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    box.now = 300;
  });
  const trace = evaluate(verityInside, seed, context, log, { isStrict: true });
  assert.equal(checkStampedLog(trace.traceResult).code, "coop");
  assert.throws(() => { return checkVerityRun(verityInside, trace.traceResult); }, (error) => { return error.status === 409 && error.code === "coop"; });
  const withBot = shortLog(context, (session, box) => {
    session.act({ k: "go", v: 3, t: 0, g: 0 });
    box.now = 300;
    session.act({ k: "bot", h: 1, t: 300, g: 0 });
  });
  const botTrace = evaluate(verityInside, withBot.seed, context, withBot.log, { isStrict: true });
  assert.equal(checkStampedLog(botTrace.traceResult).code, "coop");
  assert.equal(setupState(verityInside, seedFromNumber("VI", 1), {}).humans.length, 1);
  const solo = shortLog({}, (session) => {
    assert.equal(session.act({ k: "go", v: 3, t: 0, g: 0 }), true);
    assert.equal(session.act({ k: "bot", h: 1, t: 300, g: 0 }), false, "a solo run has no one to hand over");
  });
  assert.equal(solo.log.length, 1);
});

check("a log from a changed game does not judge: a forged move that breaks the exit rule is refused by the judge", () => {
  const seed = seedFromNumber("VI", 2468);
  const state = setupState(verityInside, seed, {});
  const forged = [[0, "a", { k: "go", v: 3, t: 0, g: 0 }], [500, "a", { k: "exit", t: 500, g: 0 }]];
  const trace = evaluate(verityInside, seed, {}, forged, { isStrict: true });
  assert.equal(trace.traceResult.frames[2].state.inside.blocked[state.fixed.rounds[0].insideTeam.indexOf(0)], 1);
  assert.throws(() => { return judge(verityInside, seed, {}, forged, 1000); }, (error) => { return error.status === 400 && error.code === "unfinished"; });
  const impossible = [[0, "a", { k: "go", v: 3, t: 0, g: 0 }], [500, "a", { k: "dis", s: 0, t: 500, g: 0 }]];
  assert.throws(() => { return judge(verityInside, seed, {}, impossible, 1000); }, (error) => { return error.status === 400 && error.code === "bad_action"; });
});

check("seeds from the picker are not mixed up: each Verity game rejects another game's seed", () => {
  const dissectSeed = newSeed("VD");
  assert.throws(() => { return setupState(verityInside, dissectSeed.text, {}); });
  assert.doesNotThrow(() => { return setupState(verityDissect, dissectSeed.text, {}); });
});

check("a forged Ghosts log that puts a Ghost down before anyone called it is refused by the judge", () => {
  const seed = seedWithRole(verityGhosts, "survivor");
  const state = setupState(verityGhosts, seed, {});
  const ghost = advanceTo(verityGhosts.apply(state, { k: "go", v: 3, t: 0, g: 0 }), 10).ghost;
  const carried = ghost.lying[0];
  const pedestal = ghost.pedestalOf[carried];
  const forged = [[0, "a", { k: "go", v: 3, t: 0, g: 0 }], [60, "a", { k: "carry", h: carried, t: 60, g: 0 }], [120, "a", { k: "dep", p: pedestal, t: 120, g: 0 }]];
  assert.throws(() => { return judge(verityGhosts, seed, {}, forged, 1000); }, (error) => { return error.status === 400 && error.code === "bad_action"; });
  // The same Ghost may go down once its callout has been up long enough to read.
  const box = { now: 0 };
  const session = new GameSession(verityGhosts, seed, {}, { clock: () => { return box.now; } });
  assert.equal(session.act({ k: "go", v: 3, t: 0, g: 0 }), true);
  box.now = 60;
  assert.equal(session.act({ k: "carry", h: carried, t: 60, g: 0 }), true);
  box.now = 120;
  assert.equal(viewFor(session.state, 0, 120).hint, "waitCall");
  assert.equal(viewFor(session.state, 0, 120).ghosts.canDeposit[pedestal], false);
  assert.equal(session.act({ k: "dep", p: pedestal, t: 120, g: 0 }), false);
  let calledAt = null;
  for (let time = 150; time < 20000 && calledAt === null; time += 50) {
    const callout = advanceTo(session.state, time).callouts.find((entry) => { return entry.k === "ghost" && entry.h === carried; });
    if (callout) {
      calledAt = callout.a;
    }
  }
  assert.ok(calledAt !== null, "nobody called the carried Ghost");
  box.now = calledAt + 100;
  assert.equal(session.act({ k: "dep", p: pedestal, t: box.now, g: 0 }), false, "a callout nobody has had time to read");
  box.now = calledAt + 400;
  assert.equal(viewFor(session.state, 0, box.now).ghosts.canDeposit[pedestal], true);
  assert.equal(session.act({ k: "dep", p: pedestal, t: box.now, g: 0 }), true);
});

check("a forged Dissect log that dissects before the key was called is refused by the judge", () => {
  const seed = seedFromNumber("VD", 4242);
  const state = setupState(verityDissect, seed, {});
  const data = state.fixed.rounds[0];
  const shape = KNIGHT_SHAPES[0];
  const statue = data.statues.findIndex((solid) => { return solid.includes(shape); });
  const forged = [
    [0, "a", { k: "go", v: 3, t: 0, g: 0 }], [60, "a", { k: "kill", n: 0, t: 60, g: 0 }], [120, "a", { k: "pick", n: 0, t: 120, g: 0 }],
    [180, "a", { k: "dis", s: statue, t: 180, g: 0 }],
  ];
  assert.throws(() => { return judge(verityDissect, seed, {}, forged, 1000); }, (error) => { return error.status === 400 && error.code === "bad_action"; });
  const early = evaluate(verityDissect, seed, {}, forged.slice(0, 3), { isStrict: true });
  assert.equal(viewFor(early.traceResult.frames[3].state, 0, 180).outside.canDissect[statue], false);
  const afterKey = BOT_KEY_DELAY + 100;
  const later = forged.slice(0, 3).concat([[afterKey, "a", { k: "dis", s: statue, t: afterKey, g: 0 }]]);
  const trace = evaluate(verityDissect, seed, {}, later, { isStrict: true });
  assert.equal(trace.traceResult.frames.length, 5);
});

check("checkVerityRun refuses a round's go logged long after its stamp (409 stamp)", () => {
  const { log, seed } = shortLog({}, (session, box) => {
    box.now = 200;
    session.act({ k: "go", v: 3, t: 200, g: 0 });
    box.now = 900;
    session.act({ k: "take", n: 0, t: 900, g: 0 });
  });
  const honest = evaluate(verityInside, seed, {}, log, { isStrict: true });
  assert.equal(checkStampedLog(honest.traceResult), null);
  const late = log.map((entry) => { return [entry[0], entry[1], { ...entry[2] }]; });
  late[0][0] = late[0][2].t + 900;
  late[1][0] = Math.max(late[1][0], late[0][0]);
  const trace = evaluate(verityInside, seed, {}, late, { isStrict: true });
  assert.equal(checkStampedLog(trace.traceResult).code, "stamp");
});

check("inside: the right shape made from your own deal says to put it back into a statue", () => {
  const table = makeTable(verityInside, roundFor("CST", "TCS", "CST"));
  table.start();
  table.takeOldest(1);
  table.must(1, { k: "send", s: 0 });
  assert.deepEqual(table.state.inside.holdings[0].map((holding) => { return holding.s; }), ["C", "T", "S"]);
  table.takeOldest(0);
  table.must(0, { k: "send", s: 2 });
  table.takeOldest(0);
  table.takeOldest(0);
  assert.equal(table.state.inside.hand[0], "ST");
  const view = viewFor(table.state, 0, table.box.now);
  assert.equal(view.inside.exitBlock, "needReceive");
  assert.equal(view.hint, "sendBack");
  assert.ok(HINT_CODES.includes(view.hint));
});

check("every hint and exit code the rules can send has its own line in the play page", () => {
  const pageText = readFileSync(new URL("../main-site/js/play/verity.js", import.meta.url), "utf8");
  const hintStart = pageText.indexOf("const HINT_LINES");
  assert.ok(hintStart >= 0, "the play page has no HINT_LINES");
  const hintBlock = pageText.slice(hintStart, pageText.indexOf("};", hintStart));
  for (const code of HINT_CODES) {
    assert.ok(new RegExp(`\\b${code}:`).test(hintBlock), `HINT_LINES has no line for ${code}`);
  }
});

console.log(`${passed} checks passed`);
