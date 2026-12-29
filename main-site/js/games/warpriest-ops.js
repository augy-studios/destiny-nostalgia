// The heart of Warpriest: how a game is set up from its seed, what the state
// holds, and every single thing that can happen in it (a plate stepped on, a
// Brand taken, the Oculus firing). warpriest-rules.js (time and move checks),
// warpriest-bots.js and warpriest-view.js (what a player sees) are built on
// this file. Everything here is pure: no DOM, no clock, no Math.random. Time
// only ever comes in as a number of milliseconds.
//
// THE RUN: four rounds. Each one goes clear -> read -> damage -> oculus -> break.
//   clear   shoot the two Wizards and the Knight on every side of the room
//   read    stand on the three plates in the order the monoliths glow
//   damage  shoot the Warpriest from inside the Brand's aura, and keep the Brand going
//   oculus  hide behind a monolith. It can be used once, and there are three
// The fourth round has nothing left to hide behind: he has to die in it. A team that splits
// up and uses its monoliths too fast gets that last stand a round or more early.
//
// FROM THE RAID (sources in the plan, raids/plans/warpriest.md)
//   - The middle plate sees the backs of the left and right monoliths, the left plate
//     only the right one, the right plate only the left one. Nobody can see the middle one.
//   - The middle plate is stood on first to read, then stepped off.
//   - Whoever steps on last gets the Brand. It lasts 20 seconds and kills its holder at zero.
//   - A Blightguard comes on a side where the Brand wasn't taken. It drops a Brand Claimer,
//     which lets another guardian take the Brand and start its time again, twice a round.
//     Whoever has the Claimer does the taking. The Brand's holder can't give it away.
//   - After that, or when the holder dies, the Oculus fires. A monolith is gone once
//     even one guardian has hidden behind it.
//   - Failing the reading too often, or taking too long over it, wipes the team.
// OUR OWN CHOICES: three guardians (one a plate) instead of six, every number of hits and
// points of health, how long clearing, reading, running and the Oculus take, that the third
// failed reading is the one that wipes, that a round's damage stops at a health gate, and
// that the third Brand ends without killing its holder.
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: names, and for each of the 4 rounds what was drawn for it:
//              homes (which side each guardian starts on), orders (a plate order for every
//              try), guardCoin (which of the two free sides the first Blightguard takes)
//   humans     guardian numbers (0 to 2) played by people; the rest are bots
//   isAway     per guardian: a person in a party who hasn't made a move for AWAY_MILLISECONDS.
//              A bot stands in for them until they make one
//   startedAt  when the first round started, or null
//   rules      which rules the run is played by: RULES_VERSION, or 1 for a run saved before the
//              Claimer always did the claiming. Those had a move in which a person had a bot take
//              the Brand from them. They play back as they were; no new run can use them
//   t          the last time (ms since the game began) the state was brought up to
//   phase      "intro" | "clear" | "read" | "damage" | "oculus" | "break" | "done"
//   round      0 to 3 (one more than the round he died in, once he is dead)
//   results    per round null | { o: "won"|"wipe", b: base score 0..1000, r: reason }
//   lastMoveAt per guardian, the time of their last move other than "w" and "bot" (or null)
//   lastShotAt, lastCallAt   the same for shots and callouts
//   endsAt     when the clear, read or oculus phase (or the break) runs out, or null
//   health     what is left of the Warpriest
//   spent      [left, middle, right]: whether that monolith is gone
//   guardians  per guardian { side, to, hideAt, arriveAt, plate, isAlive, hidden, hasClaimer }
//              side 0 left, 1 middle, 2 right; to/arriveAt while running (null when still);
//              hideAt the monolith they are running to hide behind (null for none);
//              plate null | "read" | "held"; hidden the monolith they are behind, or -1
//   foes       in the clear phase: 9 numbers, the hits left on each foe; side * 3 + place,
//              where places 0 and 1 are Wizards and 2 is the Knight
//   read       null | { attempt, fails, held: [sides in the order taken], isStarted, stageAt, openAt }
//   brand      null | { holder, endsAt, claims, from: the side it was won on, isClaimCalled: a bot
//              has said that it's about to take it }
//   guard      null | { side, hits }      the Blightguard
//   guardAt    when the next Blightguard comes, or null
//   dropAt     when a person who carries a Brand Claimer without using it drops it, or null
//   guardSides the sides the two Blightguards of this round take, in order
//   floor      the side a dropped Brand Claimer lies on, or null
//   isBotsTurn whether the bots go for the Brand Claimer now in the room without leaving it to a person any
//              longer: a bot has set off already, or a person carried it about until it fell down
//   faults     the round's mistakes: { fails, burnt, caught, wasted }
//   calls      [{ f: from guardian, n: what was called, a: time, s: plates held at the time }]
//   news       [{ c: code, a: time, g: guardian or null, s: side or null }], and for brandTaken and
//              claimSoon also f: the guardian the Brand is taken from
//   botAt, botSteps   per guardian: when its next bot step is due, and how many it took

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { BOT_NAMES } from "./verity-looks.js";

