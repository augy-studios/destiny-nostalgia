// The heart of The Vault: how a game is set up from its seed, what the state
// holds, and every single thing that can happen in it (a walk, a shot, an essence
// picked up, a plate cleansed, a knight's stab). the-vault-rules.js (time and move
// checks), the-vault-bots.js and the-vault-view.js (what a player sees) are built
// on this file. Everything here is pure: no DOM, no clock, no Math.random. Time
// only ever comes in as a number of milliseconds.
//
// THE ROOM
// Everything happens at three places, numbered as plates and rooms alike:
//   0 Stairs, 1 Trees, 2 Rocks
// A guardian stands at one of them or walks between two. From a place they see its
// plate, its room's doorway behind them and its side of the lock machine; the
// machine hides the rest, so other places are only known from the radar.
//
// ONE ROUND (three make a run)
//   read     the three plates' symbols say which essence each plate needs
//   Eye      an Eye of Riven comes to the open doorway and drops Taken Essence
//   runner   whoever picks it up learns if it is Penumbra or Antumbra, that room
//            seals, the next one opens, and 1, then 2, then 3 knights set off
//   cleanse  the runner takes it to a plate that needs it; three cleanses win the round
// The team wipes when the timer runs out or a knight holds its sword in a plate.
//
// WHAT COMES FROM THE RAID AND WHAT IS OURS
// From the raid's guides: 3:00 a round, left is Penumbra and right is Antumbra,
// two and one, 1, 2 and 3 knights by pickup, rooms opening one way round, a runner
// who cleansed sitting out until the next round (teams only here; alone it would
// be impossible), a wrong plate killing the runner and anyone beside them, essence that
// stacks to x10 and kills, essence lying on the ground for 45 seconds. (The last two
// are from the guides' part about Morgeth, who drops the same essence.)
// Our own: every other number below, and the Eye coming out to the doorway (teams do
// push it there with Tractor Cannon) so nobody needs the side rooms and tunnels.
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: { isTeam, seatCount, names, botSeed, rounds }, each
//              round { locks, needs, firstRoom, roomStep, picks, knightRooms }
//   humans     the seats played by people; the rest are bots
//   t          the last time the state was brought up to
//   phase      "intro" | "play" | "done"; phaseAt is when it began
//   round      0 to 2 (3 once all three are won)
//   results    per round null | { o: "won"|"wipe", b: base score, r: "timer"|"stab"|null,
//              x: wrong cleanses, l: essences lost, s: stabs stopped, c: plates cleansed }
//   lastMoveAt per seat, the time of their last move (or null)
//   startedAt, endsAt   the round's clock
//   guardians  per seat { at, to, arriveAt, backAt, kind, pickedAt, hasCleansed, hasDropped, seen, lastShotAt }
//   eyeDueAt, eye { room, hits, upAt }, essence { room, goneAt, kind } (kind is null until somebody
//              has held it), roomTurn (doorways opened so far)
//   pickups, knights [{ id, room, hits, spawnAt, arriveAt, wipeAt, hasStabbed }], nextKnightId
//   cleansed, marks, blown (per plate; blown is the essence that blew up there, or null)
//   calls [{ f: seat, p: their plate, n: symbol, a: time }]
//   wrongCount, lostCount, stabCount
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { ANTUMBRA, drawLock, PENUMBRA, SYMBOL_COUNT } from "./the-vault-symbols.js";

export const PLACE_NAMES = ["Stairs", "Trees", "Rocks"];
export const PLACE_COUNT = 3;
export const ROUND_COUNT = 3;
export const MAX_PLAYERS = 3;

