// The heart of Verity: how a game is set up from its seed, what the state
// holds, and every single thing that can happen in it (a shape taken, a
// statue dissected, a Ghost carried, a timer running out). verity-rules.js
// (time, bots, move checks) and verity-view.js (what a player sees) are built
// on this file, and so is verity-bots.js. Everything here is pure: no DOM, no
// clock, no Math.random. Time only ever comes in as a number of milliseconds.
//
// THE FOUR MODES (each is its own game with its own board)
//   dissect  "verity"          outside: dissect statues so each holds the right 3D shape
//   inside   "verity-inside"   one room: send shapes through the walls, then leave
//   ghosts   "verity-ghosts"   the 5-of-6 fake death: carry Ghosts to pedestals
//   full     "verity-full"     3 cycles of inside + outside + the two Ghost events
// Every mode plays 3 rounds (full: 3 cycles). A wipe ends the whole run.
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: names, looks, and for each of the 3 rounds the
//              drawn key, deal, statues, knight waves, teams and Ghost events
//   humans     guardian numbers (0 to 5) played by people; the rest are bots
//   t          the last time (ms since the game began) the state was brought up to
//   phase      "intro" | "play" | "eventA" | "eventB" | "done"
//   round      0 to 2 (3 once the game is done)
//   results    per round null | { o: "won"|"wipe", b: base score 0..1000, r: reason }
//   lastMoveAt per guardian, the time of their last move other than "w" (or null)
//   startedAt, endsAt (round timer), keyAt/keyFrom (when bots call the key),
//   callouts [{ f, k, c, h, p, a }]  f from guardian, k "key"|"ghost", c "CST",
//              h guardian, p pedestal, a time
//   botAt, botSteps  per guardian: when its next bot step is due, steps taken
//   inside     null | { holdings, hand, received, exited, sends, blocked, drops,
//              given, sendsTotal, eventStarted } (arrays of 3, one per room)
//              holdings[room] = [{ s: "C", o: origin room or -1 }]
//   outside    null | { statues, staged, hands, knights, ogres, ogreHits, waveCount, floor,
//              swaps, dumps, par, plan, planKey }
//   ghost      null | { kind: "A"|"B", dead, alive, lying, carrying, carryTarget,
//              called, pedestalOf, sees, survivor, endsAt }
//
// Guardians are numbered 0 to 5. Rooms and statues are numbered 0, 1, 2
// (left, middle, right). Pedestals are numbered 0 to 5 (shown 1 to 6).

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { BOT_NAMES, LOOKS } from "./verity-looks.js";
import { dissectPlan, minimumSwaps, needOf, SHAPES, solidOf } from "./verity-shapes.js";

export const ROUND_MILLISECONDS = 210000;
export const REVIVE_MILLISECONDS = 60000;
export const EVENT_A_SENDS = 6;
export const KNIGHTS_PER_WAVE = 3;
// How many knights an inside room has at a time.
export const INSIDE_KNIGHTS = 2;
// The shape each outside knight drops: left, middle, right. It is the same every wave.
// Under the old rules they came in a random order, drawn as `waves`.
export const KNIGHT_SHAPES = ["C", "T", "S"];
// Once a wave's knights are down, this many ogres are up; with both of them down the
// next knights come.
export const OGRES_PER_WAVE = 2;
// Logs from before 22 December 2026 had one ogre that took this many hits (an "ogre"
// move with no `n`). They still replay that way.
const OLD_OGRE_HITS = 3;
export const BOT_INSIDE_STEP = 2000;
export const BOT_DISSECT_STEP = 3500;
export const BOT_CALL_DELAY = 1500;
export const BOT_CARRY_STEP = 2500;
export const BOT_KEY_DELAY = 3000;
export const MIN_ACTION_GAP_MILLISECONDS = 60;
export const ROUND_COUNT = 3;
// Which rules a round plays by: the `v` of its "go" move. Logs from before 22 December 2026
// have none and still replay by the first rules, where the outside knights came in a random
// order, a room could leave before the others had their shapes, a bot gave each room its
// shape only once (so a room that sent its shapes on could be stuck for good), and an inside
// room had a knight for every shape, no ogres and a "drop" move to put shapes back.
export const FIRST_RULES = 1;
// The second rules, from 22 December 2026, had bots that sent their own shape out as soon as
// nothing else was on their wall. Since the third they double up first (see isDoublingUp).
const KNIGHT_RULES = 2;
export const CURRENT_RULES = 3;
export const WAVE_COUNT = 20;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;
export const MAX_CALLOUTS = 20;
// How long a person needs to read a Ghost callout before they can act on it.
export const CALLOUT_READ_MILLISECONDS = 300;

export const MODE_DISSECT = "dissect";
export const MODE_INSIDE = "inside";
export const MODE_GHOSTS = "ghosts";
export const MODE_FULL = "full";
// How many people can play together in each mode.
export const MAX_PLAYERS = { dissect: 3, inside: 3, ghosts: 6, full: 3 };