// The version of the rules a new run is played by. The "go" move carries it. Raise it when the
// setup, the legal moves, the timing or the scoring change.
export const RULES_VERSION = 2;

export const GUARDIAN_COUNT = 3;
export const SIDE_COUNT = 3;
export const ROUND_COUNT = 4;
export const LEFT = 0;
export const MIDDLE = 1;
export const RIGHT = 2;
export const SIDE_NAMES = ["left", "middle", "right"];

// What a callout can say: a side, or one of these.
export const CALL_NOTHING_LIT = 3;
export const CALL_TEN_SECONDS = 4;
export const CALL_FIVE_SECONDS = 5;

export const BRAND_MILLISECONDS = 20000;
export const CLAIMS_PER_ROUND = 2;
export const GUARD_DELAY_MILLISECONDS = 1000;
// How long a person can carry a Brand Claimer without using it. Then it's on the floor again, so that somebody who has
// wandered off with it doesn't cost the team the run.
export const CARRY_MILLISECONDS = 8000;
// A reading that fails this many times in a round wipes the team.
export const MAX_READING_FAILS = 3;
export const FAIL_PAUSE_MILLISECONDS = 1500;
// In a party, a bot stands in for somebody who has done nothing for this long, so that they don't cost the team the run.
export const AWAY_MILLISECONDS = 15000;
export const CLEAR_MILLISECONDS = 45000;
export const BREAK_MILLISECONDS = 4000;
// Per round: less time to read, tougher enemies, more health to take off and a quicker Oculus.
export const READ_MILLISECONDS = [40000, 34000, 28000, 22000];
// The third round can leave only the monolith right across the room (a 3.6 second run), so it
// has as much time as the second. That leaves over three seconds to see it and set off.
export const OCULUS_MILLISECONDS = [7500, 7000, 7000, 6000];
export const WIZARD_HITS = [1, 1, 2, 2];
export const KNIGHT_HITS = [3, 3, 4, 5];
export const GUARD_HITS = [3, 3, 3, 4];
export const ROUND_HEALTH = [1500, 1600, 1700, 1800];
export const FULL_HEALTH = 6600;
export const PLAYER_BOSS_HIT = 30;
export const BOT_BOSS_HIT = 24;

// Running: to your own side's monolith, one side over, and right across the room.
export const RUN_MILLISECONDS = [1200, 2400, 3600];

// The least time between one guardian's moves, shots at a foe, shots at the boss and callouts.
export const MIN_ACTION_GAP_MILLISECONDS = 60;
export const FOE_SHOT_MILLISECONDS = 220;
export const BOSS_SHOT_MILLISECONDS = 700;
export const CALL_GAP_MILLISECONDS = 400;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;

const MAX_CALLS = 8;
const MAX_NEWS = 8;
const FOES_PER_SIDE = 3;
const KNIGHT_PLACE = 2;

// What mistakes take off a round's 1000. A round that was got through is worth at least 250.
export const FAIL_COST = 150;
export const BURNT_COST = 250;
export const CAUGHT_COST = 250;
export const WASTED_COST = 100;
export const SHORT_COST = 300;
export const LOWEST_BASE = 250;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// True for a whole number from 0 up to (not including) the limit.
export function isIndex(value, limit) {
  return Number.isInteger(value) && value >= 0 && value < limit;
}

// A list of `count` copies of one plain value.
function filled(count, value) {
  return new Array(count).fill(value);
}

// A made-up looking whole number from 0 to range that depends only on what it is
// given: the bots' timing wobble. It never draws from the game's random source.
export function jitter(state, guardian, range) {
  const text = `${state.fixed.botSeed}:${state.round}:${guardian}:${state.botSteps[guardian]}`;
  return hashString(text) % (range + 1);
}