export const ROUND_MILLISECONDS = 180000;
// The wait between rounds: a player may start the next after the first, it starts itself after the second.
export const BREAK_MILLISECONDS = 1500;
export const AUTO_START_MILLISECONDS = 7000;
export const WALK_MILLISECONDS = 3500;
export const DOWN_MILLISECONDS = 6000;
// The first Eye: this long after a lone player has read all three plates, or into a team's round.
export const FIRST_EYE_SOLO_MILLISECONDS = 2000;
export const FIRST_EYE_TEAM_MILLISECONDS = 12000;
export const NEXT_EYE_MILLISECONDS = 4000;
export const ESSENCE_GROUND_MILLISECONDS = 45000;
// In a team, how long an essence must lie there before guardians who sit out may take it.
export const SIT_OUT_MILLISECONDS = 20000;
// In a team, a person who holds an essence and makes no move for this long drops it, so somebody
// who has walked away from their screen can't keep it from the others (ours).
export const IDLE_DROP_MILLISECONDS = 20000;
export const ESSENCE_STACKS = 10;
// Per round: how long each stack of a carried essence takes, how long a knight walks,
// and how long its sword must stay in the plate.
export const STACK_MILLISECONDS = [5000, 4500, 4000];
export const KNIGHT_WALK_MILLISECONDS = [30000, 27000, 24000];
export const STAB_MILLISECONDS = [8000, 7000, 6000];
export const KNIGHT_GAP_MILLISECONDS = 2500;
export const MOST_KNIGHTS = 3;
// Hits to beat an Eye or a knight: alone, and in a team.
export const EYE_HITS = { solo: 6, team: 9 };
export const KNIGHT_HITS = { solo: 4, team: 6 };
export const MIN_SHOT_GAP_MILLISECONDS = 250;
export const MIN_ACTION_GAP_MILLISECONDS = 60;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;
export const MAX_CALLS = 12;

// The score of a won round: 1000, less these, never under the floor. A wiped round
// is worth a little for each plate cleansed.
export const WRONG_COST = 400;
export const LOST_COST = 100;
export const STAB_COST = 50;
export const WON_FLOOR = 250;
export const WIPED_PLATE_POINTS = 100;

const BOT_NAMES = ["Petra", "Kalli", "Sedia", "Techeun", "Paladin", "Corsair"];
// More random picks than one round's three minutes can use up; they go round again if it does.
const PICK_COUNT = 24;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// True for a whole number from 0 up to (not including) the limit.
export function isIndex(value, limit) {
  return Number.isInteger(value) && value >= 0 && value < limit;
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
  return state.fixed.rounds[roundIndex(state)];
}

// The round in play as an index that is always valid.
export function roundIndex(state) {
  return Math.min(state.round, ROUND_COUNT - 1);
}

// True when the seat is played by a person.
export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// The room whose doorway is open now. It moves on, always the same way round, each
// time an essence is picked up.
export function openRoom(state) {
  const data = roundData(state);
  return (data.firstRoom + data.roomStep * state.roomTurn) % PLACE_COUNT;
}

// True when a guardian is on their feet and standing at a place.
export function isStanding(guardian) {
  return guardian.backAt === null && guardian.to === null;
}

// True when a guardian may pick up an essence. In a team, one who has cleansed a
// plate sits out until the next round (or until they went down and came back), and so does
// one who stood still and dropped an essence. Our own exception: an essence that nobody took for SIT_OUT_MILLISECONDS is anybody's. The raid
// has three more guardians to help out; a team of three could not go on without this.
export function canCarry(state, seat) {
  const guardian = state.guardians[seat];
  if (guardian.backAt !== null || guardian.kind !== null) {
    return false;
  }
  if (!state.fixed.isTeam) {
    return true;
  }
  // A dropped essence is for anybody but whoever dropped it.
  const isPassedOn = state.essence !== null && state.essence.kind !== null;
  if (!guardian.hasDropped && (!guardian.hasCleansed || isPassedOn)) {
    return true;
  }
  return state.essence !== null && state.essence.goneAt - state.t <= ESSENCE_GROUND_MILLISECONDS - SIT_OUT_MILLISECONDS;
}

