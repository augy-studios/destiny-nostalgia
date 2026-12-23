// The heart of Shuro Chi (Last Wish's second encounter, against Shuro Chi, the
// Corrupted): how a game is set up from its seed, what the state holds, and everything
// that can happen in it. shuro-chi-rules.js (time and move checks), shuro-chi-bots.js
// and shuro-chi-view.js are built on this file. Everything here is pure: no DOM, no
// clock, no Math.random.
//
// FROM THE RAID: three floors, and Shuro Chi's Song as the timer on each. Clear the
// Taken; her tempo quickens and the song runs twice as fast until her shield breaks.
// Three Guardians take crystals on three burning plates and all shoot the Guardian on the
// same side, which draws a triangle and breaks the shield. She starts an attack that
// wipes the team unless one of her six health bars goes in time. The Eye of Riven's
// Taken Essence interrupts that attack, and whoever used it can't take another for 90
// seconds. After two bars on floors one and two comes the puzzle room: nine plates and three
// wall pictures, solved left, middle, right. Each picture is a symbol in nine pieces with
// four missing. Its grid is read facing it, and the row nearest the wall is the top. Four
// Guardians stand on the four plates at the same time. Plates burn, and a Guardian can't
// use the same plate twice, whichever picture it is for. Phalanxes push people off.
// OUR OWN CHOICES (never call these raid facts): every number of milliseconds, hits and
// points below (the raid's song lasts four minutes), a wipe ending one floor instead of
// the run, only plates that finished a picture counting as used, one person playing all
// four Guardians alone, and a team of four.
//
// PLATES   0 to 8, row by row, as seen facing the middle picture: 0 to 2 are nearest to
//          it. A picture's pieces are numbered the same way, facing that picture.
// PRISMS   the three crystal plates round Shuro Chi: 0 front left, 1 behind her,
//          2 front right.
// FOES     per fight, by number: 0 to 3 the floor's small Taken, 4 the Knight or Ogre,
//          5 the Eye of Riven; see FOE_HITS.
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, seatCount, botSeed, names, and per puzzle floor
//              rooms: [{ symbol (its number in the-vault-symbols.js), missing: the four
//              piece numbers }] for its three pictures
//   humans     seats played by people; the other seats of a party are bots
//   t          the last time the state was brought up to
//   phase      "intro" | "adds" | "prisms" | "damage" | "puzzle" | "break" | "done"
//   round      the floor, 0 to 2 (3 once the game is done)
//   results    per floor null | { outcome "won"|"wipe", reason null|"song"|"attack",
//              base, bars, pictures, slips }
//   phaseAt    when the phase began; breakEndsAt: when the next floor may start
//   song       { left, at, isQuick }: milliseconds of song left at the moment `at`
//   fight      0 or 1 on this floor; bars: bars taken on this floor; pictures: solved here
//   totalBars  bars taken in the finished floors; isFreed at the end
//   slips      mistakes on this floor
//   foes       hits left per foe
//   essence    whether the Taken Essence lies ready; essenceAt: per seat when they may use one
//              (always 0 alone, where nobody has to wait)
//   prisms     per crystal plate null | { guardian, since, target: a plate or null }
//   damage     null | { hits, endsAt, isInterrupted }
//   stands     per Guardian null | { plate, since }
//   used       per Guardian: the plates that finished a picture under them in this room
//   dazedUntil per Guardian: when they can step on a plate again
//   openAt     when the picture in play takes plates (the last one is still filling in)
//   phalanx    null | { slamsAt }; phalanxAt: when the next one comes, or null
//   lastEvent  null | { kind, guardian, plate, at }: the last mistake or push
//   freeAt     per seat: when they may make their next move
//   actedAt    per seat: when they made their last move, moved on by the waits between floors
//   isAway     per seat: a person who hasn't moved for AWAY_MILLISECONDS. A bot stands in
//              until they make a move again, so that nobody can hold up a whole party
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, shuffle } from "../engine/seed.js";
import { BOT_NAMES } from "./verity-looks.js";
import { SYMBOL_COUNT } from "./the-vault-symbols.js";

export const ROUND_COUNT = 3;
export const FIGHTS_PER_FLOOR = 2;
export const PUZZLE_FLOOR_COUNT = 2;
export const PICTURE_COUNT = 3;
export const GUARDIAN_COUNT = 4;
export const PLATE_COUNT = 9;
export const GRID_SIZE = 3;
export const MISSING_COUNT = 4;
export const PRISM_COUNT = 3;
export const BAR_COUNT = ROUND_COUNT * FIGHTS_PER_FLOOR;