// A deep copy of a state's changing parts; the fixed part is shared, not copied.
export function cloneState(state) {
  const { fixed, ...changing } = state;
  const copy = JSON.parse(JSON.stringify(changing));
  copy.fixed = fixed;
  return copy;
}

// What was drawn for the round the state is in (the last round once the run is won).
export function roundData(state) {
  return state.fixed.rounds[Math.min(state.round, ROUND_COUNT - 1)];
}

// True when the guardian is played by a person.
export function isHuman(state, guardian) {
  return state.humans.includes(guardian);
}

// True when a person plays the guardian and is there: no bot stands in for them.
export function isPresent(state, guardian) {
  return isHuman(state, guardian) && !state.isAway[guardian];
}

// True when at least one person is there.
export function isAnyonePresent(state) {
  return state.humans.some((guardian) => {
    return isPresent(state, guardian);
  });
}

// True while a round is being played, or while the short break before the next one runs.
export function isLive(state) {
  return state.phase !== "intro" && state.phase !== "done";
}

// Whether a guardian is running somewhere.
export function isRunning(state, guardian) {
  return state.guardians[guardian].arriveAt !== null;
}

// The health the Warpriest can't drop below in this round.
export function healthGate(round) {
  let gate = FULL_HEALTH;
  for (let index = 0; index <= round; index += 1) {
    gate -= ROUND_HEALTH[index];
  }
  return gate;
}

// The health a round's damage stops at now. With no monolith left it's the last stand,
// whichever round it is, so nothing stops it and he can be killed there and then.
export function damageGate(state) {
  if (monolithsLeft(state).length === 0) {
    return 0;
  }
  return healthGate(state.round);
}

// Whether the Warpriest is dead.
export function isDefeated(state) {
  return state.health === 0;
}

// The plate order of the reading being tried. Hidden: it must never reach a view.
export function currentOrder(state) {
  return roundData(state).orders[state.read.attempt];
}

// The side whose monolith glows now. Hidden: only visibleGlows may pass on what of it can be seen.
function glowingSide(state) {
  return currentOrder(state)[state.read.held.length];
}

// What a guardian on a plate sees: [{ side, isLit }] for each monolith whose back shows from
// there, or null for a guardian who isn't on a plate or when nothing is being read.
export function visibleGlows(state, guardian) {
  if (state.phase !== "read" || state.guardians[guardian].plate === null || state.t < state.read.openAt) {
    return null;
  }
  const seenFrom = [[RIGHT], [LEFT, RIGHT], [LEFT]];
  const glowing = glowingSide(state);
  return seenFrom[state.guardians[guardian].side].map((side) => {
    return { side, isLit: side === glowing };
  });
}

// Which monoliths can still be hidden behind.
export function monolithsLeft(state) {
  return [LEFT, MIDDLE, RIGHT].filter((side) => {
    return !state.spent[side];
  });
}

// Tells everybody that something happened (the screen turns the code into words and a sound).
function addNews(state, code, time, guardian = null, side = null) {
  state.news.push({ c: code, a: time, g: guardian, s: side });
  state.news = state.news.slice(-MAX_NEWS);
}

// Books a bot's next step, `base` milliseconds from now plus a wobble of up to `range`.
export function scheduleBot(state, guardian, time, base, range) {
  state.botAt[guardian] = time + base + jitter(state, guardian, range);
  state.botSteps[guardian] += 1;
}

// Wakes every bot for a new phase.
function wakeBots(state, time, base) {
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    if (!isPresent(state, guardian)) {
      scheduleBot(state, guardian, time, base, 400);
    }
  }
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Draws everything random for one round, always in the same order.
function drawRound(random, round, humanCount) {
  let homes = shuffle([LEFT, MIDDLE, RIGHT], random);
  // Alone, the first round always starts you in the middle, where the reading starts.
  if (humanCount === 1 && round === 0) {
    const other = homes.filter((side) => {
      return side !== MIDDLE;
    });
    homes = [MIDDLE, ...other];
  }
  const orders = [];
  for (let attempt = 0; attempt < MAX_READING_FAILS; attempt += 1) {
    orders.push(shuffle([LEFT, MIDDLE, RIGHT], random));
  }
  return { homes, orders, guardCoin: randomInteger(random, 2) };
}