// The knights that have set off by the state's time, beaten ones not included.
export function knightsOut(state) {
  return state.knights.filter((knight) => {
    return knight.spawnAt <= state.t;
  });
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Draws everything random for one round, always in the same order.
function drawRound(round, random) {
  const { locks, needs } = drawLock(round, random);
  const firstRoom = randomInteger(random, PLACE_COUNT);
  const roomStep = 1 + randomInteger(random, 2);
  const picks = [];
  const knightRooms = [];
  for (let index = 0; index < PICK_COUNT; index += 1) {
    picks.push(randomInteger(random, 6));
    knightRooms.push(shuffle([0, 1, 2], random));
  }
  return { locks, needs, firstRoom, roomStep, picks, knightRooms };
}

// The context a game was given, cleaned. A ranked or solo game has none ({}). A co-op
// party has { h: how many people, n: their names }; then the empty seats are bots.
function readContext(context) {
  if (context === null || typeof context !== "object" || !Number.isInteger(context.h)) {
    return { isTeam: false, humanCount: 1, names: ["You"] };
  }
  const humanCount = Math.max(1, Math.min(MAX_PLAYERS, context.h));
  let givenNames = [];
  if (Array.isArray(context.n)) {
    givenNames = context.n;
  }
  const names = [];
  for (let index = 0; index < humanCount; index += 1) {
    let name = givenNames[index];
    if (typeof name !== "string" || name.trim().length === 0) {
      name = `Guardian ${index + 1}`;
    }
    names.push(name.trim().slice(0, 20));
  }
  return { isTeam: true, humanCount, names };
}

// A guardian standing at a place with nothing in hand.
function freshGuardian(place) {
  const seen = [false, false, false];
  seen[place] = true;
  return {
    at: place, to: null, arriveAt: null, backAt: null, kind: null, pickedAt: null, hasCleansed: false, hasDropped: false,
    seen, lastShotAt: null,
  };
}

// Everyone at the place they start a round: seat 0 at Stairs (where the raid comes
// in), seat 1 at Trees and seat 2 at Rocks.
function freshGuardians(seatCount) {
  const guardians = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    guardians.push(freshGuardian(seat));
  }
  return guardians;
}

// The parts of the state that every round starts again with.
function freshRoundParts(seatCount) {
  return {
    guardians: freshGuardians(seatCount),
    eyeDueAt: null,
    eye: null,
    essence: null,
    roomTurn: 0,
    pickups: 0,
    knights: [],
    nextKnightId: 1,
    cleansed: [false, false, false],
    marks: [null, null, null],
    blown: [null, null, null],
    calls: [],
    wrongCount: 0,
    lostCount: 0,
    stabCount: 0,
    botAt: new Array(seatCount).fill(null),
    botSteps: new Array(seatCount).fill(0),
  };
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isTeam, humanCount, names } = readContext(context);
  const botNames = shuffle(BOT_NAMES, random);
  const botSeed = random();
  const rounds = [];
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    rounds.push(drawRound(round, random));
  }
  let seatCount = 1;
  if (isTeam) {
    seatCount = MAX_PLAYERS;
  }
  const seatNames = names.slice();
  const humans = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    if (seat < humanCount) {
      humans.push(seat);
    } else {
      seatNames.push(botNames[seat]);
    }
  }
  return {
    fixed: { isTeam, seatCount, names: seatNames, botSeed, rounds },
    humans,
    t: 0,
    phase: "intro",
    phaseAt: 0,
    round: 0,
    results: [null, null, null],
    lastMoveAt: new Array(seatCount).fill(null),
    startedAt: 0,
    endsAt: null,
    ...freshRoundParts(seatCount),
  };
}

// ---------------------------------------------------------------------------
// Bot timing
// ---------------------------------------------------------------------------

const BOT_FIRST_STEP_MILLISECONDS = 2500;
const BOT_STEP_MILLISECONDS = 900;
const BOT_STEP_RANGE = 500;