// The three floors: less time on each, plates that burn sooner, and on the second
// puzzle floor nobody is shown which plates a Guardian has used up.
export const LEVELS = [
  { foe: "Thrall", songMilliseconds: 150000, prismBurnMilliseconds: 9000, plateBurnMilliseconds: 13000, phalanxGapMilliseconds: 12000, isUsedShown: true },
  { foe: "Psion", songMilliseconds: 130000, prismBurnMilliseconds: 8000, plateBurnMilliseconds: 10000, phalanxGapMilliseconds: 9000, isUsedShown: false },
  { foe: "Acolyte", songMilliseconds: 80000, prismBurnMilliseconds: 7000, plateBurnMilliseconds: 10000, phalanxGapMilliseconds: 9000, isUsedShown: false },
];

// Four of the floor's own Taken, a Knight (an Ogre in the second fight), and the
// Captain called the Eye of Riven.
export const SMALL_FOE_COUNT = 4;
export const BIG_FOE = 4;
export const EYE_OF_RIVEN = 5;
export const FOE_COUNT = 6;
const FOE_HITS = [[1, 1, 1, 1, 2, 2], [1, 1, 1, 1, 3, 2]];

export const MOVE_GAP_MILLISECONDS = 250;
export const BREAK_MILLISECONDS = 5000;
export const QUICK_SONG_RATE = 2;
export const ATTACK_MILLISECONDS = 9000;
export const INTERRUPT_MILLISECONDS = 7000;
export const ESSENCE_LOCK_MILLISECONDS = 90000;
export const PICTURE_GAP_MILLISECONDS = 1200;
export const PHALANX_SLAM_MILLISECONDS = 5000;
export const DAZED_MILLISECONDS = 1500;
// How long somebody in a party may stand still before a bot stands in for them.
export const AWAY_MILLISECONDS = 25000;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;
// Hits that take off one health bar: alone, and for a team.
export const SOLO_HITS = 14;
export const TEAM_HITS = 28;

const BOT_STEP_MILLISECONDS = 1100;
const BOT_STEP_RANGE = 700;
const BOT_SHOT_MILLISECONDS = 650;
const BOT_SHOT_RANGE = 250;

// How the 1000 points of a floor are shared out, and what a mistake costs.
const BAR_POINTS = 200;
const PICTURE_POINTS = 200;
const TOP_FLOOR_BAR_POINTS = 500;
const SLIP_COST = 25;
// How many of her six bars set Shuro Chi free, if the last floor is won too.
const FREE_BARS = 4;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// A list of the given length filled with one value.
function filled(count, value) {
  return new Array(count).fill(value);
}

// A copy of a state that is safe to change. The fixed part is shared.
export function cloneState(state) {
  const { fixed, ...changing } = state;
  const copy = JSON.parse(JSON.stringify(changing));
  copy.fixed = fixed;
  return copy;
}

// The level (times and names) of the floor in play.
export function levelOf(state) {
  return LEVELS[Math.min(state.round, ROUND_COUNT - 1)];
}

// Whether a floor is being played right now.
export function isLive(state) {
  return ["adds", "prisms", "damage", "puzzle"].includes(state.phase);
}

// Whether a person plays this seat.
export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// Whether a person plays this seat and is there: nobody has to stand in for them.
export function isPresent(state, seat) {
  return isHuman(state, seat) && !state.isAway[seat];
}

// The hits that take off one bar.
export function hitsNeeded(state) {
  if (state.fixed.isParty) {
    return TEAM_HITS;
  }
  return SOLO_HITS;
}

// The picture in play, or null outside the puzzle room.
export function currentPicture(state) {
  if (state.phase !== "puzzle") {
    return null;
  }
  return state.fixed.rooms[state.round][state.pictures];
}

// The plate under a piece of a picture. Pictures: 0 is on the left wall, 1 in the
// middle, 2 on the right. Facing any of them, the plates nearest to it are its top row.
export function plateForPiece(pictureIndex, piece) {
  const row = Math.floor(piece / GRID_SIZE);
  const column = piece % GRID_SIZE;
  const last = GRID_SIZE - 1;
  if (pictureIndex === 0) {
    return (last - column) * GRID_SIZE + row;
  }
  if (pictureIndex === 2) {
    return column * GRID_SIZE + (last - row);
  }
  return piece;
}