// The context a game was given, cleaned: { h: how many people, n: their names }.
function readContext(context) {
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
  humanCount = Math.max(1, Math.min(GUARDIAN_COUNT, humanCount));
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

// A guardian standing on a side of the room with nothing in their hands.
function standingGuardian(side) {
  return { side, to: null, hideAt: null, arriveAt: null, plate: null, isAlive: true, hidden: -1, hasClaimer: false };
}

// The engine's setup(seed, context, random): the state a run starts in.
export function setup(seed, context, random) {
  const { humanCount, names } = readContext(context);
  const botNames = shuffle(BOT_NAMES, random);
  const botSeed = random();
  const rounds = [];
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    rounds.push(drawRound(random, round, humanCount));
  }
  const humans = [];
  const guardianNames = [];
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    if (guardian < humanCount) {
      humans.push(guardian);
      guardianNames.push(names[guardian]);
    } else {
      guardianNames.push(botNames[guardian]);
    }
  }
  return {
    fixed: { humanCount, botSeed, names: guardianNames, rounds },
    humans,
    isAway: filled(GUARDIAN_COUNT, false),
    startedAt: null,
    rules: RULES_VERSION,
    t: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    lastMoveAt: filled(GUARDIAN_COUNT, null),
    lastShotAt: filled(GUARDIAN_COUNT, null),
    lastCallAt: filled(GUARDIAN_COUNT, null),
    endsAt: null,
    health: FULL_HEALTH,
    spent: [false, false, false],
    guardians: rounds[0].homes.map(standingGuardian),
    foes: null,
    read: null,
    brand: null,
    guard: null,
    guardAt: null,
    dropAt: null,
    guardSides: null,
    floor: null,
    isBotsTurn: false,
    faults: { fails: 0, burnt: 0, caught: 0, wasted: 0 },
    calls: [],
    news: [],
    botAt: filled(GUARDIAN_COUNT, null),
    botSteps: filled(GUARDIAN_COUNT, 0),
  };
}

// ---------------------------------------------------------------------------
// Phases
// ---------------------------------------------------------------------------

// Starts the round the state is in: everybody on their own side, enemies up.
export function startRound(state, time) {
  const foes = [];
  for (let side = 0; side < SIDE_COUNT; side += 1) {
    foes.push(WIZARD_HITS[state.round], WIZARD_HITS[state.round], KNIGHT_HITS[state.round]);
  }
  state.phase = "clear";
  state.guardians = roundData(state).homes.map(standingGuardian);
  state.foes = foes;
  state.endsAt = time + CLEAR_MILLISECONDS;
  state.calls = [];
  addNews(state, "roundStarted", time);
  wakeBots(state, time, 1300);
}

// The Knights are down: the monoliths start to glow.
function startReading(state, time) {
  state.phase = "read";
  state.foes = null;
  state.read = { attempt: 0, fails: 0, held: [], isStarted: false, stageAt: time, openAt: time };
  state.endsAt = time + READ_MILLISECONDS[state.round];
  state.calls = [];
  addNews(state, "readingOpen", time);
  wakeBots(state, time, 900);
}

// All three plates are held: the last guardian gets the Brand and he can be hurt.
function startDamage(state, guardian, time) {
  const side = state.guardians[guardian].side;
  for (const member of state.guardians) {
    member.plate = null;
  }
  const freeSides = [LEFT, MIDDLE, RIGHT].filter((candidate) => {
    return candidate !== side;
  });
  if (roundData(state).guardCoin === 1) {
    freeSides.reverse();
  }
  state.phase = "damage";
  state.read = null;
  state.endsAt = null;
  state.brand = { holder: guardian, endsAt: time + BRAND_MILLISECONDS, claims: 0, from: side, isClaimCalled: false };
  state.guardSides = freeSides;
  state.guardAt = time + GUARD_DELAY_MILLISECONDS;
  state.calls = [];
  addNews(state, "worthy", time, guardian, side);
  wakeBots(state, time, 700);
}

// The Warpriest calls upon the Oculus: the Brand is gone and everybody has to hide.
function startOculus(state, time) {
  state.phase = "oculus";
  state.brand = null;
  state.guard = null;
  state.guardAt = null;
  state.dropAt = null;
  state.floor = null;
  state.isBotsTurn = false;
  for (const member of state.guardians) {
    member.hasClaimer = false;
  }
  state.endsAt = time + OCULUS_MILLISECONDS[state.round];
  addNews(state, "oculus", time);
  wakeBots(state, time, 500);
}