// Books a seat's next bot step after `time`: a base wait and a wobble that depends only
// on the seed, the round, the seat and the step number.
export function scheduleBot(state, seat, time, isFirst) {
  const step = state.botSteps[seat];
  state.botSteps[seat] = step + 1;
  let base = BOT_STEP_MILLISECONDS;
  if (isFirst) {
    base = BOT_FIRST_STEP_MILLISECONDS;
  }
  const wobble = hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${step}`) % (BOT_STEP_RANGE + 1);
  state.botAt[seat] = time + base + wobble;
}

// ---------------------------------------------------------------------------
// Round start and end
// ---------------------------------------------------------------------------

// Starts the round: everyone at their own plate, the clock running.
function startRound(state, time) {
  Object.assign(state, freshRoundParts(state.fixed.seatCount));
  state.phase = "play";
  state.phaseAt = time;
  state.startedAt = time;
  state.endsAt = time + ROUND_MILLISECONDS;
  if (state.fixed.isTeam) {
    state.eyeDueAt = time + FIRST_EYE_TEAM_MILLISECONDS;
  }
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    if (!isHuman(state, seat)) {
      scheduleBot(state, seat, time, true);
    }
  }
}

// Clears everything that is still moving, so nothing is due outside a round.
function stopRound(state, time) {
  state.phaseAt = time;
  state.endsAt = null;
  state.eyeDueAt = null;
  state.eye = null;
  state.essence = null;
  state.knights = [];
  state.botAt = state.botAt.map(() => {
    return null;
  });
  for (const guardian of state.guardians) {
    if (guardian.to !== null) {
      guardian.at = guardian.to;
    }
    guardian.to = null;
    guardian.arriveAt = null;
    guardian.backAt = null;
    guardian.kind = null;
    guardian.pickedAt = null;
  }
}

// How many plates are cleansed this round.
export function cleansedCount(state) {
  return state.cleansed.filter((isCleansed) => {
    return isCleansed;
  }).length;
}

// Writes down how the round ended. reason is null for a win, "timer" or "stab" for a wipe.
function recordResult(state, reason) {
  let outcome = "won";
  let base = 1000 - WRONG_COST * state.wrongCount - LOST_COST * state.lostCount - STAB_COST * state.stabCount;
  base = Math.max(WON_FLOOR, base);
  if (reason !== null) {
    outcome = "wipe";
    base = WIPED_PLATE_POINTS * cleansedCount(state);
  }
  state.results[state.round] = {
    o: outcome, b: base, r: reason, x: state.wrongCount, l: state.lostCount, s: state.stabCount, c: cleansedCount(state),
  };
}

// The team wipes: the run is over.
export function wipeRound(state, reason, time) {
  recordResult(state, reason);
  stopRound(state, time);
  state.phase = "done";
}

// The third plate is cleansed: a beam reaches the vault door, and the third beam opens it.
function winRound(state, time) {
  recordResult(state, null);
  stopRound(state, time);
  state.round += 1;
  state.phase = "intro";
  if (state.round === ROUND_COUNT) {
    state.phase = "done";
  }
}

// ---------------------------------------------------------------------------
// Things that fall due
// ---------------------------------------------------------------------------

// The next Eye of Riven comes to the open doorway.
export function raiseEye(state, time) {
  let hits = EYE_HITS.solo;
  if (state.fixed.isTeam) {
    hits = EYE_HITS.team;
  }
  state.eyeDueAt = null;
  state.eye = { room: openRoom(state), hits, upAt: time };
}

// A guardian arrives. Reading the third plate brings a lone player their first Eye.
export function arrive(state, seat, time) {
  const guardian = state.guardians[seat];
  guardian.at = guardian.to;
  guardian.to = null;
  guardian.arriveAt = null;
  const hadSeenAll = !guardian.seen.includes(false);
  guardian.seen[guardian.at] = true;
  if (!state.fixed.isTeam && !hadSeenAll && !guardian.seen.includes(false)) {
    state.eyeDueAt = time + FIRST_EYE_SOLO_MILLISECONDS;
  }
}

// A guardian who went down is back on their feet, free to carry again as in the raid.
export function comeBack(state, seat) {
  const guardian = state.guardians[seat];
  guardian.backAt = null;
  guardian.hasCleansed = false;
  guardian.hasDropped = false;
}

// Puts a guardian down for a while. Whatever they held is gone, and a walk ends where it began.
function takeDown(guardian, time) {
  guardian.to = null;
  guardian.arriveAt = null;
  guardian.kind = null;
  guardian.pickedAt = null;
  guardian.backAt = time + DOWN_MILLISECONDS;
}

// When a carried essence kills its runner: at the tenth stack.
export function essenceDeathAt(state, seat) {
  const guardian = state.guardians[seat];
  if (guardian.kind === null) {
    return null;
  }
  return guardian.pickedAt + ESSENCE_STACKS * STACK_MILLISECONDS[roundIndex(state)];
}

// When a runner who makes no move drops their essence: people in a team only, or null.
export function idleDropAt(state, seat) {
  const guardian = state.guardians[seat];
  if (!state.fixed.isTeam || guardian.kind === null || !isHuman(state, seat)) {
    return null;
  }
  return Math.max(guardian.pickedAt, state.lastMoveAt[seat]) + IDLE_DROP_MILLISECONDS;
}

// The runner stood still too long: the essence lies at their place for the others. It keeps
// its kind, and whoever takes it next brings no new knights.
export function dropIdle(state, seat, time) {
  const guardian = state.guardians[seat];
  state.essence = { room: guardian.at, goneAt: time + ESSENCE_GROUND_MILLISECONDS, kind: guardian.kind };
  guardian.kind = null;
  guardian.pickedAt = null;
  guardian.hasDropped = true;
}

// The runner held on too long: they go down, and the next Eye is on its way.
export function loseCarried(state, seat, time) {
  state.lostCount += 1;
  takeDown(state.guardians[seat], time);
  state.eyeDueAt = time + NEXT_EYE_MILLISECONDS;
}

// An essence nobody picked up fades. Its room stays open and another Eye comes there.
export function loseOnGround(state, time) {
  state.lostCount += 1;
  state.essence = null;
  state.eyeDueAt = time + NEXT_EYE_MILLISECONDS;
}

// ---------------------------------------------------------------------------
// The moves
// ---------------------------------------------------------------------------

// The essence kind a pickup gives: one that a plate still needs, never a useless one
// (our own choice; the guides only say to check which one you got).
function drawKind(state) {
  const data = roundData(state);
  const wanted = data.needs.filter((need, plate) => {
    return !state.cleansed[plate];
  });
  return wanted[data.picks[state.pickups % data.picks.length] % wanted.length];
}

// Sends the knights that a pickup brings: one for the first, two for the second and three
// from the third on, each from a different room, a little apart.
function sendKnights(state, time) {
  const data = roundData(state);
  const rooms = data.knightRooms[(state.pickups - 1) % data.knightRooms.length];
  const count = Math.min(MOST_KNIGHTS, state.pickups);
  let hits = KNIGHT_HITS.solo;
  if (state.fixed.isTeam) {
    hits = KNIGHT_HITS.team;
  }
  for (let index = 0; index < count; index += 1) {
    const spawnAt = time + index * KNIGHT_GAP_MILLISECONDS;
    const arriveAt = spawnAt + KNIGHT_WALK_MILLISECONDS[state.round];
    state.knights.push({
      id: state.nextKnightId, room: rooms[index], hits, spawnAt, arriveAt, wipeAt: arriveAt + STAB_MILLISECONDS[state.round], hasStabbed: false,
    });
    state.nextKnightId += 1;
  }
}

// Walks to another place.
function performMove(state, seat, action, time) {
  const guardian = state.guardians[seat];
  if (!isStanding(guardian) || !isIndex(action.p, PLACE_COUNT) || action.p === guardian.at) {
    return false;
  }
  guardian.to = action.p;
  guardian.arriveAt = time + WALK_MILLISECONDS;
  return true;
}

// Shoots the Eye (n is 0) or a knight (n is its id). It must be at the shooter's own place.
function performHit(state, seat, action, time) {
  const guardian = state.guardians[seat];
  if (!isStanding(guardian) || !Number.isInteger(action.n)) {
    return false;
  }
  if (guardian.lastShotAt !== null && time - guardian.lastShotAt < MIN_SHOT_GAP_MILLISECONDS) {
    return false;
  }
  if (action.n === 0) {
    if (state.eye === null || state.eye.room !== guardian.at) {
      return false;
    }
    guardian.lastShotAt = time;
    state.eye.hits -= 1;
    if (state.eye.hits === 0) {
      state.essence = { room: state.eye.room, goneAt: time + ESSENCE_GROUND_MILLISECONDS, kind: null };
      state.eye = null;
    }
    return true;
  }
  const knight = state.knights.find((candidate) => {
    return candidate.id === action.n;
  });
  if (knight === undefined || knight.room !== guardian.at || knight.spawnAt > time) {
    return false;
  }
  guardian.lastShotAt = time;
  knight.hits -= 1;
  if (knight.hits === 0) {
    state.knights = state.knights.filter((candidate) => {
      return candidate.id !== knight.id;
    });
  }
  return true;
}

// Picks up the Taken Essence: its room seals, the next one opens and knights set off. One that
// somebody dropped has done all that already.
function performTake(state, seat, time) {
  const guardian = state.guardians[seat];
  if (!isStanding(guardian) || !canCarry(state, seat) || state.essence === null || state.essence.room !== guardian.at) {
    return false;
  }
  const droppedKind = state.essence.kind;
  guardian.pickedAt = time;
  state.essence = null;
  if (droppedKind !== null) {
    guardian.kind = droppedKind;
    return true;
  }
  guardian.kind = drawKind(state);
  state.pickups += 1;
  state.roomTurn += 1;
  sendKnights(state, time);
  return true;
}

// Uses the carried essence on the plate the runner stands on. The right one cleanses it.
// The wrong one blows up: the runner and anyone standing there go down.
function performCleanse(state, seat, time) {
  const guardian = state.guardians[seat];
  if (!isStanding(guardian) || guardian.kind === null || state.cleansed[guardian.at]) {
    return false;
  }
  const plate = guardian.at;
  if (roundData(state).needs[plate] !== guardian.kind) {
    state.wrongCount += 1;
    state.blown[plate] = guardian.kind;
    for (const other of state.guardians) {
      if (other.at === plate && isStanding(other)) {
        takeDown(other, time);
      }
    }
    state.eyeDueAt = time + NEXT_EYE_MILLISECONDS;
    return true;
  }
  state.cleansed[plate] = true;
  guardian.kind = null;
  guardian.pickedAt = null;
  guardian.hasCleansed = true;
  state.eyeDueAt = time + NEXT_EYE_MILLISECONDS;
  if (cleansedCount(state) === PLACE_COUNT) {
    winRound(state, time);
  }
  return true;
}

// Writes "Penumbra", "Antumbra" or nothing beside a plate, for the whole team to see.
function performMark(state, action) {
  if (!isIndex(action.p, PLACE_COUNT) || ![PENUMBRA, ANTUMBRA, "N"].includes(action.s)) {
    return false;
  }
  let mark = action.s;
  if (mark === "N") {
    mark = null;
  }
  if (state.marks[action.p] === mark) {
    return false;
  }
  state.marks[action.p] = mark;
  return true;
}

// Calls out a symbol as the middle one of the caller's own plate (the plate of their
// seat). Nothing checks it: call the wrong one and the team believes it, as in the raid.
function performCall(state, seat, action, time) {
  if (!state.fixed.isTeam || !isIndex(action.n, SYMBOL_COUNT)) {
    return false;
  }
  state.calls = state.calls.filter((call) => {
    return call.f !== seat;
  });
  state.calls.push({ f: seat, p: seat, n: action.n, a: time });
  state.calls = state.calls.slice(-MAX_CALLS);
  return true;
}

// Hands a person's seat to a bot.
function performBot(state, action, time) {
  if (!state.fixed.isTeam || state.phase === "done" || !isHuman(state, action.h)) {
    return false;
  }
  state.humans = state.humans.filter((seat) => {
    return seat !== action.h;
  });
  if (state.phase === "play") {
    scheduleBot(state, action.h, time, true);
  }
  return true;
}

// Carries out a move on a state already brought up to `time`. Changes the state and
// returns true, or returns false when the move is not legal. Bots use it too.
export function performAction(state, seat, action, time) {
  if (action.k === "bot") {
    return performBot(state, action, time);
  }
  if (action.k === "go") {
    if (state.phase !== "intro" || (state.round > 0 && time < state.phaseAt + BREAK_MILLISECONDS)) {
      return false;
    }
    startRound(state, time);
    return true;
  }
  if (state.phase !== "play") {
    return false;
  }
  if (action.k === "move") {
    return performMove(state, seat, action, time);
  }
  if (action.k === "hit") {
    return performHit(state, seat, action, time);
  }
  if (action.k === "take") {
    return performTake(state, seat, time);
  }
  if (action.k === "use") {
    return performCleanse(state, seat, time);
  }
  if (action.k === "mark") {
    return performMark(state, action);
  }
  if (action.k === "call") {
    return performCall(state, seat, action, time);
  }
  return false;
}