// The four plates that fill the picture in play.
export function wantedPlates(state) {
  const picture = currentPicture(state);
  if (picture === null) {
    return [];
  }
  return picture.missing.map((piece) => {
    return plateForPiece(state.pictures, piece);
  });
}

// The crystal plate on the right of somebody who stands on `prism` and faces Shuro Chi.
export function prismOnTheRight(prism) {
  return (prism + PRISM_COUNT - 1) % PRISM_COUNT;
}

// How much of the song is left at `time`, in milliseconds.
export function songLeft(state, time) {
  let rate = 1;
  if (state.song.isQuick) {
    rate = QUICK_SONG_RATE;
  }
  return Math.max(0, state.song.left - (time - state.song.at) * rate);
}

// When the song ends if its tempo stays as it is, in whole milliseconds.
export function songEndsAt(state) {
  let left = state.song.left;
  if (state.song.isQuick) {
    left = Math.ceil(left / QUICK_SONG_RATE);
  }
  return state.song.at + left;
}

// Makes the song run at its quick or its usual tempo from now on.
function setTempo(state, isQuick, time) {
  state.song = { left: songLeft(state, time), at: time, isQuick };
}

// A small wobble in the bots' timing. It depends only on the numbers given and
// never draws from the game's random source.
function jitter(state, seat, range) {
  return hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${state.botSteps[seat]}`) % (range + 1);
}

// Sets when a bot takes its next step. Does nothing for the seat of a person who's there.
export function scheduleBot(state, seat, time) {
  if (isPresent(state, seat) || !isLive(state)) {
    state.botAt[seat] = null;
    return;
  }
  let wait = BOT_STEP_MILLISECONDS + jitter(state, seat, BOT_STEP_RANGE);
  if (state.phase === "damage") {
    wait = BOT_SHOT_MILLISECONDS + jitter(state, seat, BOT_SHOT_RANGE);
  }
  state.botSteps[seat] += 1;
  state.botAt[seat] = time + wait;
}

// Notes a mistake or a push, for the screen. Only mistakes cost points.
function noteEvent(state, kind, guardian, plate, time) {
  state.lastEvent = { kind, guardian, plate, at: time };
  if (kind !== "pushed") {
    state.slips += 1;
  }
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Draws one puzzle room: three different symbols, each with four pieces missing.
function drawRoom(random) {
  const symbols = shuffle([...Array(SYMBOL_COUNT).keys()], random);
  const room = [];
  for (let index = 0; index < PICTURE_COUNT; index += 1) {
    const pieces = shuffle([...Array(PLATE_COUNT).keys()], random).slice(0, MISSING_COUNT);
    pieces.sort((first, second) => {
      return first - second;
    });
    room.push({ symbol: symbols[index], missing: pieces });
  }
  return room;
}

// Reads the context a party gives, { h: how many people, n: their names }.
// Anything else is a game for one, with no bots.
function readContext(context) {
  const isParty = context !== null && typeof context === "object" && Number.isInteger(context.h);
  if (!isParty) {
    return { isParty: false, humanCount: 1, givenNames: ["You"] };
  }
  let givenNames = [];
  if (Array.isArray(context.n)) {
    givenNames = context.n;
  }
  return { isParty: true, humanCount: Math.max(1, Math.min(GUARDIAN_COUNT, context.h)), givenNames };
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isParty, humanCount, givenNames } = readContext(context);
  const botSeed = random();
  const botNames = shuffle(BOT_NAMES, random);
  const rooms = [];
  for (let floor = 0; floor < PUZZLE_FLOOR_COUNT; floor += 1) {
    rooms.push(drawRoom(random));
  }
  let seatCount = 1;
  if (isParty) {
    seatCount = GUARDIAN_COUNT;
  }
  const names = [];
  const humans = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    if (seat >= humanCount) {
      names.push(botNames[seat]);
      continue;
    }
    humans.push(seat);
    let name = givenNames[seat];
    if (typeof name !== "string" || name.trim() === "") {
      name = `Guardian ${seat + 1}`;
    }
    names.push(name.trim().slice(0, 20));
  }
  const state = {
    fixed: { isParty, seatCount, botSeed, names, rooms },
    humans,
    t: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    phaseAt: 0,
    breakEndsAt: null,
    totalBars: 0,
    isFreed: false,
    essenceAt: filled(seatCount, 0),
    freeAt: filled(seatCount, 0),
    actedAt: filled(seatCount, 0),
    isAway: filled(seatCount, false),
    botAt: filled(seatCount, null),
    botSteps: filled(seatCount, 0),
  };
  layOutFloor(state, 0);
  return state;
}

// Puts everything where it is at the start of the floor in play.
function layOutFloor(state, time) {
  state.song = { left: levelOf(state).songMilliseconds, at: time, isQuick: false };
  state.fight = 0;
  state.bars = 0;
  state.pictures = 0;
  state.slips = 0;
  state.lastEvent = null;
  clearRoom(state);
}

// Takes away everything that belongs to one phase.
function clearRoom(state) {
  state.foes = filled(FOE_COUNT, 0);
  state.essence = false;
  state.prisms = filled(PRISM_COUNT, null);
  state.damage = null;
  state.stands = filled(GUARDIAN_COUNT, null);
  state.used = filled(GUARDIAN_COUNT, null).map(() => {
    return [];
  });
  state.dazedUntil = filled(GUARDIAN_COUNT, 0);
  state.openAt = null;
  state.phalanx = null;
  state.phalanxAt = null;
}

// ---------------------------------------------------------------------------
// Phases starting and ending
// ---------------------------------------------------------------------------

// Goes over to a phase and gives every bot something to do in it.
function enterPhase(state, phase, time) {
  state.phase = phase;
  state.phaseAt = time;
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    scheduleBot(state, seat, time);
  }
}

// Starts the floor in play at `time`.
function startFloor(state, time) {
  layOutFloor(state, time);
  state.breakEndsAt = null;
  state.freeAt = filled(state.fixed.seatCount, time);
  // The wait before the floor doesn't count as standing still, but what came before it does.
  const waited = time - state.phaseAt;
  state.actedAt = state.actedAt.map((actedAt) => {
    return actedAt + waited;
  });
  startFight(state, time);
}

// Shuro Chi moves to the next plates and her Taken come.
function startFight(state, time) {
  clearRoom(state);
  state.foes = [...FOE_HITS[state.fight]];
  enterPhase(state, "adds", time);
}

// The Taken are gone: the crystals appear and her tempo quickens.
function startPrisms(state, time) {
  setTempo(state, true, time);
  enterPhase(state, "prisms", time);
}

// The triangle closed: her shield is down and she starts the attack that wipes the team.
function startDamage(state, time) {
  setTempo(state, false, time);
  state.prisms = filled(PRISM_COUNT, null);
  state.damage = { hits: 0, endsAt: time + ATTACK_MILLISECONDS, isInterrupted: false };
  enterPhase(state, "damage", time);
}

function startPuzzle(state, time) {
  clearRoom(state);
  state.openAt = time;
  state.phalanxAt = time + levelOf(state).phalanxGapMilliseconds;
  enterPhase(state, "puzzle", time);
}

// One bar is gone. Next is the floor's other fight, its puzzle room, or its end.
function takeBar(state, time) {
  state.bars += 1;
  if (state.fight + 1 < FIGHTS_PER_FLOOR) {
    state.fight += 1;
    startFight(state, time);
  } else if (state.round < PUZZLE_FLOOR_COUNT) {
    startPuzzle(state, time);
  } else {
    finishFloor(state, time, null);
  }
}

// Ends the floor. reason: null (it was cleared), "song" or "attack".
function finishFloor(state, time, reason) {
  let base = 0;
  if (state.round < PUZZLE_FLOOR_COUNT) {
    base = BAR_POINTS * state.bars + PICTURE_POINTS * state.pictures;
  } else {
    base = TOP_FLOOR_BAR_POINTS * state.bars;
  }
  base = Math.max(0, base - SLIP_COST * state.slips);
  let outcome = "won";
  if (reason !== null) {
    outcome = "wipe";
  }
  state.results[state.round] = { outcome, reason, base, bars: state.bars, pictures: state.pictures, slips: state.slips };
  state.totalBars += state.bars;
  state.bars = 0;
  state.round += 1;
  state.phaseAt = time;
  state.song = { left: 0, at: time, isQuick: false };
  state.botAt = filled(state.fixed.seatCount, null);
  clearRoom(state);
  if (state.round >= ROUND_COUNT) {
    state.phase = "done";
    state.isFreed = outcome === "won" && state.totalBars >= FREE_BARS;
    return;
  }
  state.phase = "break";
  state.breakEndsAt = time + BREAK_MILLISECONDS;
}

// Her song comes to its end, and the team is wiped.
export function endSong(state, time) {
  finishFloor(state, time, "song");
}

// Her attack lands, and the team is wiped.
export function endAttack(state, time) {
  finishFloor(state, time, "attack");
}

// ---------------------------------------------------------------------------
// The crystals
// ---------------------------------------------------------------------------

// Somebody stood too long on a crystal plate: they jump off, and beams from and to them go out.
export function burnPrism(state, prism, time) {
  const guardian = state.prisms[prism].guardian;
  state.prisms[prism] = null;
  state.prisms.forEach((holder) => {
    if (holder !== null && holder.target === prism) {
      holder.target = null;
    }
  });
  if (!state.fixed.isParty || isPresent(state, guardian)) {
    noteEvent(state, "burnt", guardian, prism, time);
  }
}

// All three have shot: beams that all go the same way round break the shield. `guardian`
// is whoever shot last.
function settleBeams(state, guardian, time) {
  const targets = state.prisms.map((holder) => {
    return holder.target;
  });
  if (new Set(targets).size === PRISM_COUNT) {
    startDamage(state, time);
    return;
  }
  state.prisms.forEach((holder) => {
    holder.target = null;
  });
  noteEvent(state, "crossed", guardian, null, time);
}

// The Guardian who takes crystal plate `prism`: alone, plate and Guardian share a
// number; in a party it is whoever makes the move.
function takePrism(state, seat, prism, time) {
  if (state.phase !== "prisms" || state.prisms[prism] !== null) {
    return false;
  }
  let guardian = prism;
  if (state.fixed.isParty) {
    guardian = seat;
  }
  const isAlreadyHolding = state.prisms.some((holder) => {
    return holder !== null && holder.guardian === guardian;
  });
  if (isAlreadyHolding) {
    return false;
  }
  state.prisms[prism] = { guardian, since: time, target: null };
  return true;
}

// Shoots the beam from one crystal plate at the Guardian on another.
function shootBeam(state, seat, prism, target, time) {
  if (state.phase !== "prisms" || prism === target) {
    return false;
  }
  const holder = state.prisms[prism];
  if (holder === null || holder.target !== null || state.prisms[target] === null) {
    return false;
  }
  if (state.fixed.isParty && holder.guardian !== seat) {
    return false;
  }
  holder.target = target;
  const isEveryBeamShot = state.prisms.every((other) => {
    return other !== null && other.target !== null;
  });
  if (isEveryBeamShot) {
    settleBeams(state, holder.guardian, time);
  }
  return true;
}

// ---------------------------------------------------------------------------
// The puzzle room
// ---------------------------------------------------------------------------

// Somebody stood too long on a plate of the puzzle room.
export function burnPlate(state, guardian, time) {
  const plate = state.stands[guardian].plate;
  state.stands[guardian] = null;
  state.dazedUntil[guardian] = time + DAZED_MILLISECONDS;
  if (!state.fixed.isParty || isPresent(state, guardian)) {
    noteEvent(state, "burnt", guardian, plate, time);
  }
}

// A Phalanx comes into the puzzle room and will slam unless somebody shoots it.
export function callPhalanx(state, time) {
  state.phalanx = { slamsAt: time + PHALANX_SLAM_MILLISECONDS };
  state.phalanxAt = null;
}

// The Phalanx pushes off whoever has stood on a plate the longest, and walks away.
export function slamPhalanx(state, time) {
  let pushed = null;
  state.stands.forEach((stand, guardian) => {
    if (stand !== null && (pushed === null || stand.since < state.stands[pushed].since)) {
      pushed = guardian;
    }
  });
  if (pushed !== null) {
    noteEvent(state, "pushed", pushed, state.stands[pushed].plate, time);
    state.stands[pushed] = null;
  }
  state.phalanx = null;
  state.phalanxAt = time + levelOf(state).phalanxGapMilliseconds;
}

// Whether four Guardians stand on the four right plates.
function isPictureFilled(state) {
  return wantedPlates(state).every((plate) => {
    return state.stands.some((stand) => {
      return stand !== null && stand.plate === plate;
    });
  });
}

// Finds a plate for every Guardian: a list of plates by Guardian, or null when there
// is no way to do it. Guardians people have put on a right plate stay there, except
// `mover`, who may go somewhere else (null for nobody).
export function planPlates(state, mover = null) {
  const wanted = wantedPlates(state);
  const plan = filled(GUARDIAN_COUNT, null);
  state.stands.forEach((stand, guardian) => {
    const isPersons = !state.fixed.isParty || isPresent(state, guardian);
    if (stand !== null && isPersons && guardian !== mover && wanted.includes(stand.plate)) {
      plan[guardian] = stand.plate;
    }
  });
  if (fillPlan(state, wanted, plan, 0)) {
    return plan;
  }
  return null;
}

// Fills in the plan from this Guardian on, trying each plate that is left. Whoever
// stands well keeps their plate when that works out.
function fillPlan(state, wanted, plan, guardian) {
  if (guardian === GUARDIAN_COUNT) {
    return true;
  }
  if (plan[guardian] !== null) {
    return fillPlan(state, wanted, plan, guardian + 1);
  }
  const choices = wanted.filter((plate) => {
    return !plan.includes(plate) && !state.used[guardian].includes(plate);
  });
  const stand = state.stands[guardian];
  if (stand !== null && choices.includes(stand.plate)) {
    choices.splice(choices.indexOf(stand.plate), 1);
    choices.unshift(stand.plate);
  }
  for (const plate of choices) {
    plan[guardian] = plate;
    if (fillPlan(state, wanted, plan, guardian + 1)) {
      return true;
    }
  }
  plan[guardian] = null;
  return false;
}

// The picture is whole. Its four plates are used up for the Guardians on them.
function finishPicture(state, time) {
  state.stands.forEach((stand, guardian) => {
    state.used[guardian].push(stand.plate);
  });
  state.stands = filled(GUARDIAN_COUNT, null);
  state.pictures += 1;
  if (state.pictures >= PICTURE_COUNT) {
    finishFloor(state, time, null);
    return;
  }
  state.openAt = time + PICTURE_GAP_MILLISECONDS;
}

// Whether a seat may move this Guardian: alone all four, in a party only your own.
function isYours(state, seat, guardian) {
  return !state.fixed.isParty || seat === guardian;
}

// Sends a Guardian to a plate. A plate they have used before throws them off, and a
// plate that isn't part of the picture is a mistake, but they do stand on it.
function stepOn(state, seat, guardian, plate, time) {
  if (state.phase !== "puzzle" || time < state.openAt || time < state.dazedUntil[guardian] || !isYours(state, seat, guardian)) {
    return false;
  }
  const isTaken = state.stands.some((stand) => {
    return stand !== null && stand.plate === plate;
  });
  if (isTaken) {
    return false;
  }
  if (state.used[guardian].includes(plate)) {
    state.stands[guardian] = null;
    state.dazedUntil[guardian] = time + DAZED_MILLISECONDS;
    noteEvent(state, "reused", guardian, plate, time);
    return true;
  }
  state.stands[guardian] = { plate, since: time };
  if (!wantedPlates(state).includes(plate)) {
    noteEvent(state, "wrong", guardian, plate, time);
  } else if (isPictureFilled(state)) {
    finishPicture(state, time);
  }
  return true;
}

function stepOff(state, seat, guardian) {
  if (state.phase !== "puzzle" || state.stands[guardian] === null || !isYours(state, seat, guardian)) {
    return false;
  }
  state.stands[guardian] = null;
  return true;
}

// ---------------------------------------------------------------------------
// Shooting
// ---------------------------------------------------------------------------

// Hits one of the Taken. The Eye of Riven leaves its Taken Essence behind.
function shootFoe(state, foe, time) {
  if (state.phase !== "adds" || state.foes[foe] === 0) {
    return false;
  }
  state.foes[foe] -= 1;
  if (foe === EYE_OF_RIVEN && state.foes[foe] === 0) {
    state.essence = true;
  }
  const isRoomClear = state.foes.every((hitsLeft) => {
    return hitsLeft === 0;
  });
  if (isRoomClear) {
    startPrisms(state, time);
  }
  return true;
}

function shootPhalanx(state, time) {
  if (state.phase !== "puzzle" || state.phalanx === null) {
    return false;
  }
  state.phalanx = null;
  state.phalanxAt = time + levelOf(state).phalanxGapMilliseconds;
  return true;
}

function shootBoss(state, time) {
  if (state.phase !== "damage") {
    return false;
  }
  state.damage.hits += 1;
  if (state.damage.hits >= hitsNeeded(state)) {
    takeBar(state, time);
  }
  return true;
}

// Whether this seat could use the Taken Essence at `time`. Alone there is always
// another Guardian whose turn it is, so only the one per fight counts.
export function canUseEssence(state, seat, time) {
  if (state.phase !== "damage" || !state.essence) {
    return false;
  }
  return !state.fixed.isParty || time >= state.essenceAt[seat];
}

// Interrupts her attack, which then takes that much longer. Used early or late, it buys
// the same time. In a party whoever used it can't use another for a while.
function useEssence(state, seat, time) {
  if (!canUseEssence(state, seat, time)) {
    return false;
  }
  state.essence = false;
  if (state.fixed.isParty) {
    state.essenceAt[seat] = time + ESSENCE_LOCK_MILLISECONDS;
  }
  state.damage.endsAt += INTERRUPT_MILLISECONDS;
  state.damage.isInterrupted = true;
  return true;
}

// ---------------------------------------------------------------------------
// Every move
// ---------------------------------------------------------------------------

// Whether a value is a whole number from 0 up to (not including) `count`.
function isIndex(value, count) {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// The moves that take a turn: each returns whether it was possible, and changes the state if so.
function performTurn(state, action, time) {
  const seat = action.g;
  if (action.k === "shoot") {
    return isIndex(action.n, FOE_COUNT) && shootFoe(state, action.n, time);
  }
  if (action.k === "prism") {
    return isIndex(action.p, PRISM_COUNT) && takePrism(state, seat, action.p, time);
  }
  if (action.k === "beam") {
    return isIndex(action.p, PRISM_COUNT) && isIndex(action.q, PRISM_COUNT) && shootBeam(state, seat, action.p, action.q, time);
  }
  if (action.k === "fire") {
    return shootBoss(state, time);
  }
  if (action.k === "super") {
    return useEssence(state, seat, time);
  }
  if (action.k === "step") {
    return isIndex(action.h, GUARDIAN_COUNT) && isIndex(action.p, PLATE_COUNT) && stepOn(state, seat, action.h, action.p, time);
  }
  if (action.k === "off") {
    return isIndex(action.h, GUARDIAN_COUNT) && stepOff(state, seat, action.h);
  }
  if (action.k === "phalanx") {
    return shootPhalanx(state, time);
  }
  return false;
}

// Makes one move on a state that is already up to `time`. Returns whether it was
// legal; the state is changed only then.
export function performAction(state, action, time) {
  if (action.k === "w") {
    return true;
  }
  if (action.k === "go") {
    const canStart = state.phase === "intro" || (state.phase === "break" && time >= state.breakEndsAt);
    if (canStart) {
      startFloor(state, time);
    }
    return canStart;
  }
  if (action.k === "bot") {
    return handToBot(state, action.h, time);
  }
  if (!isLive(state) || time < state.freeAt[action.g]) {
    return false;
  }
  if (!performTurn(state, action, time)) {
    return false;
  }
  state.freeAt[action.g] = time + MOVE_GAP_MILLISECONDS;
  return true;
}

// When a bot will stand in for the person in this seat, or null when nobody has to.
export function awayAt(state, seat) {
  if (!state.fixed.isParty || !isPresent(state, seat)) {
    return null;
  }
  return state.actedAt[seat] + AWAY_MILLISECONDS;
}

// Somebody has stood still for too long: a bot stands in for them, on the next floors too.
export function markAway(state, seat, time) {
  state.isAway[seat] = true;
  scheduleBot(state, seat, time);
}

// A person made a move themselves, so their Guardian is theirs again.
export function noteMove(state, seat, time) {
  state.actedAt[seat] = time;
  if (state.isAway[seat]) {
    state.isAway[seat] = false;
    state.botAt[seat] = null;
  }
}

// Somebody left the party: a bot takes their seat. The last person can't be replaced.
function handToBot(state, seat, time) {
  if (!state.fixed.isParty || !isHuman(state, seat) || state.humans.length < 2) {
    return false;
  }
  state.humans = state.humans.filter((other) => {
    return other !== seat;
  });
  state.isAway[seat] = false;
  scheduleBot(state, seat, time);
  return true;
}