// The Brand's time is up. The first two times that kills its holder. After two claims
// it just ends, because the Oculus was coming anyway.
export function endBrand(state, time) {
  if (state.brand.claims < CLAIMS_PER_ROUND) {
    const holder = state.brand.holder;
    state.guardians[holder].isAlive = false;
    state.guardians[holder].to = null;
    state.guardians[holder].arriveAt = null;
    state.faults.burnt += 1;
    addNews(state, "brandBurnt", time, holder);
    if (!hasSurvivor(state)) {
      wipe(state, "brand", time);
      return;
    }
  }
  startOculus(state, time);
}

// Whether anybody who matters is still standing: a person, or a bot when only bots play.
function hasSurvivor(state) {
  return state.guardians.some((member, guardian) => {
    return member.isAlive && (state.humans.length === 0 || isHuman(state, guardian));
  });
}

// The round's score, 0 to 1000, from its mistakes and the health that should have gone.
function baseScore(state) {
  const faults = state.faults;
  const missing = Math.max(0, state.health - healthGate(state.round));
  const missingShare = Math.min(1, missing / ROUND_HEALTH[state.round]);
  const cost = FAIL_COST * faults.fails + BURNT_COST * faults.burnt + CAUGHT_COST * faults.caught
    + WASTED_COST * faults.wasted + Math.round(SHORT_COST * missingShare);
  return Math.max(LOWEST_BASE, 1000 - cost);
}

// Clears what only exists while a round is being played.
function clearRound(state) {
  state.foes = null;
  state.read = null;
  state.brand = null;
  state.guard = null;
  state.guardAt = null;
  state.dropAt = null;
  state.guardSides = null;
  state.floor = null;
  state.isBotsTurn = false;
  state.endsAt = null;
  state.calls = [];
  state.botAt = filled(GUARDIAN_COUNT, null);
  state.faults = { fails: 0, burnt: 0, caught: 0, wasted: 0 };
}

// The round is got through: scores it, then takes a short break, or ends the run if he is
// dead. Rounds after an early kill are never played and score nothing.
function winRound(state, time) {
  state.results[state.round] = { o: "won", b: baseScore(state), r: "won" };
  clearRound(state);
  state.round += 1;
  if (isDefeated(state)) {
    state.phase = "done";
    addNews(state, "defeated", time);
    return;
  }
  state.phase = "break";
  state.guardians = roundData(state).homes.map(standingGuardian);
  state.endsAt = time + BREAK_MILLISECONDS;
  addNews(state, "survived", time);
}

// The team is wiped: the round is worth nothing and the run is over. reason is
// "slowClear", "slowRead", "badRead", "brand", "oculus" or "lastStand".
function wipe(state, reason, time) {
  state.results[state.round] = { o: "wipe", b: 0, r: reason };
  clearRound(state);
  state.phase = "done";
  addNews(state, "wiped", time);
}

// The Oculus fires: whoever isn't behind a monolith dies, and every monolith that hid
// somebody is gone.
function fireOculus(state, time) {
  const used = [];
  state.guardians.forEach((member, guardian) => {
    if (!member.isAlive) {
      return;
    }
    if (member.hidden >= 0 && member.arriveAt === null) {
      if (!used.includes(member.hidden)) {
        used.push(member.hidden);
      }
      return;
    }
    member.isAlive = false;
    if (isHuman(state, guardian)) {
      state.faults.caught += 1;
    }
  });
  const hadNoCover = monolithsLeft(state).length === 0;
  for (const side of used) {
    state.spent[side] = true;
  }
  state.faults.wasted += Math.max(0, used.length - 1);
  if (hasSurvivor(state)) {
    winRound(state, time);
  } else if (hadNoCover) {
    wipe(state, "lastStand", time);
  } else {
    wipe(state, "oculus", time);
  }
}

// The phase's own time is up.
export function endPhase(state, time) {
  if (state.phase === "clear") {
    wipe(state, "slowClear", time);
  } else if (state.phase === "read") {
    wipe(state, "slowRead", time);
  } else if (state.phase === "oculus") {
    fireOculus(state, time);
  } else if (state.phase === "break") {
    startRound(state, time);
  }
}

// The next Blightguard of the round comes in.
export function spawnGuard(state, time) {
  const side = state.guardSides[state.brand.claims];
  state.guardAt = null;
  state.dropAt = null;
  state.guard = { side, hits: GUARD_HITS[state.round] };
  state.isBotsTurn = false;
  addNews(state, "guard", time, null, side);
}

// A guardian who was running gets where they were going.
export function arrive(state, guardian) {
  const member = state.guardians[guardian];
  member.side = member.to;
  member.to = null;
  member.arriveAt = null;
  if (member.hideAt !== null) {
    member.hidden = member.hideAt;
    member.hideAt = null;
  }
}