// Every code that the view's exitBlock or hint can hold (the screen writes one friendly line each).
export const EXIT_BLOCK_CODES = ["needReceive", "needCollect", "needClear", "waitPairs", "waitEvent", "waitOutside"];
export const HINT_CODES = [
  "readStatues", "gatherToOwner", "giveOwn", "waitDouble", "collect", "leave", "dropHand", "waitTeam", "waitEvent",
  "waitOutside", "waitKey", "findKnight", "hitOgre", "pickShape", "dissect", "dump", "carry",
  "deposit", "callOut", "waitRevive", "waitCall", "waitReceive", "waitPairs", "waitShapes", "sendRound", "sendBack", "leaveShape",
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// True for a whole number from 0 up to (not including) the limit.
export function isIndex(value, limit) {
  return Number.isInteger(value) && value >= 0 && value < limit;
}

// A copy of a list of numbers filled with one value.
function filled(count, value) {
  return new Array(count).fill(value);
}

// A pseudo random whole number from 0 to range (including range) that depends
// only on the numbers given: the bots' timing wobble. It never draws from the
// game's random source, so it cannot change anything else in the game.
export function jitter(botSeed, round, guardian, step, range) {
  if (range <= 0) {
    return 0;
  }
  return hashString(`${botSeed}:${round}:${guardian}:${step}`) % (range + 1);
}

// A deep copy of a state's changing parts; the fixed part is shared, not copied.
export function cloneState(state) {
  const { fixed, ...changing } = state;
  const copy = JSON.parse(JSON.stringify(changing));
  copy.fixed = fixed;
  return copy;
}

// The drawn data for the round the state is in (the last round once the game is over).
export function roundData(state) {
  return state.fixed.rounds[Math.min(state.round, ROUND_COUNT - 1)];
}

// Which room a guardian sits in this round, or -1 when they are not in the inside team.
export function roomOf(state, guardian) {
  return roundData(state).insideTeam.indexOf(guardian);
}

// True when the guardian is played by a person.
export function isHuman(state, guardian) {
  return state.humans.includes(guardian);
}

// True when the guardian is part of the outside team this round.
export function isOutside(state, guardian) {
  return roundData(state).outsideTeam.includes(guardian);
}

// The shapes each statue holds, as a string such as "CST".
export function keyText(data) {
  return data.key.join("");
}

// True when the state is in a round that is being played.
export function isLive(state) {
  return state.phase === "play" || state.phase === "eventA" || state.phase === "eventB";
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Draws everything random for one round, always in the same order whatever the
// mode, so the same seed gives the same draws.
function drawRound(random) {
  const key = shuffle(SHAPES, random);
  const deal = shuffle(SHAPES, random);
  const start = shuffle(SHAPES, random);
  const waves = [];
  for (let index = 0; index < WAVE_COUNT; index += 1) {
    waves.push(shuffle(SHAPES, random));
  }
  const roomOrder = shuffle([0, 1, 2], random);
  const roleCoin = randomInteger(random, 2);
  const survivorCoin = randomInteger(random, 2);
  const botPick = randomInteger(random, 5);
  const anyPick = randomInteger(random, 6);
  const cycleBOrder = shuffle([0, 1, 2, 3, 4], random);
  const pedestalsB = shuffle([0, 1, 2, 3, 4, 5], random);
  const cycleAOrder = shuffle([0, 1, 2], random);
  const pedestalsA = shuffle([0, 1, 2, 3, 4, 5], random);
  return { key, deal, start, waves, roomOrder, roleCoin, survivorCoin, botPick, anyPick, cycleBOrder, pedestalsB, cycleAOrder, pedestalsA };
}

// Turns one round's draws into the round's fixed data for this mode and number of people.
function buildRound(mode, humanCount, raw) {
  let insideBase = [3, 4, 5];
  let outsideTeam = [0, 1, 2];
  if (mode === MODE_INSIDE) {
    insideBase = [0, 1, 2];
    outsideTeam = [3, 4, 5];
  }
  if (mode === MODE_FULL) {
    const isSoloOutside = humanCount === 1 && raw.roleCoin === 1;
    if (isSoloOutside) {
      insideBase = [3, 4, 5];
      outsideTeam = [0, 1, 2];
    } else {
      insideBase = [0, 1, 2];
      outsideTeam = [3, 4, 5];
    }
  }
  const insideTeam = raw.roomOrder.map((position) => {
    return insideBase[position];
  });
  // The one person who survives the 5-of-6 fake death: a coin when playing alone,
  // anybody when playing together.
  let survivor = raw.anyPick;
  if (humanCount === 1) {
    if (raw.survivorCoin === 0) {
      survivor = 0;
    } else {
      survivor = 1 + raw.botPick;
    }
  }
  const deadInB = [0, 1, 2, 3, 4, 5].filter((guardian) => {
    return guardian !== survivor;
  });
  const cycleB = raw.cycleBOrder.map((position) => {
    return deadInB[position];
  });
  const cycleA = raw.cycleAOrder.map((position) => {
    return insideTeam[position];
  });
  const statues = raw.key.map((shape, index) => {
    return solidOf(shape, raw.start[index]);
  });
  let soloRole = "outside";
  if (mode === MODE_INSIDE) {
    soloRole = "inside";
  }
  if (mode === MODE_GHOSTS) {
    soloRole = "dead";
    if (survivor === 0) {
      soloRole = "survivor";
    }
  }
  if (mode === MODE_FULL) {
    soloRole = "inside";
    if (insideTeam.indexOf(0) < 0) {
      soloRole = "outside";
    }
  }
  return {
    key: raw.key,
    deal: raw.deal,
    statues,
    par: minimumSwaps(statues, raw.key),
    waves: raw.waves,
    insideTeam,
    outsideTeam,
    survivor,
    cycleA,
    pedestalsA: raw.pedestalsA,
    cycleB,
    pedestalsB: raw.pedestalsB,
    soloRole,
  };
}

// The context a game was given, cleaned: { h: how many people, n: their names }.
function readContext(context, mode) {
  let humanCount = 1;
  let names = [];
  if (context !== null && typeof context === "object") {
    if (Number.isInteger(context.h)) {
      humanCount = context.h;
    }
    if (Array.isArray(context.n)) {
      names = context.n;
    }
  }
  humanCount = Math.max(1, Math.min(MAX_PLAYERS[mode], humanCount));
  const cleanNames = [];
  for (let index = 0; index < humanCount; index += 1) {
    let name = names[index];
    if (typeof name !== "string" || name.trim().length === 0) {
      name = `Guardian ${index + 1}`;
      if (humanCount === 1) {
        name = "You";
      }
    }
    cleanNames.push(name.trim().slice(0, 20));
  }
  return { humanCount, names: cleanNames };
}

// Builds the setup function for one mode (the engine's setup(seed, context, random)).
export function makeSetup(mode) {
  return function setup(seed, context, random) {
    const { humanCount, names } = readContext(context, mode);
    const shellOrder = shuffle(LOOKS.shells.map((look, index) => {
      return index;
    }), random);
    const helmetOrder = shuffle(LOOKS.helmets.map((look, index) => {
      return index;
    }), random);
    const botNames = shuffle(BOT_NAMES, random);
    const botSeed = random();
    const rounds = [];
    for (let round = 0; round < ROUND_COUNT; round += 1) {
      rounds.push(buildRound(mode, humanCount, drawRound(random)));
    }
    const guardianNames = [];
    for (let guardian = 0; guardian < 6; guardian += 1) {
      if (guardian < humanCount) {
        guardianNames.push(names[guardian]);
      } else {
        guardianNames.push(botNames[guardian]);
      }
    }
    const fixed = {
      mode,
      humanCount,
      botSeed,
      names: guardianNames,
      shells: shellOrder.slice(0, 6).map((index) => {
        return LOOKS.shells[index];
      }),
      helmets: helmetOrder.slice(0, 6).map((index) => {
        return LOOKS.helmets[index];
      }),
      rounds,
    };
    const humans = [];
    for (let guardian = 0; guardian < humanCount; guardian += 1) {
      humans.push(guardian);
    }
    return {
      fixed,
      humans,
      t: 0,
      phase: "intro",
      round: 0,
      results: [null, null, null],
      lastMoveAt: filled(6, null),
      startedAt: 0,
      endsAt: null,
      keyAt: null,
      keyFrom: null,
      callouts: [],
      botAt: filled(6, null),
      botSteps: filled(6, 0),
      inside: null,
      outside: null,
      ghost: null,
    };
  };
}

// ---------------------------------------------------------------------------
// Bot timing
// ---------------------------------------------------------------------------

// Schedules a guardian's next bot step: base milliseconds after `time`, plus a wobble up to `range`.
export function scheduleBot(state, guardian, time, base, range) {
  const step = state.botSteps[guardian];
  state.botSteps[guardian] = step + 1;
  state.botAt[guardian] = time + base + jitter(state.fixed.botSeed, state.round, guardian, step, range);
}

// True when this guardian is the bot that dissects the outside statues (only in
// the full encounter, and only when no person is outside).
export function isDissectorBot(state, guardian) {
  if (state.fixed.mode !== MODE_FULL || state.outside === null) {
    return false;
  }
  const outsideTeam = roundData(state).outsideTeam;
  const hasHumanOutside = outsideTeam.some((member) => {
    return isHuman(state, member);
  });
  return !hasHumanOutside && outsideTeam[0] === guardian && !isHuman(state, guardian);
}

// How long a bot waits before its next step, as { base, range } for the state it is in, or null for none.
export function botInterval(state, guardian) {
  if (state.phase === "eventA" || state.phase === "eventB") {
    return { base: BOT_CARRY_STEP, range: 1000 };
  }
  if (state.phase !== "play") {
    return null;
  }
  const room = roomOf(state, guardian);
  if (state.inside !== null && room >= 0 && !state.inside.exited[room]) {
    return { base: BOT_INSIDE_STEP, range: 1000 };
  }
  if (isDissectorBot(state, guardian)) {
    return { base: BOT_DISSECT_STEP, range: 1500 };
  }
  return null;
}

// Gives every bot its next step: used when a round or an event begins.
export function scheduleAllBots(state, time) {
  for (let guardian = 0; guardian < 6; guardian += 1) {
    state.botAt[guardian] = null;
    if (!isHuman(state, guardian)) {
      scheduleOneBot(state, guardian, time);
    }
  }
}

// Gives one bot its first step of the current phase (a dead bot waits to call out, others to act).
export function scheduleOneBot(state, guardian, time) {
  if (state.phase === "eventA" || state.phase === "eventB") {
    if (!state.ghost.alive[guardian]) {
      scheduleBot(state, guardian, time, BOT_CALL_DELAY, 2500);
    } else {
      scheduleBot(state, guardian, time, BOT_CARRY_STEP, 1000);
    }
    return;
  }
  const interval = botInterval(state, guardian);
  if (interval !== null) {
    scheduleBot(state, guardian, time, interval.base, interval.range);
  }
}

// ---------------------------------------------------------------------------
// Round start and end
// ---------------------------------------------------------------------------

// Sets up the inside part of a round: each room holds its own shape and one more.
function makeInside(data) {
  const holdings = [];
  for (let room = 0; room < 3; room += 1) {
    // `s` the shape, `o` the room that sent it, `a` its place in the order they arrived.
    holdings.push([{ s: data.key[room], o: -1, a: 0 }, { s: data.deal[room], o: -1, a: 1 }]);
  }
  return {
    holdings,
    arrivals: 2,
    hand: filled(3, null),
    // Where the shapes in each hand came from, to put back when two go into a statue.
    handFrom: [[], [], []],
    // Which of a room's two knights are down, and which of its two ogres still stand.
    knightsDown: [filled(INSIDE_KNIGHTS, false), filled(INSIDE_KNIGHTS, false), filled(INSIDE_KNIGHTS, false)],
    ogres: [filled(OGRES_PER_WAVE, true), filled(OGRES_PER_WAVE, true), filled(OGRES_PER_WAVE, true)],
    // The shapes (by `a`) a room left on the floor. They come back with its next knights.
    left: [[], [], []],
    received: [[], [], []],
    exited: filled(3, false),
    sends: filled(3, 0),
    blocked: filled(3, 0),
    drops: filled(3, 0),
    given: [filled(3, false), filled(3, false), filled(3, false)],
    sendsTotal: 0,
    eventStarted: false,
  };
}

// Sets up the outside part of a round: the statues, the first knights, empty hands.
function makeOutside(data) {
  return {
    statues: data.statues.slice(),
    staged: null,
    hands: filled(6, null),
    knights: filled(KNIGHTS_PER_WAVE, true),
    ogres: filled(OGRES_PER_WAVE, true),
    ogreHits: 0,
    waveCount: 0,
    floor: [],
    swaps: 0,
    dumps: 0,
    par: data.par,
    plan: [],
    planKey: "",
  };
}

// Starts the round the state is in at `time` (the "go" move), by the given rules.
export function startRound(state, time, rules = CURRENT_RULES) {
  state.rules = rules;
  const data = roundData(state);
  const mode = state.fixed.mode;
  state.startedAt = time;
  state.callouts = [];
  state.keyAt = null;
  state.keyFrom = null;
  state.botAt = filled(6, null);
  state.botSteps = filled(6, 0);
  state.inside = null;
  state.outside = null;
  state.ghost = null;
  state.endsAt = null;
  if (mode === MODE_INSIDE || mode === MODE_FULL) {
    state.inside = makeInside(data);
  }
  if (mode === MODE_DISSECT || mode === MODE_FULL) {
    state.outside = makeOutside(data);
  }
  if (mode === MODE_GHOSTS) {
    state.phase = "eventB";
    state.ghost = makeGhostEvent(state, "B", time);
  } else {
    state.phase = "play";
    state.endsAt = time + ROUND_MILLISECONDS;
  }
  // Inside bots call the key a few seconds in, when there is an inside bot to call it.
  if (mode === MODE_DISSECT) {
    state.keyAt = time + BOT_KEY_DELAY;
    state.keyFrom = data.insideTeam[0];
  }
  if (mode === MODE_FULL) {
    const firstBot = data.insideTeam.find((member) => {
      return !isHuman(state, member);
    });
    if (firstBot !== undefined) {
      state.keyAt = time + BOT_KEY_DELAY;
      state.keyFrom = firstBot;
    }
  }
  scheduleAllBots(state, time);
}

// The score for the round that just ended, 0 to 1000, from the counters of the person playing.
function baseScore(state) {
  const mode = state.fixed.mode;
  const data = roundData(state);
  if (mode === MODE_GHOSTS) {
    return 1000;
  }
  if (mode === MODE_DISSECT) {
    const extraSwaps = Math.max(0, state.outside.swaps - state.outside.par);
    return Math.max(400, 1000 - 150 * extraSwaps - 100 * state.outside.dumps);
  }
  const focusRoom = data.insideTeam.indexOf(state.humans[0]);
  let blocked = 0;
  let drops = 0;
  let sends = 0;
  if (focusRoom >= 0) {
    blocked = state.inside.blocked[focusRoom];
    drops = state.inside.drops[focusRoom];
    sends = state.inside.sends[focusRoom];
  }
  if (mode === MODE_INSIDE) {
    return Math.max(400, 1000 - 100 * blocked - 100 * drops - 50 * Math.max(0, sends - 3));
  }
  const extraSwaps = Math.max(0, state.outside.swaps - state.outside.par);
  return Math.max(400, 1000 - 100 * blocked - 100 * drops - 150 * extraSwaps);
}

// Clears the parts that only exist while a round is being played.
function clearRound(state) {
  state.inside = null;
  state.outside = null;
  state.ghost = null;
  state.endsAt = null;
  state.keyAt = null;
  state.keyFrom = null;
  state.botAt = filled(6, null);
}

// The team won the round: scores it, then waits for the next "go" or ends the game.
export function winRound(state) {
  const base = baseScore(state);
  state.results[state.round] = { o: "won", b: base, r: "won" };
  clearRound(state);
  state.round += 1;
  if (state.round >= ROUND_COUNT) {
    state.phase = "done";
  } else {
    state.phase = "intro";
  }
}

// The team was wiped: the round scores nothing and the game ends. `reason` is
// "timer", "reviveTimer" or "wrongDeposit".
export function wipeRound(state, reason) {
  state.results[state.round] = { o: "wipe", b: 0, r: reason };
  clearRound(state);
  state.phase = "done";
}

// ---------------------------------------------------------------------------
// Inside: the rooms
// ---------------------------------------------------------------------------

// True when a room has everything it needs from the others. Normally that means it
// received both shapes that are not its own. When the other two rooms have both left,
// nobody can send to it any more, so the check is waived (otherwise the last room could
// hold the right shapes and still be stuck until the timer wipes the run).
export function hasReceivedBoth(state, room) {
  const inside = state.inside;
  const need = needOf(roundData(state).key[room]);
  const received = inside.received[room];
  if (received.includes(need[0]) && received.includes(need[1])) {
    return true;
  }
  let othersLeft = true;
  for (let other = 0; other < 3; other += 1) {
    if (other !== room && !inside.exited[other]) {
      othersLeft = false;
    }
  }
  return othersLeft;
}

// Every shape a room has, on its wall and in the hand, as a sorted string such as "CT".
export function roomLetters(state, room) {
  let letters = holdingLetters(state, room);
  if (state.inside.hand[room] !== null) {
    letters += state.inside.hand[room];
  }
  return letters.split("").sort().join("");
}

// True when a room has exactly its two shapes, both sent by the others, or has left.
function isRoomReady(state, room) {
  if (state.inside.exited[room]) {
    return true;
  }
  return hasReceivedBoth(state, room) && roomLetters(state, room) === needOf(roundData(state).key[room]);
}

// Nobody leaves until every room is ready. The shapes come out even, so whoever is still
// inside then always has their own two and can never be left without.
function isEverybodyReady(state) {
  return [0, 1, 2].every((room) => {
    return isRoomReady(state, room);
  });
}

// True when a room should pass a shape that isn't its own on: it was never sent one (its own
// deal doesn't count), or it has one too many.
export function shouldPassOn(state, room, shape) {
  const count = roomLetters(state, room).split(shape).length - 1;
  return count > 1 || !state.inside.received[room].includes(shape);
}

// The first other room still inside that has none of a shape, or -1.
function roomWithout(state, room, shape) {
  return [0, 1, 2].findIndex((other) => {
    return other !== room && !state.inside.exited[other] && !roomLetters(state, other).includes(shape);
  });
}

// The room a shape should be sent to: its owner's, or for your own shape (or one whose owner
// has left) a room that has none. -1 when nobody needs it.
export function sendTargetOf(state, room, shape) {
  const owner = roundData(state).key.indexOf(shape);
  if (owner !== room && !state.inside.exited[owner]) {
    return owner;
  }
  return roomWithout(state, room, shape);
}

// The first reason (a code) a room may not leave yet, or null when it may.
export function exitBlockOf(state, room) {
  const data = roundData(state);
  const inside = state.inside;
  const need = needOf(data.key[room]);
  if (!hasReceivedBoth(state, room)) {
    return "needReceive";
  }
  if (state.rules !== FIRST_RULES) {
    const letters = roomLetters(state, room);
    if (!letters.includes(need[0]) || !letters.includes(need[1])) {
      return "needReceive";
    }
  }
  if (inside.hand[room] !== need) {
    return "needCollect";
  }
  if (inside.holdings[room].length > 0) {
    return "needClear";
  }
  if (state.fixed.mode === MODE_FULL) {
    if (!inside.eventStarted) {
      return "waitEvent";
    }
    if (state.outside.statues[room] !== need) {
      return "waitOutside";
    }
  }
  if (state.rules !== FIRST_RULES && !isEverybodyReady(state)) {
    return "waitPairs";
  }
  return null;
}

// The shapes held in a room's wall, as a sorted string such as "CT".
export function holdingLetters(state, room) {
  const letters = state.inside.holdings[room].map((holding) => {
    return holding.s;
  });
  letters.sort();
  return letters.join("");
}

// What a bot (or a hint) should do next in a room whose hand is empty:
// { kind: "exit" } | { kind: "gather"|"give", index, target } | { kind: "wait", code }.
export function insidePlan(state, room) {
  const data = roundData(state);
  const inside = state.inside;
  const need = needOf(data.key[room]);
  if (hasReceivedBoth(state, room) && holdingLetters(state, room) === need) {
    // Everything is here: collect both and leave, unless the full encounter says wait.
    if (state.fixed.mode === MODE_FULL) {
      if (!inside.eventStarted) {
        return { kind: "wait", code: "waitEvent" };
      }
      if (state.outside.statues[room] !== need) {
        return { kind: "wait", code: "waitOutside" };
      }
    }
    if (state.rules !== FIRST_RULES && !isEverybodyReady(state)) {
      return { kind: "wait", code: "waitPairs" };
    }
    return { kind: "exit" };
  }
  const holdings = inside.holdings[room];
  if (state.rules !== FIRST_RULES) {
    return sharingPlan(state, room);
  }
  for (let index = 0; index < holdings.length; index += 1) {
    const shape = holdings[index].s;
    if (shape !== data.key[room]) {
      const owner = data.key.indexOf(shape);
      if (holdings[index].o !== owner && !inside.exited[owner]) {
        return { kind: "gather", index, target: owner };
      }
    }
  }
  for (let index = 0; index < holdings.length; index += 1) {
    if (holdings[index].s === data.key[room]) {
      for (let other = 0; other < 3; other += 1) {
        if (other !== room && !inside.given[room][other] && !inside.exited[other]) {
          return { kind: "give", index, target: other };
        }
      }
    }
  }
  return { kind: "wait", code: "waitTeam" };
}

// The two knights of a room: { index, isDown }. Those still up hold the room's oldest shapes
// in the order they came; index is the shape's place in the room's holdings, or -1 for a
// knight that is down or waits for a shape to arrive.
export function insideKnights(state, room) {
  const inside = state.inside;
  const ready = [];
  inside.holdings[room].forEach((holding, index) => {
    if (!inside.left[room].includes(holding.a)) {
      ready.push(index);
    }
  });
  return inside.knightsDown[room].map((isDown) => {
    if (isDown || ready.length === 0) {
      return { index: -1, isDown };
    }
    return { index: ready.shift(), isDown };
  });
}

// True when both of a room's knights are down, which brings its ogres.
export function hasInsideOgres(state, room) {
  return state.inside.knightsDown[room].every(Boolean);
}

// The room's knights come again, with two fresh ogres to follow them.
function startInsideWave(state, room) {
  state.inside.knightsDown[room] = filled(INSIDE_KNIGHTS, false);
  state.inside.ogres[room] = filled(OGRES_PER_WAVE, true);
  state.inside.left[room] = [];
}

// Gives the shapes in a hand back to the room's knights, in the order they first came.
export function returnHand(state, room) {
  const inside = state.inside;
  inside.holdings[room].push(...inside.handFrom[room]);
  inside.holdings[room].sort((first, second) => {
    return first.a - second.a;
  });
  inside.handFrom[room] = [];
  inside.hand[room] = null;
  startInsideWave(state, room);
}

// Takes down one of a room's knights and picks up its shape. A second shape makes a solid.
function takeFromKnight(state, room, side) {
  const inside = state.inside;
  const hand = inside.hand[room];
  if (!isIndex(side, INSIDE_KNIGHTS) || (hand !== null && hand.length > 1)) {
    return false;
  }
  const { index } = insideKnights(state, room)[side];
  if (index < 0) {
    return false;
  }
  const taken = inside.holdings[room].splice(index, 1)[0];
  inside.knightsDown[room][side] = true;
  inside.handFrom[room].push(taken);
  if (hand === null) {
    inside.hand[room] = taken.s;
  } else {
    inside.hand[room] = solidOf(hand, taken.s);
  }
  return true;
}

// Takes down one of a room's knights and leaves its shape, which the next knights bring back.
// Not the only shape there: the other knight would have nothing to be beaten for.
function leaveShape(state, room, side) {
  if (!isIndex(side, INSIDE_KNIGHTS) || state.inside.holdings[room].length < 2) {
    return false;
  }
  const { index } = insideKnights(state, room)[side];
  if (index < 0) {
    return false;
  }
  state.inside.left[room].push(state.inside.holdings[room][index].a);
  state.inside.knightsDown[room][side] = true;
  return true;
}

// Takes down one of a room's ogres. With both down the knights come again.
function beatInsideOgre(state, room, number) {
  const ogres = state.inside.ogres[room];
  if (!hasInsideOgres(state, room) || !isIndex(number, OGRES_PER_WAVE) || !ogres[number]) {
    return false;
  }
  ogres[number] = false;
  if (!ogres.some(Boolean)) {
    startInsideWave(state, room);
  }
  return true;
}

// True when a room has a shape on its wall that it should send somewhere.
export function hasShapeToSend(state, room, shapes) {
  const own = roundData(state).key[room];
  return shapes.some((shape) => {
    if (shape !== own && !shouldPassOn(state, room, shape)) {
      return false;
    }
    return sendTargetOf(state, room, shape) >= 0;
  });
}

// True while a room should hold on to its own shape: the usual way to do this is to "double
// up", so every wall first shows two of its own shape, and only then does each room send one
// to each of the others. Over once the room has two, or has sent one, or when its second one
// isn't coming (somebody was sent it and keeps it).
export function isDoublingUp(state, room) {
  if (state.rules < CURRENT_RULES || state.inside.given[room].includes(true)) {
    return false;
  }
  const own = roundData(state).key[room];
  if (roomLetters(state, room).split(own).length - 1 !== 1) {
    return false;
  }
  return [0, 1, 2].some((other) => {
    return other !== room && roomLetters(state, other).includes(own) && shouldPassOn(state, other, own);
  });
}

// The plan of a room that isn't ready yet: pass on shapes that belong to somebody else, then
// (once doubled up) give your own to whoever has none, as often as it takes.
function sharingPlan(state, room) {
  const data = roundData(state);
  const inside = state.inside;
  const holdings = inside.holdings[room];
  for (let index = 0; index < holdings.length; index += 1) {
    const shape = holdings[index].s;
    if (shape !== data.key[room] && shouldPassOn(state, room, shape)) {
      const target = sendTargetOf(state, room, shape);
      if (target >= 0) {
        return { kind: "gather", index, target };
      }
    }
  }
  const ownIndex = holdings.findIndex((holding) => {
    return holding.s === data.key[room];
  });
  if (ownIndex >= 0 && !isDoublingUp(state, room)) {
    const target = roomWithout(state, room, data.key[room]);
    if (target >= 0) {
      return { kind: "give", index: ownIndex, target };
    }
  }
  return { kind: "wait", code: "waitShapes" };
}

// Puts a shape on another room's wall. Counts it as received when it is not that room's own shape.
// The sixth send of the full encounter starts the first Ghost event.
function deliver(state, room, target, shape, time) {
  const inside = state.inside;
  const data = roundData(state);
  inside.holdings[target].push({ s: shape, o: room, a: inside.arrivals });
  inside.arrivals += 1;
  if (shape !== data.key[target] && !inside.received[target].includes(shape)) {
    inside.received[target].push(shape);
  }
  inside.sends[room] += 1;
  inside.sendsTotal += 1;
  if (state.fixed.mode === MODE_FULL && !inside.eventStarted && inside.sendsTotal >= EVENT_A_SENDS) {
    startGhostEventA(state, time);
  }
}

// A bot's send: moves one shape from a room's wall straight to another room.
export function moveHolding(state, room, index, target, time) {
  const holding = state.inside.holdings[room].splice(index, 1)[0];
  if (holding.s === roundData(state).key[room]) {
    state.inside.given[room][target] = true;
  }
  deliver(state, room, target, holding.s, time);
}

// Lets a room leave: the shapes in the hand are used up. Checks for the end of the round.
export function leaveRoom(state, room, time) {
  const inside = state.inside;
  inside.exited[room] = true;
  inside.hand[room] = null;
  inside.holdings[room] = [];
  if (inside.exited.every(Boolean)) {
    if (state.fixed.mode === MODE_INSIDE) {
      winRound(state);
    } else {
      startGhostEventB(state, time);
    }
  }
}

// A bot's exit: picks up both shapes and leaves in one step.
export function botExit(state, room, time) {
  const need = needOf(roundData(state).key[room]);
  state.inside.holdings[room] = [];
  state.inside.hand[room] = need;
  leaveRoom(state, room, time);
}

// ---------------------------------------------------------------------------
// Outside: statues, knights, hands
// ---------------------------------------------------------------------------

// The shapes of the knight wave that is up now.
export function currentWave(state) {
  if (state.rules !== FIRST_RULES) {
    return KNIGHT_SHAPES;
  }
  const data = roundData(state);
  return data.waves[state.outside.waveCount % WAVE_COUNT];
}

// Takes one half of a dissection. The first half marks a shape on a statue; the
// second half swaps it with the shape marked first. Returns true when a swap happened.
export function dissectHalf(state, statue, shape) {
  const outside = state.outside;
  if (outside.staged === null) {
    outside.staged = { s: statue, x: shape };
    return false;
  }
  const first = outside.staged;
  outside.statues[first.s] = solidOf(outside.statues[first.s].replace(first.x, ""), shape);
  outside.statues[statue] = solidOf(outside.statues[statue].replace(shape, ""), first.x);
  outside.staged = null;
  outside.swaps += 1;
  return true;
}

// After a swap in the dissect game: wins the round when every statue is right.
export function checkDissectWin(state) {
  if (state.fixed.mode !== MODE_DISSECT || state.outside.staged !== null) {
    return;
  }
  const data = roundData(state);
  for (let index = 0; index < 3; index += 1) {
    if (state.outside.statues[index] !== needOf(data.key[index])) {
      return;
    }
  }
  winRound(state);
}

// The newest key callout ("CST"), or null while nobody has called one.
export function latestKey(state) {
  for (let index = state.callouts.length - 1; index >= 0; index -= 1) {
    if (state.callouts[index].k === "key") {
      return state.callouts[index].c;
    }
  }
  return null;
}

// The bot dissector's next half: follows the shortest plan for the newest key.
// Returns true when it did something.
export function dissectBotStep(state) {
  const outside = state.outside;
  const key = latestKey(state);
  if (key === null) {
    return false;
  }
  if (outside.staged === null && (outside.plan.length === 0 || outside.planKey !== key)) {
    outside.plan = dissectPlan(outside.statues, key);
    outside.planKey = key;
  }
  if (outside.plan.length === 0) {
    return false;
  }
  const half = outside.plan.shift();
  if (!outside.statues[half.s].includes(half.x)) {
    outside.plan = [];
    return false;
  }
  dissectHalf(state, half.s, half.x);
  return true;
}

// ---------------------------------------------------------------------------
// Callouts
// ---------------------------------------------------------------------------

// Adds a callout to the bar, keeping only the newest MAX_CALLOUTS.
export function addCallout(state, callout) {
  state.callouts.push(callout);
  while (state.callouts.length > MAX_CALLOUTS) {
    state.callouts.shift();
  }
}

// Bots call the key out when their timer is due.
export function callKey(state, time) {
  const data = roundData(state);
  addCallout(state, { f: state.keyFrom, k: "key", c: keyText(data), a: time });
  state.keyAt = null;
}

// ---------------------------------------------------------------------------
// Ghost events
// ---------------------------------------------------------------------------

// Builds a Ghost event. Kind "A": the 3 inside guardians fall (full encounter).
// Kind "B": 5 of 6 fall and one survives. Dead guardians' Ghosts lie in the hall.
function makeGhostEvent(state, kind, time) {
  const data = roundData(state);
  let cycle = data.cycleA;
  let pedestalOf = data.pedestalsA;
  let survivor = -1;
  let endsAt = null;
  if (kind === "B") {
    cycle = data.cycleB;
    pedestalOf = data.pedestalsB;
    survivor = data.survivor;
    endsAt = time + REVIVE_MILLISECONDS;
  }
  const alive = filled(6, true);
  const sees = filled(6, -1);
  for (let index = 0; index < cycle.length; index += 1) {
    alive[cycle[index]] = false;
    sees[cycle[index]] = cycle[(index + 1) % cycle.length];
  }
  return {
    kind,
    dead: cycle.slice(),
    alive,
    lying: cycle.slice(),
    carrying: filled(6, -1),
    carryTarget: filled(6, -1),
    called: filled(6, false),
    pedestalOf: pedestalOf.slice(),
    sees,
    survivor,
    endsAt,
  };
}

// Begins the first Ghost event of a full cycle: the inside team falls.
function startGhostEventA(state, time) {
  state.inside.eventStarted = true;
  state.phase = "eventA";
  state.ghost = makeGhostEvent(state, "A", time);
  state.callouts = state.callouts.filter((callout) => {
    return callout.k !== "ghost";
  });
  scheduleAllBots(state, time);
}

// Begins the last Ghost event of a full cycle: every room has left, the timer stops.
function startGhostEventB(state, time) {
  state.phase = "eventB";
  state.endsAt = null;
  state.ghost = makeGhostEvent(state, "B", time);
  state.callouts = state.callouts.filter((callout) => {
    return callout.k !== "ghost";
  });
  scheduleAllBots(state, time);
}

// The guardian whose statue stands on a pedestal.
export function pedestalOwner(ghost, pedestal) {
  return ghost.pedestalOf.indexOf(pedestal);
}

// True when a pedestal looks empty to the living: its statue's guardian is down.
export function looksEmpty(ghost, pedestal) {
  return !ghost.alive[pedestalOwner(ghost, pedestal)];
}

// A guardian puts a Ghost on a pedestal. Right: it comes back. Wrong: the team is wiped.
// Returns false when the move is not allowed (not carrying, or the pedestal looks taken).
export function depositGhost(state, guardian, pedestal, time) {
  const ghost = state.ghost;
  if (!ghost.alive[guardian] || ghost.carrying[guardian] < 0 || !isIndex(pedestal, 6) || !looksEmpty(ghost, pedestal)) {
    return false;
  }
  const returned = ghost.carrying[guardian];
  ghost.carrying[guardian] = -1;
  ghost.carryTarget[guardian] = -1;
  if (ghost.pedestalOf[returned] !== pedestal) {
    wipeRound(state, "wrongDeposit");
    return true;
  }
  ghost.alive[returned] = true;
  if (!isHuman(state, returned)) {
    scheduleBot(state, returned, time, BOT_CARRY_STEP, 1000);
  }
  if (ghost.alive.every(Boolean)) {
    if (ghost.kind === "A") {
      state.phase = "play";
      state.ghost = null;
      scheduleAllBots(state, time);
    } else {
      winRound(state);
    }
  }
  return true;
}

// True when a person carrying this Ghost can know where it goes at `time`: somebody called
// it out at least CALLOUT_READ_MILLISECONDS ago, they saw its statue themselves while they
// were down, or only one pedestal still looks empty. Until then a person may not put it down
// (in the raid the survivor can't know a pedestal before a fallen player calls it).
export function knowsGhostPedestal(state, guardian, carried, time) {
  const ghost = state.ghost;
  if (ghost.dead.includes(guardian) && ghost.sees[guardian] === carried) {
    return true;
  }
  const isCalled = state.callouts.some((callout) => {
    return callout.k === "ghost" && callout.h === carried && callout.a + CALLOUT_READ_MILLISECONDS <= time;
  });
  if (isCalled) {
    return true;
  }
  let emptyCount = 0;
  for (let pedestal = 0; pedestal < 6; pedestal += 1) {
    if (looksEmpty(ghost, pedestal)) {
      emptyCount += 1;
    }
  }
  return emptyCount === 1;
}

// A guardian picks up a Ghost lying in the hall. Returns false when that is not allowed.
export function carryGhost(state, guardian, target) {
  const ghost = state.ghost;
  if (!ghost.alive[guardian] || ghost.carrying[guardian] >= 0 || !isIndex(target, 6)) {
    return false;
  }
  const position = ghost.lying.indexOf(target);
  if (position < 0) {
    return false;
  }
  ghost.lying.splice(position, 1);
  ghost.carrying[guardian] = target;
  ghost.carryTarget[guardian] = -1;
  return true;
}

// A fallen guardian calls out which pedestal a Ghost goes on. One call each.
export function callGhost(state, guardian, target, pedestal, time) {
  const ghost = state.ghost;
  if (!ghost.dead.includes(guardian) || ghost.called[guardian] || !ghost.dead.includes(target) || target === guardian || !isIndex(pedestal, 6)) {
    return false;
  }
  ghost.called[guardian] = true;
  addCallout(state, { f: guardian, k: "ghost", h: target, p: pedestal, a: time });
  return true;
}

// What a Ghost bot does on its step: a fallen bot calls out the one statue it sees; a living bot
// carries the oldest called Ghost and puts it on the pedestal that was called. True when it acted.
export function ghostBotStep(state, guardian, time) {
  const ghost = state.ghost;
  // Anyone who fell calls out the statue they saw, even if they were revived before their turn to call.
  if (ghost.dead.includes(guardian) && !ghost.called[guardian]) {
    const seen = ghost.sees[guardian];
    return callGhost(state, guardian, seen, ghost.pedestalOf[seen], time);
  }
  if (!ghost.alive[guardian]) {
    return false;
  }
  if (ghost.carrying[guardian] < 0) {
    for (const callout of state.callouts) {
      if (callout.k === "ghost" && ghost.lying.includes(callout.h)) {
        carryGhost(state, guardian, callout.h);
        ghost.carryTarget[guardian] = callout.p;
        return true;
      }
    }
    return false;
  }
  const pedestal = ghost.carryTarget[guardian];
  if (pedestal >= 0 && looksEmpty(ghost, pedestal)) {
    return depositGhost(state, guardian, pedestal, time);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Doing a move
// ---------------------------------------------------------------------------

// Does one move on a state that is already up to date at `time`. Returns true
// when the move was legal (the state has changed), false when it was not (the
// state may be left half changed, so give this a copy). Every key an action may
// hold:  k kind, t time, g guardian, n index, s statue/room, h guardian,
// p pedestal, c callout text, v rules.
export function performAction(state, action, time) {
  const kind = action.k;
  if (kind === "go") {
    if (state.phase !== "intro") {
      return false;
    }
    if (action.v === undefined) {
      startRound(state, time, FIRST_RULES);
      return true;
    }
    if (action.v !== KNIGHT_RULES && action.v !== CURRENT_RULES) {
      return false;
    }
    startRound(state, time, action.v);
    return true;
  }
  if (kind === "w") {
    // Only moves time on: logged so a timer or a bot's win is written down when it happens.
    return true;
  }
  if (kind === "bot") {
    return performLeave(state, action, time);
  }
  if (!isLive(state)) {
    return false;
  }
  if (kind === "take" || kind === "send" || kind === "drop" || kind === "exit" || kind === "key") {
    return performInside(state, action, time);
  }
  if ((kind === "ogre" || kind === "kill") && state.rules !== FIRST_RULES && state.inside !== null && roomOf(state, action.g) >= 0) {
    return performInside(state, action, time);
  }
  if (kind === "kill" || kind === "ogre" || kind === "pick" || kind === "dis" || kind === "dump") {
    return performOutside(state, action);
  }
  if (kind === "carry" || kind === "dep" || kind === "call") {
    return performGhost(state, action, time);
  }
  return false;
}

// The co-op host's "a person left, a bot plays them now" move.
function performLeave(state, action, time) {
  if (state.phase === "done" || action.g !== state.humans[0] || !isIndex(action.h, 6)) {
    return false;
  }
  if (action.h === state.humans[0] || !state.humans.includes(action.h)) {
    return false;
  }
  state.humans = state.humans.filter((guardian) => {
    return guardian !== action.h;
  });
  if (isLive(state)) {
    scheduleOneBot(state, action.h, time);
  }
  return true;
}

// Moves inside the rooms: take, kill, ogre, send, drop (first rules only), exit, key.
function performInside(state, action, time) {
  const room = roomOf(state, action.g);
  const inside = state.inside;
  if (inside === null || room < 0 || state.phase !== "play") {
    return false;
  }
  const kind = action.k;
  if (kind === "key") {
    if (typeof action.c !== "string" || !/^[CST]{3}$/.test(action.c) || new Set(action.c).size !== 3) {
      return false;
    }
    addCallout(state, { f: action.g, k: "key", c: action.c, a: time });
    return true;
  }
  if (inside.exited[room]) {
    return false;
  }
  const hand = inside.hand[room];
  if (state.rules !== FIRST_RULES) {
    if (kind === "take") {
      return takeFromKnight(state, room, action.n);
    }
    if (kind === "kill") {
      return leaveShape(state, room, action.n);
    }
    if (kind === "ogre") {
      return beatInsideOgre(state, room, action.n);
    }
    if (kind === "drop") {
      return false;
    }
    if (kind === "send" && hand !== null && hand.length === 2) {
      // Two shapes in a statue go to nobody: they come back with the knights.
      if (!isIndex(action.s, 3)) {
        return false;
      }
      returnHand(state, room);
      inside.drops[room] += 1;
      return true;
    }
  }
  if (kind === "take") {
    if (!isIndex(action.n, inside.holdings[room].length) || (hand !== null && hand.length > 1)) {
      return false;
    }
    const taken = inside.holdings[room].splice(action.n, 1)[0];
    if (hand === null) {
      inside.hand[room] = taken.s;
    } else {
      inside.hand[room] = solidOf(hand, taken.s);
    }
    return true;
  }
  if (kind === "send") {
    if (hand === null || hand.length !== 1 || !isIndex(action.s, 3) || action.s === room || inside.exited[action.s]) {
      return false;
    }
    inside.hand[room] = null;
    inside.handFrom[room] = [];
    if (state.rules !== FIRST_RULES && hand === roundData(state).key[room]) {
      inside.given[room][action.s] = true;
    }
    deliver(state, room, action.s, hand, time);
    return true;
  }
  if (kind === "drop") {
    if (hand === null) {
      return false;
    }
    for (const letter of hand) {
      inside.holdings[room].push({ s: letter, o: room });
    }
    inside.hand[room] = null;
    inside.drops[room] += 1;
    return true;
  }
  // exit
  const block = exitBlockOf(state, room);
  if (block !== null) {
    // Waiting for the others isn't a mistake, so it costs nothing.
    if (block !== "waitPairs") {
      inside.blocked[room] += 1;
    }
    return true;
  }
  leaveRoom(state, room, time);
  return true;
}

// The next three knights come, with two fresh ogres to follow them.
function startNextWave(outside) {
  outside.ogreHits = 0;
  outside.ogres = filled(OGRES_PER_WAVE, true);
  outside.waveCount += 1;
  outside.knights = filled(KNIGHTS_PER_WAVE, true);
}

// Moves outside: kill, ogre, pick, dis, dump.
function performOutside(state, action) {
  const outside = state.outside;
  if (outside === null || (state.phase !== "play" && state.phase !== "eventA") || !isOutside(state, action.g)) {
    return false;
  }
  const kind = action.k;
  const hand = outside.hands[action.g];
  if (kind === "kill") {
    if (!isIndex(action.n, KNIGHTS_PER_WAVE) || !outside.knights[action.n]) {
      return false;
    }
    outside.knights[action.n] = false;
    outside.floor.push({ n: outside.waveCount * KNIGHTS_PER_WAVE + action.n, s: currentWave(state)[action.n] });
    return true;
  }
  if (kind === "ogre") {
    if (outside.knights.some(Boolean)) {
      return false;
    }
    if (action.n === undefined) {
      outside.ogreHits += 1;
      if (outside.ogreHits >= OLD_OGRE_HITS) {
        startNextWave(outside);
      }
      return true;
    }
    if (!isIndex(action.n, OGRES_PER_WAVE) || !outside.ogres[action.n]) {
      return false;
    }
    outside.ogres[action.n] = false;
    if (!outside.ogres.some(Boolean)) {
      startNextWave(outside);
    }
    return true;
  }
  if (kind === "pick") {
    const position = outside.floor.findIndex((item) => {
      return item.n === action.n;
    });
    if (position < 0 || (hand !== null && hand.length > 1)) {
      return false;
    }
    const item = outside.floor.splice(position, 1)[0];
    if (hand === null) {
      outside.hands[action.g] = item.s;
    } else {
      outside.hands[action.g] = solidOf(hand, item.s);
    }
    return true;
  }
  if (kind === "dump") {
    if (hand === null || hand.length !== 2) {
      return false;
    }
    outside.hands[action.g] = null;
    outside.dumps += 1;
    return true;
  }
  // dis: nobody outside can know which way to dissect before the key has been called.
  if (latestKey(state) === null) {
    return false;
  }
  if (hand === null || hand.length !== 1 || !isIndex(action.s, 3) || !outside.statues[action.s].includes(hand)) {
    return false;
  }
  if (outside.staged !== null && outside.staged.s === action.s) {
    return false;
  }
  outside.hands[action.g] = null;
  const hasSwapped = dissectHalf(state, action.s, hand);
  if (hasSwapped) {
    checkDissectWin(state);
  }
  return true;
}

// Moves in a Ghost event: carry, dep, call.
function performGhost(state, action, time) {
  if (state.ghost === null || (state.phase !== "eventA" && state.phase !== "eventB")) {
    return false;
  }
  if (action.k === "carry") {
    return carryGhost(state, action.g, action.h);
  }
  if (action.k === "dep") {
    const carried = state.ghost.carrying[action.g];
    if (carried >= 0 && !knowsGhostPedestal(state, action.g, carried, time)) {
      return false;
    }
    return depositGhost(state, action.g, action.p, time);
  }
  return callGhost(state, action.g, action.h, action.p, time);
}
