// The heart of Macrocosm (Root of Nightmares' third encounter): how a game is set up
// from its seed, what the state holds, and everything that can happen in it.
// macrocosm-rules.js (time and move checks), macrocosm-bots.js and macrocosm-view.js are
// built on this file. Everything here is pure: no DOM, no clock, no Math.random.
//
// FROM THE RAID: two triangles on each side, a planet over each corner, one odd
// planet on each triangle; Light belongs on the left, Dark on the right. Two
// Centurions bring a Terrestrial Lieutenant to every triangle, and whoever lands the
// kill gets Planetary Insight: they see what the planets of both triangles on that side of the
// room are, the near one and the far one. An odd planet goes to the spot of the
// odd planet on the matching triangle opposite. Nothing moves until Planetary
// Shift runs out, and a planet sent to a spot whose own planet isn't leaving goes
// back. Then a second wave reveals three centre planets (two of one kind, one of the
// other), each plate needs a side planet of its kind, and a wrong kind or running
// out of time brings the planets together and wipes the team. With all three right,
// the planets align.
// OUR OWN CHOICES (never call these raid facts): every number of milliseconds,
// hits and points below, a round being won as soon as the planets align (the raid goes on
// with a fight, which is left out here on purpose), a wipe ending one round instead of the
// run, one person playing all the roles alone, and a team of four.
//
// PLACES   Triangles: 0 left near, 1 right near, 2 left far, 3 right far.
//          Place number = triangle * 3 + corner (0 to 11), so places 0 to 2 and 6 to 8
//          are L1 to L6, and 3 to 5 and 9 to 11 are R1 to R6 (see placeName).
//          12 to 14 are the centre plates: left, front, right.
// PLANETS  0 to 11 hang over the place of the same number when a round starts.
//          A planet's look says nothing about whether it is Light or Dark.
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, seatCount, botSeed, names, isSideInsight (whether a
//              kill shows both triangles of its side; see readContext), and per round
//              { kinds: per planet "L"|"D", centreKinds: per plate }
//   humans     seats played by people; the other seats are bots
//   t          the last time the state was brought up to
//   phase      "intro" | "align" | "centre" | "break" | "done"
//   round      0 to 2 (3 once the game is done)
//   results    per round null | { outcome "won"|"wipe", reason null|"time"|"collision",
//              base, pairs, slips }
//   phaseAt, endsAt   when the phase began, and when it wipes the team
//   breakEndsAt       when the next round may start
//   planets    per place 0 to 11: the planet over it; plates: per plate the planet or null
//   wave       { centurions: 0 to 2 left, lieutenants: hits left per triangle, nextAt }
//   hands      per seat: null | { planet, from, until }: the planet they hold the Affinity
//              for, and when a person in a party has to let go of it (null: never)
//   shift      null | { endsAt, moves: [{ planet, from, to, seat }] }
//   lastShift  null | { at, moved: [places], returned: [places] }
//   slips      shifts that went wrong
//   insight    per seat: null | { place, lights, until } (what their last kill showed)
//   notes      per seat { odd: per triangle null | [planets], centre: per plate kind }:
//              what that seat found out; called: the same, called out to everyone
//   stations   per seat: the triangle they are at, or CENTRE_STATION
//   freeAt     per seat: when they may make their next move
//   callouts   [{ from, place, kind, at }]
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { BOT_NAMES } from "./verity-looks.js";

const LIGHT = "L";
const DARK = "D";
export const ROUND_COUNT = 3;
export const SEAT_COUNT = 4;
export const TRIANGLE_COUNT = 4;
const CORNER_COUNT = 3;
export const CENTRE_PLACE = 12;
export const PLATE_COUNT = 3;
const PLACE_COUNT = CENTRE_PLACE + PLATE_COUNT;
export const CENTRE_STATION = 4;

// The three rounds: shorter looks and less time. A look at a whole side (six planets, two odd
// ones to remember) lasts a second longer than one at the three over the plates, because there
// are two places to find and the second one is further off.
export const LEVELS = [
  {
    sideInsightMilliseconds: 6000, centreInsightMilliseconds: 5000,
    alignMilliseconds: 150000, centreMilliseconds: 90000, shiftMilliseconds: 30000,
  },
  {
    sideInsightMilliseconds: 4500, centreInsightMilliseconds: 3500,
    alignMilliseconds: 130000, centreMilliseconds: 80000, shiftMilliseconds: 27000,
  },
  {
    sideInsightMilliseconds: 3500, centreInsightMilliseconds: 2500,
    alignMilliseconds: 110000, centreMilliseconds: 70000, shiftMilliseconds: 24000,
  },
];

// Crossing the room takes this long; a second move at the same spot is quicker.
export const TRAVEL_MILLISECONDS = 700;
export const SAME_STATION_MILLISECONDS = 250;
// Long enough to watch the planets align and read the round's points.
const BREAK_MILLISECONDS = 6000;
const CENTURION_COUNT = 2;
const LIEUTENANT_HITS = 2;
// The next Centurions come this long after the last Lieutenant falls.
const WAVE_GAP_MILLISECONDS = 8000;
// In a party a person who stands still with a planet lets go of it after this long, so
// that the others can have it. A bot never keeps one for nothing, and alone nobody waits.
export const HOLD_MILLISECONDS = 15000;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;
const MAX_CALLOUTS = 20;

const BOT_STEP_MILLISECONDS = 2800;
const BOT_STEP_RANGE = 1200;

// How the 1000 points of a round are shared out, and what a shift gone wrong costs.
export const PAIR_POINTS = 300;
export const CENTRE_POINTS = 400;
export const SLIP_COST = 50;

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

// The drawn data of the round in play (the last round once the game is over).
function roundData(state) {
  return state.fixed.rounds[Math.min(state.round, ROUND_COUNT - 1)];
}

// The level (its times) of the round in play.
function levelOf(state) {
  return LEVELS[Math.min(state.round, ROUND_COUNT - 1)];
}

// Whether a round is being played right now.
export function isLive(state) {
  return state.phase === "align" || state.phase === "centre";
}

// Whether a person plays this seat.
export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

export function isPlatePlace(place) {
  return place >= CENTRE_PLACE;
}

export function triangleOf(place) {
  return Math.floor(place / CORNER_COUNT);
}

// The matching triangle across the walkway: near with near, far with far.
export function facingTriangle(triangle) {
  if (triangle % 2 === 0) {
    return triangle + 1;
  }
  return triangle - 1;
}

// The kind that belongs on a triangle's side: Light left, Dark right.
export function sideKind(triangle) {
  if (triangle % 2 === 0) {
    return LIGHT;
  }
  return DARK;
}

// Both triangles on the same side of the room as this one, the near one first.
export function trianglesBeside(triangle) {
  const near = triangle % 2;
  return [near, near + 2];
}

export function otherKind(kind) {
  if (kind === LIGHT) {
    return DARK;
  }
  return LIGHT;
}

export function placesOfTriangle(triangle) {
  return [0, 1, 2].map((corner) => {
    return triangle * CORNER_COUNT + corner;
  });
}

// The planets on a triangle that belong on the other side.
function oddPlanetsOn(state, triangle) {
  const kinds = roundData(state).kinds;
  return placesOfTriangle(triangle).map((place) => {
    return state.planets[place];
  }).filter((planet) => {
    return kinds[planet] !== sideKind(triangle);
  });
}

// Whether both near triangles (pair 0) or both far ones (pair 1) are right.
function isPairAligned(state, pair) {
  return oddPlanetsOn(state, pair * 2).length === 0 && oddPlanetsOn(state, pair * 2 + 1).length === 0;
}

// A small wobble in the bots' timing. It depends only on the numbers given and
// never draws from the game's random source.
function jitter(state, seat) {
  return hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${state.botSteps[seat]}`) % (BOT_STEP_RANGE + 1);
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Draws one round: one odd planet per triangle, and the three centre planets.
function drawRound(random) {
  const kinds = [];
  for (let triangle = 0; triangle < TRIANGLE_COUNT; triangle += 1) {
    const oddCorner = randomInteger(random, CORNER_COUNT);
    for (let corner = 0; corner < CORNER_COUNT; corner += 1) {
      let kind = sideKind(triangle);
      if (corner === oddCorner) {
        kind = otherKind(kind);
      }
      kinds.push(kind);
    }
  }
  const mainKind = [LIGHT, DARK][randomInteger(random, 2)];
  const centreKinds = shuffle([mainKind, mainKind, otherKind(mainKind)], random);
  return { kinds, centreKinds };
}

// Reads the context a party gives, { h: how many people, n: their names, s: 1 when a kill
// shows both triangles of its side }. A party saved before that rule has no `s`: its bots
// knew only one triangle from a kill, and its replay has to play out as it did then.
// Anything else is a game for one, with no bots.
function readContext(context) {
  const isParty = context !== null && typeof context === "object" && Number.isInteger(context.h);
  if (!isParty) {
    return { isParty: false, humanCount: 1, givenNames: ["You"], isSideInsight: true };
  }
  let givenNames = [];
  if (Array.isArray(context.n)) {
    givenNames = context.n;
  }
  const humanCount = Math.max(1, Math.min(SEAT_COUNT, context.h));
  return { isParty: true, humanCount, givenNames, isSideInsight: context.s === 1 };
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isParty, humanCount, givenNames, isSideInsight } = readContext(context);
  const botSeed = random();
  const botNames = shuffle(BOT_NAMES, random);
  const rounds = LEVELS.map(() => {
    return drawRound(random);
  });
  let seatCount = 1;
  if (isParty) {
    seatCount = SEAT_COUNT;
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
    fixed: { isParty, seatCount, botSeed, names, isSideInsight, rounds },
    humans,
    t: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    phaseAt: 0,
    endsAt: null,
    breakEndsAt: null,
    freeAt: filled(seatCount, 0),
    botSteps: filled(seatCount, 0),
  };
  layOutRound(state);
  return state;
}

// Notes with nothing in them yet.
function blankNotes() {
  return { odd: filled(TRIANGLE_COUNT, null), centre: filled(PLATE_COUNT, null) };
}

// Two Centurions, and no Lieutenants until they are down.
function freshWave() {
  return { centurions: CENTURION_COUNT, lieutenants: filled(TRIANGLE_COUNT, 0), nextAt: null };
}

// Puts everything where it is at the start of the round in play.
function layOutRound(state) {
  const seatCount = state.fixed.seatCount;
  state.planets = [...Array(CENTRE_PLACE).keys()];
  state.plates = filled(PLATE_COUNT, null);
  state.wave = freshWave();
  state.hands = filled(seatCount, null);
  state.shift = null;
  state.lastShift = null;
  state.slips = 0;
  state.insight = filled(seatCount, null);
  state.notes = filled(seatCount, null).map(blankNotes);
  state.called = blankNotes();
  state.stations = filled(seatCount, CENTRE_STATION);
  state.callouts = [];
  state.botAt = filled(seatCount, null);
}

// ---------------------------------------------------------------------------
// Rounds and phases starting and ending
// ---------------------------------------------------------------------------

// Whether the next round may start: the first one always, and one after a break when the
// break is over. Somebody alone has nobody to wait for and may cut the break short.
function canStartRound(state, time) {
  if (state.phase === "break") {
    return time >= state.breakEndsAt || !state.fixed.isParty;
  }
  return state.phase === "intro";
}

// Starts the round in play at `time`.
function startRound(state, time) {
  layOutRound(state);
  state.phase = "align";
  state.phaseAt = time;
  state.endsAt = time + levelOf(state).alignMilliseconds;
  state.breakEndsAt = null;
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    state.freeAt[seat] = time;
    scheduleBot(state, seat, time);
  }
}

// All four triangles are right: a new wave comes and the centre can be read.
function startCentre(state, time) {
  state.phase = "centre";
  state.phaseAt = time;
  state.endsAt = time + levelOf(state).centreMilliseconds;
  state.wave = freshWave();
  state.hands = filled(state.fixed.seatCount, null);
  state.insight = filled(state.fixed.seatCount, null);
}

// Ends the round. reason: null (the planets align), "time" or "collision". Where the
// planets hang stays as it is until the next round, so that everyone can look at them.
function finishRound(state, time, reason) {
  let pairs = 2;
  if (state.phase === "align") {
    pairs = [0, 1].filter((pair) => {
      return isPairAligned(state, pair);
    }).length;
  }
  let outcome = "wipe";
  let base = PAIR_POINTS * pairs;
  if (reason === null) {
    outcome = "won";
    base += CENTRE_POINTS;
  }
  base = Math.max(0, base - SLIP_COST * state.slips);
  state.results[state.round] = { outcome, reason, base, pairs, slips: state.slips };
  state.round += 1;
  state.endsAt = null;
  state.shift = null;
  state.wave = { centurions: 0, lieutenants: filled(TRIANGLE_COUNT, 0), nextAt: null };
  state.insight = filled(state.fixed.seatCount, null);
  state.hands = filled(state.fixed.seatCount, null);
  state.botAt = filled(state.fixed.seatCount, null);
  if (state.round >= ROUND_COUNT) {
    state.phase = "done";
    return;
  }
  state.phase = "break";
  state.breakEndsAt = time + BREAK_MILLISECONDS;
}

// The phase's time is up. Planets already on their way still arrive first; if
// that doesn't save it, all the planets come together.
export function endPhase(state, time) {
  const phase = state.phase;
  if (state.shift !== null) {
    endShift(state, time);
  }
  if (state.phase === phase) {
    finishRound(state, time, "time");
  }
}

// ---------------------------------------------------------------------------
// Planetary Shift
// ---------------------------------------------------------------------------

// Planetary Shift runs out (or its shard is shot) and the planets move.
export function endShift(state, time) {
  const moves = state.shift.moves;
  state.shift = null;
  if (state.phase === "align") {
    swapPlanets(state, moves, time);
  } else {
    fillPlates(state, moves, time);
  }
}

// The moves that work: a planet can only go where the planet already there is
// leaving too, and that one's own move has to work as well.
export function workingMoves(moves) {
  let working = moves;
  let isChanged = true;
  while (isChanged) {
    const leaving = working.map((move) => {
      return move.from;
    });
    const kept = working.filter((move) => {
      return leaving.includes(move.to);
    });
    isChanged = kept.length !== working.length;
    working = kept;
  }
  return working;
}

// Moves the side planets that can move. A planet that has to go back, or lands on
// the wrong side, makes the shift a slip. All four triangles right opens the centre.
function swapPlanets(state, moves, time) {
  const working = workingMoves(moves);
  for (const move of working) {
    state.planets[move.to] = move.planet;
  }
  const returned = moves.filter((move) => {
    return !working.includes(move);
  });
  const kinds = roundData(state).kinds;
  const isMisplaced = working.some((move) => {
    return kinds[move.planet] !== sideKind(triangleOf(move.to));
  });
  state.lastShift = {
    at: time,
    moved: working.map((move) => { return move.to; }),
    returned: returned.map((move) => { return move.from; }),
  };
  refreshInsights(state);
  if (returned.length > 0 || isMisplaced) {
    state.slips += 1;
  }
  if (isPairAligned(state, 0) && isPairAligned(state, 1)) {
    startCentre(state, time);
    return;
  }
  forgetWrongNotes(state, moves);
}

// The kind of the planet over each of these places right now, as [{ place, kind }].
function lightsOver(state, places) {
  const kinds = roundData(state).kinds;
  return places.map((place) => {
    return { place, kind: kinds[state.planets[place]] };
  });
}

// Whoever still has Insight when the planets move sees what hangs over the same places now.
function refreshInsights(state) {
  for (const insight of state.insight) {
    if (insight !== null) {
      insight.lights = lightsOver(state, insight.lights.map((light) => { return light.place; }));
    }
  }
}

// What was called about a pair the shift touched no longer counts unless it came
// out right. A seat's own notes stay true (a planet never changes kind), except
// that planets which came across are new to it.
function forgetWrongNotes(state, moves) {
  for (const pair of [0, 1]) {
    const isTouched = moves.some((move) => {
      return Math.floor(triangleOf(move.from) / 2) === pair;
    });
    if (!isTouched || isPairAligned(state, pair)) {
      continue;
    }
    for (const triangle of [pair * 2, pair * 2 + 1]) {
      state.called.odd[triangle] = null;
      const hasNewPlanet = state.lastShift.moved.some((place) => {
        return triangleOf(place) === triangle;
      });
      if (!hasNewPlanet) {
        continue;
      }
      for (const notes of state.notes) {
        notes.odd[triangle] = null;
      }
    }
  }
}

// Brings the chosen side planets over the plates, and with three right ones the round is
// won. A wrong kind wipes the team; a plate still without one sends them all home, to try again.
function fillPlates(state, moves, time) {
  const data = roundData(state);
  const isWrong = moves.some((move) => {
    return data.kinds[move.planet] !== data.centreKinds[move.to - CENTRE_PLACE];
  });
  if (isWrong) {
    finishRound(state, time, "collision");
    return;
  }
  if (moves.length < PLATE_COUNT) {
    state.lastShift = { at: time, moved: [], returned: moves.map((move) => { return move.from; }) };
    state.slips += 1;
    return;
  }
  for (const move of moves) {
    state.plates[move.to - CENTRE_PLACE] = move.planet;
  }
  state.lastShift = { at: time, moved: moves.map((move) => { return move.to; }), returned: [] };
  finishRound(state, time, null);
}

// ---------------------------------------------------------------------------
// The moves of a guardian. Each returns whether it was legal.
// ---------------------------------------------------------------------------

// Drops one Centurion. The second one brings a Lieutenant to every triangle.
function shootCenturion(state) {
  if (state.wave.centurions === 0) {
    return false;
  }
  state.wave.centurions -= 1;
  if (state.wave.centurions === 0) {
    state.wave.lieutenants = filled(TRIANGLE_COUNT, LIEUTENANT_HITS);
  }
  return true;
}

// Hits the Lieutenant on a triangle. The killing blow gives Planetary Insight, for that seat
// only: both triangles on his side of the room light up, or the three middle planets once the
// centre is open. A second kill while Insight still runs starts the full time again, and one on
// the other side shows that side instead.
function shootLieutenant(state, seat, triangle, time) {
  if (state.wave.lieutenants[triangle] === 0) {
    return false;
  }
  state.wave.lieutenants[triangle] -= 1;
  if (state.wave.lieutenants[triangle] > 0) {
    return true;
  }
  let lights = [];
  let place = triangle * CORNER_COUNT;
  let duration = levelOf(state).sideInsightMilliseconds;
  if (state.phase === "align") {
    let shownTriangles = [triangle];
    if (state.fixed.isSideInsight) {
      shownTriangles = trianglesBeside(triangle);
    }
    lights = lightsOver(state, shownTriangles.flatMap(placesOfTriangle));
    for (const shownTriangle of shownTriangles) {
      state.notes[seat].odd[shownTriangle] = oddPlanetsOn(state, shownTriangle);
    }
  } else {
    const data = roundData(state);
    place = CENTRE_PLACE;
    duration = levelOf(state).centreInsightMilliseconds;
    lights = data.centreKinds.map((kind, plate) => {
      return { place: CENTRE_PLACE + plate, kind };
    });
    state.notes[seat].centre = data.centreKinds.slice();
  }
  state.insight[seat] = { place, lights, until: time + duration };
  const isWaveOver = state.wave.lieutenants.every((hitsLeft) => {
    return hitsLeft === 0;
  });
  if (isWaveOver) {
    state.wave.nextAt = time + WAVE_GAP_MILLISECONDS;
  }
  return true;
}

// The next Centurions walk in, so nobody is stuck after forgetting what they saw.
export function startNextWave(state) {
  state.wave = freshWave();
}

// Takes the planet over a place. A planet somebody already sent on its way is called
// back, and taking another planet lets go of the one held before.
function take(state, seat, place, time) {
  const planet = state.planets[place];
  const isHeld = state.hands.some((hand) => {
    return hand !== null && hand.planet === planet;
  });
  if (isHeld) {
    return false;
  }
  if (state.shift !== null) {
    state.shift.moves = state.shift.moves.filter((move) => {
      return move.planet !== planet;
    });
    if (state.shift.moves.length === 0) {
      state.shift = null;
    }
  }
  let until = null;
  if (state.fixed.isParty && isHuman(state, seat)) {
    until = time + HOLD_MILLISECONDS;
  }
  state.hands[seat] = { planet, from: place, until };
  return true;
}

// Lets go of the planet a seat holds. It never left its place, so anyone can take it again.
export function letGo(state, seat) {
  if (state.hands[seat] === null) {
    return false;
  }
  state.hands[seat] = null;
  return true;
}

// Sends the held planet to a place: a corner of the matching triangle opposite
// while the sides are sorted, or a plate once the centre is open. The first one
// starts Planetary Shift.
function send(state, seat, place, time) {
  const hand = state.hands[seat];
  if (hand === null) {
    return false;
  }
  if (state.phase === "align") {
    if (isPlatePlace(place) || triangleOf(place) !== facingTriangle(triangleOf(hand.from))) {
      return false;
    }
  } else if (!isPlatePlace(place)) {
    return false;
  }
  let moves = [];
  if (state.shift !== null) {
    moves = state.shift.moves;
  }
  const isSpotTaken = moves.some((move) => {
    return move.to === place;
  });
  if (isSpotTaken) {
    return false;
  }
  if (state.shift === null) {
    state.shift = { endsAt: time + levelOf(state).shiftMilliseconds, moves };
  }
  moves.push({ planet: hand.planet, from: hand.from, to: place, seat });
  state.hands[seat] = null;
  return true;
}

// Whether the shard that ends Planetary Shift early is there: at least one full swap,
// or a planet for every plate.
export function isShardUp(state) {
  if (state.shift === null) {
    return false;
  }
  if (state.phase === "centre") {
    return state.shift.moves.length === PLATE_COUNT;
  }
  return state.shift.moves.length >= 2;
}

// Tells everyone what a place is: "the odd one is here" on a triangle (no kind),
// or a centre planet's kind. It isn't checked: a person can be wrong.
function call(state, seat, place, kind, time) {
  if (!state.fixed.isParty) {
    return false;
  }
  let heardKind = null;
  if (isPlatePlace(place)) {
    if (state.phase !== "centre" || (kind !== LIGHT && kind !== DARK)) {
      return false;
    }
    state.called.centre[place - CENTRE_PLACE] = kind;
    heardKind = kind;
  } else {
    if (state.phase !== "align" || kind !== undefined) {
      return false;
    }
    state.called.odd[triangleOf(place)] = [state.planets[place]];
  }
  state.callouts.push({ from: seat, place, kind: heardKind, at: time });
  state.callouts = state.callouts.slice(-MAX_CALLOUTS);
  return true;
}

// Hands a seat over to a bot. A planet in its hand is let go.
function replaceWithBot(state, seat, time) {
  if (!state.fixed.isParty || !state.humans.includes(seat)) {
    return false;
  }
  state.humans = state.humans.filter((human) => {
    return human !== seat;
  });
  state.hands[seat] = null;
  if (isLive(state)) {
    state.botAt[seat] = time + BOT_STEP_MILLISECONDS;
  }
  return true;
}

// Where a guardian has to be for a move, or null when it works from anywhere.
function stationFor(action) {
  if (action.k === "centurion") {
    return CENTRE_STATION;
  }
  if (action.k === "lieutenant") {
    return action.n;
  }
  if (action.k === "shard" || action.k === "drop") {
    return null;
  }
  if (isPlatePlace(action.p)) {
    return CENTRE_STATION;
  }
  return triangleOf(action.p);
}

// Whether the numbers in a move point at something that exists.
function isInRange(action) {
  if (action.k === "lieutenant") {
    return Number.isInteger(action.n) && action.n >= 0 && action.n < TRIANGLE_COUNT;
  }
  if (action.k === "centurion" || action.k === "shard" || action.k === "drop") {
    return true;
  }
  return Number.isInteger(action.p) && action.p >= 0 && action.p < PLACE_COUNT;
}

// Does one move for a seat, for a person or a bot. Changes the state it is
// given and returns whether the move was legal.
export function performAction(state, action, time) {
  const seat = action.g;
  if (action.k === "w") {
    return true;
  }
  if (action.k === "go") {
    if (!canStartRound(state, time)) {
      return false;
    }
    startRound(state, time);
    return true;
  }
  if (action.k === "bot") {
    return replaceWithBot(state, action.h, time);
  }
  if (!isLive(state) || !isInRange(action)) {
    return false;
  }
  if (action.k === "call") {
    return call(state, seat, action.p, action.v, time);
  }
  const station = stationFor(action);
  let readyAt = state.freeAt[seat];
  if (station !== null && station !== state.stations[seat]) {
    readyAt += TRAVEL_MILLISECONDS - SAME_STATION_MILLISECONDS;
  }
  if (time < readyAt || !doMove(state, action, time)) {
    return false;
  }
  if (station !== null) {
    state.stations[seat] = station;
  }
  state.freeAt[seat] = time + SAME_STATION_MILLISECONDS;
  return true;
}

// Does a move that has been checked for range and timing. Returns whether it was legal.
function doMove(state, action, time) {
  const seat = action.g;
  if (action.k === "centurion") {
    return shootCenturion(state);
  }
  if (action.k === "lieutenant") {
    return shootLieutenant(state, seat, action.n, time);
  }
  if (action.k === "take") {
    if (isPlatePlace(action.p)) {
      return false;
    }
    return take(state, seat, action.p, time);
  }
  if (action.k === "drop") {
    return letGo(state, seat);
  }
  if (action.k === "send") {
    return send(state, seat, action.p, time);
  }
  if (action.k === "shard" && isShardUp(state)) {
    endShift(state, time);
    return true;
  }
  return false;
}

// Books a bot's next step.
export function scheduleBot(state, seat, time) {
  if (isHuman(state, seat)) {
    return;
  }
  state.botAt[seat] = time + BOT_STEP_MILLISECONDS + jitter(state, seat);
  state.botSteps[seat] += 1;
}