// ---------------------------------------------------------------------------
// What a guardian can do. Each function returns whether it was allowed, and
// changes the state only when it was. Bots go through the same functions.
// ---------------------------------------------------------------------------

// Whether the guardian is alive and standing still.
function canAct(state, guardian) {
  return state.guardians[guardian].isAlive && !isRunning(state, guardian);
}

// Shoots one foe in the clear phase. Any foe can be shot from any side.
export function shootFoe(state, guardian, foe, time) {
  if (state.phase !== "clear" || !isIndex(foe, SIDE_COUNT * FOES_PER_SIDE) || state.foes[foe] === 0) {
    return false;
  }
  state.foes[foe] -= 1;
  state.lastShotAt[guardian] = time;
  const isAnyoneUp = state.foes.some((hits) => {
    return hits > 0;
  });
  if (!isAnyoneUp) {
    startReading(state, time);
  }
  return true;
}

// Why this guardian can't step on their plate now, or null when they can. The screen writes
// a friendly line for each code. It never says whether the plate is the right one.
export function plateBlockOf(state, guardian) {
  if (state.phase !== "read") {
    return "notNow";
  }
  const member = state.guardians[guardian];
  if (state.t < state.read.openAt) {
    return "wait";
  }
  if (member.plate !== null) {
    return "alreadyOn";
  }
  if (!state.read.isStarted && member.side !== MIDDLE) {
    return "middleFirst";
  }
  const isReaderOn = state.guardians.some((other) => {
    return other.plate === "read";
  });
  if (isReaderOn) {
    return "readerOn";
  }
  return null;
}

// Steps on the plate of the guardian's own side. The first step on the middle plate only
// reads. After that a step counts: right and the plate is held, wrong and the reading fails.
export function stepOn(state, guardian, time) {
  if (plateBlockOf(state, guardian) !== null) {
    return false;
  }
  const read = state.read;
  const member = state.guardians[guardian];
  if (!read.isStarted) {
    read.isStarted = true;
    member.plate = "read";
    addNews(state, "sequenceStarted", time, guardian, MIDDLE);
    return true;
  }
  if (member.side !== glowingSide(state)) {
    failReading(state, guardian, time);
    return true;
  }
  member.plate = "held";
  read.held.push(member.side);
  read.stageAt = time;
  addNews(state, "plateHeld", time, guardian, member.side);
  if (read.held.length === SIDE_COUNT) {
    startDamage(state, guardian, time);
  }
  return true;
}

// The wrong plate: everybody is off their plates and a new order begins. The third one wipes.
function failReading(state, guardian, time) {
  const read = state.read;
  read.fails += 1;
  state.faults.fails += 1;
  addNews(state, "readingFailed", time, guardian, state.guardians[guardian].side);
  if (read.fails >= MAX_READING_FAILS) {
    wipe(state, "badRead", time);
    return;
  }
  for (const member of state.guardians) {
    member.plate = null;
  }
  read.attempt += 1;
  read.held = [];
  read.isStarted = false;
  read.stageAt = time;
  read.openAt = time + FAIL_PAUSE_MILLISECONDS;
  state.calls = [];
  wakeBots(state, read.openAt, 900);
}

// Steps off the middle plate after reading. A plate that is held can't be left.
export function stepOff(state, guardian) {
  if (state.phase !== "read" || state.guardians[guardian].plate !== "read") {
    return false;
  }
  state.guardians[guardian].plate = null;
  return true;
}

// Calls something out to the team: a side that is lit (or to hide at), "nothing lit", or the
// Brand's countdown, which only its holder can see and so call.
export function callOut(state, guardian, words, time) {
  if (!isIndex(words, CALL_FIVE_SECONDS + 1)) {
    return false;
  }
  if (words >= CALL_TEN_SECONDS) {
    if (state.phase !== "damage" || state.brand.holder !== guardian) {
      return false;
    }
  } else if (words === CALL_NOTHING_LIT) {
    if (state.phase !== "read") {
      return false;
    }
  } else if (state.phase !== "read" && state.phase !== "oculus") {
    return false;
  }
  let heldCount = 0;
  if (state.read !== null) {
    heldCount = state.read.held.length;
  }
  state.calls.push({ f: guardian, n: words, a: time, s: heldCount });
  state.calls = state.calls.slice(-MAX_CALLS);
  state.lastCallAt[guardian] = time;
  return true;
}

// Sets off for another side of the room, in the damage phase.
export function runTo(state, guardian, side, time) {
  const member = state.guardians[guardian];
  if (state.phase !== "damage" || !canAct(state, guardian) || !isIndex(side, SIDE_COUNT) || side === member.side) {
    return false;
  }
  member.to = side;
  member.arriveAt = time + RUN_MILLISECONDS[Math.abs(side - member.side)];
  return true;
}

// Whether a guardian stands inside the Brand's aura (the holder always does).
export function isInAura(state, guardian) {
  if (state.brand === null || !canAct(state, guardian)) {
    return false;
  }
  if (guardian === state.brand.holder) {
    return true;
  }
  return !isRunning(state, state.brand.holder) && state.guardians[guardian].side === state.guardians[state.brand.holder].side;
}

// Shoots the Warpriest from inside the aura. At the round's health gate he calls the
// Oculus; with nothing left he is dead and the run is won.
export function shootBoss(state, guardian, damage, time) {
  if (state.phase !== "damage" || !isInAura(state, guardian)) {
    return false;
  }
  const gate = damageGate(state);
  state.health = Math.max(gate, state.health - damage);
  state.lastShotAt[guardian] = time;
  if (isDefeated(state)) {
    winRound(state, time);
  } else if (state.health === gate) {
    startOculus(state, time);
  }
  return true;
}

// Shoots the Blightguard, from its own side of the room. It drops a Brand Claimer.
export function shootGuard(state, guardian, time) {
  if (state.phase !== "damage" || state.guard === null || !canAct(state, guardian)) {
    return false;
  }
  if (state.guardians[guardian].side !== state.guard.side) {
    return false;
  }
  state.guard.hits -= 1;
  state.lastShotAt[guardian] = time;
  if (state.guard.hits === 0) {
    state.floor = state.guard.side;
    addNews(state, "claimerDropped", time, guardian, state.floor);
    state.guard = null;
  }
  return true;
}

// Picks up the Brand Claimer. The guardian with the Brand can't use one, so they can't take it.
export function grabClaimer(state, guardian, time) {
  if (state.phase !== "damage" || state.floor === null || !canAct(state, guardian)) {
    return false;
  }
  if (state.guardians[guardian].side !== state.floor || state.brand.holder === guardian) {
    return false;
  }
  state.guardians[guardian].hasClaimer = true;
  state.floor = null;
  state.isBotsTurn = false;
  state.dropAt = null;
  if (isPresent(state, guardian)) {
    state.dropAt = time + CARRY_MILLISECONDS;
  }
  addNews(state, "claimerTaken", time, guardian);
  return true;
}

// Somebody has carried the Brand Claimer about for too long: it falls down where they are, or where they are running to.
export function dropClaimer(state, time) {
  state.dropAt = null;
  const guardian = state.guardians.findIndex((member) => {
    return member.hasClaimer;
  });
  if (guardian < 0) {
    return;
  }
  const member = state.guardians[guardian];
  member.hasClaimer = false;
  state.floor = member.side;
  if (member.to !== null) {
    state.floor = member.to;
  }
  state.isBotsTurn = true;
  addNews(state, "claimerDropped", time, guardian, state.floor);
}

// Whether the guardian with the Brand Claimer is next to the one with the Brand.
export function canTakeBrand(state, guardian) {
  return state.phase === "damage" && state.guardians[guardian].hasClaimer && isInAura(state, guardian);
}

// Takes the Brand with the Brand Claimer: its time starts again on this guardian.
export function takeBrand(state, guardian, time) {
  if (!canTakeBrand(state, guardian)) {
    return false;
  }
  const holderBefore = state.brand.holder;
  state.guardians[guardian].hasClaimer = false;
  state.dropAt = null;
  state.brand.holder = guardian;
  state.brand.isClaimCalled = false;
  state.brand.claims += 1;
  state.brand.endsAt = time + BRAND_MILLISECONDS;
  state.calls = [];
  if (state.brand.claims < CLAIMS_PER_ROUND) {
    state.guardAt = time + GUARD_DELAY_MILLISECONDS;
  }
  addNews(state, "brandTaken", time, guardian);
  state.news[state.news.length - 1].f = holderBefore;
  return true;
}

// A bot with the Brand Claimer says that it's about to take the Brand, once for each Brand, so
// that nobody is caught out by it and its holder knows to stay where they are.
export function callClaim(state, guardian, time) {
  if (state.brand.isClaimCalled || !canTakeBrand(state, guardian)) {
    return false;
  }
  state.brand.isClaimCalled = true;
  addNews(state, "claimSoon", time, guardian);
  state.news[state.news.length - 1].f = state.brand.holder;
  return true;
}

// Only for runs saved under rules version 1: the bot that stands by the Brand's holder with a Brand
// Claimer, waiting for the word, or -1.
function waitingClaimer(state) {
  return state.guardians.findIndex((member, guardian) => {
    return !isPresent(state, guardian) && canTakeBrand(state, guardian);
  });
}

// Only for runs saved under rules version 1: the holder has the bot next to them take the Brand.
export function letBotTakeBrand(state, guardian, time) {
  if (state.rules !== 1 || state.phase !== "damage" || state.brand.holder !== guardian) {
    return false;
  }
  const claimer = waitingClaimer(state);
  if (claimer < 0) {
    return false;
  }
  return takeBrand(state, claimer, time);
}

// Runs to hide behind a monolith that still stands, while the Oculus charges. Somebody
// still running gets to where they were going first.
export function hide(state, guardian, side, time) {
  const member = state.guardians[guardian];
  if (state.phase !== "oculus" || !member.isAlive || !isIndex(side, SIDE_COUNT) || state.spent[side]) {
    return false;
  }
  if (member.hideAt === side || (member.hidden === side && member.arriveAt === null)) {
    return false;
  }
  let from = member.side;
  let leavesAt = time;
  if (member.arriveAt !== null) {
    from = member.to;
    leavesAt = member.arriveAt;
  }
  member.side = from;
  member.hidden = -1;
  member.to = side;
  member.hideAt = side;
  member.arriveAt = leavesAt + RUN_MILLISECONDS[Math.abs(side - from)];
  return true;
}

// Whether the guardian read from the middle plate and stepped off, but nothing has been
// called or held since. If they leave now, what they saw is lost.
function hasUntoldReading(state, guardian) {
  if (state.phase !== "read" || !state.read.isStarted || state.read.held.length > 0 || state.calls.length > 0) {
    return false;
  }
  const member = state.guardians[guardian];
  return member.side === MIDDLE && member.plate === null;
}

// Gives a guardian to a bot. If the person took an untold reading with them, the middle plate can be read again.
function startBot(state, guardian, time) {
  if (hasUntoldReading(state, guardian)) {
    state.read.isStarted = false;
  }
  // A bot uses the Brand Claimer it finds in its hands by itself.
  if (state.guardians[guardian].hasClaimer) {
    state.dropAt = null;
  }
  if (isLive(state)) {
    scheduleBot(state, guardian, time, 900, 400);
  }
}

// When a bot will stand in for the person who plays this guardian, or null when nobody has to. The last person who is
// there always keeps their own guardian, so bots never play a party's run for nobody.
export function awayAt(state, guardian) {
  const isAnotherPresent = state.humans.some((human) => {
    return human !== guardian && isPresent(state, human);
  });
  if (state.startedAt === null || !isPresent(state, guardian) || !isAnotherPresent) {
    return null;
  }
  let actedAt = state.startedAt;
  if (state.lastMoveAt[guardian] !== null) {
    actedAt = Math.max(actedAt, state.lastMoveAt[guardian]);
  }
  return actedAt + AWAY_MILLISECONDS;
}

// Somebody has done nothing for too long: a bot stands in for them, in the next rounds too.
export function markAway(state, guardian, time) {
  state.isAway[guardian] = true;
  startBot(state, guardian, time);
}

// Somebody who was away makes a move, so their guardian is theirs again.
export function comeBack(state, guardian, time) {
  if (!state.isAway[guardian]) {
    return;
  }
  state.isAway[guardian] = false;
  state.botAt[guardian] = null;
  if (state.guardians[guardian].hasClaimer) {
    state.dropAt = time + CARRY_MILLISECONDS;
  }
}

// A person left the party: a bot plays their guardian from now on.
export function handToBot(state, guardian, time) {
  if (!isHuman(state, guardian) || state.humans.length === 1) {
    return false;
  }
  state.humans = state.humans.filter((human) => {
    return human !== guardian;
  });
  state.isAway[guardian] = false;
  startBot(state, guardian, time);
  return true;
}

// Whether a foe is a Knight (the big one) or a Wizard.
export function isKnight(foe) {
  return foe % FOES_PER_SIDE === KNIGHT_PLACE;
}
