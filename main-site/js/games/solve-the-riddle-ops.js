// The heart of Solve the Riddle (the first encounter of the Sundered Doctrine dungeon):
// how a game is set up from its seed, what the state holds, and everything that can
// happen in it. solve-the-riddle-map.js holds the floor and its beams, and
// solve-the-riddle-rules.js, -bots.js and -view.js are built on this file. Everything
// here is pure: no DOM, no clock, no Math.random.
//
// FROM THE DUNGEON: the floor plan with every lens and socket. The great wheel shows a truth of
// three symbols with one missing, then two, then all three, and they're filled in order. A
// Truthspeaker Grim in one of the four side rooms gives away the next one. Each side room has a
// wheel with one symbol. The wheels stay as they are until the truth is whole, and so do the
// lights: one that has found its wheel shines on, and the next beam of the same truth starts from
// another main lens. Then every light goes out and the wheels change. A main lens is switched on by
// shooting the node above it. A Lens Bearer in every side room drops a spare lens for the empty
// sockets, and the next one only comes once that lens was picked up. You can carry one lens at
// a time. Turn a holder before you place the lens: one in the live beam breaks at its third
// turn. When a main lens goes out, the lenses its light went through are gone. A wrong wheel
// breaks them too and brings a Tormentor. Six right beams in all. Three players.
// OUR OWN CHOICES (never call these dungeon facts): every number of milliseconds, hits and
// points below, a time limit per beam, one light at a time besides the locked ones, that nothing at
// all can touch a locked light, that a truth of three asks for the left rooms first (see LIGHTS SIDE
// BY SIDE in the map), how the Tormentor walks, that the Truthspeaker and the Lens Bearers don't fight
// back, which wrong symbols the other wheels show, three of the doorways (see the map), and that
// the lower right room, which always takes three lenses, is wanted exactly once a game and never first. In the
// dungeon the first turn of a main lens starts it all; here that is the move "go".
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, seatCount, botSeed, names, truths: three lists of three
//              symbols, and beams: six of { truth, slot, symbols: per side room, speakerRoom,
//              turns: how every node points when the truth begins }. All beams of a truth have
//              the same symbols and turns
//   humans     seats played by people; the other seats of a party are bots
//   t          the last time the state was brought up to
//   phase      "intro" | "beam" | "done"
//   round      which beam is wanted, 0 to 5; 6 when done
//   results    per round null | { outcome "won"|"lost", base, wrongs, slips }
//   openAt     when this beam's wheels have settled (after "go" too); endsAt: when it is lost
//   locks      the lights that stay on until the truth is whole: a list of { round, main, path
//              (the nodes from the main lens on), room, isMoved (see wayThatLeavesRoom) }
//   turns      per node of the map: which of its exits it points to
//   lenses     per node null | { liveTurns }: a lens in a socket, and how often it was turned
//              in the live beam
//   turnedAt   per node null | when a person last turned it on this beam
//   placedAt   null | when the last lens was put into a socket on this beam
//   lit        null | the main lens that shines, besides the locked ones
//   speaker    null | { hits }: the Truthspeaker Grim, while he lives
//   isRevealed whether he has given away the symbol
//   bearers    per side room { hits, backAt }: hits is 0 while it is gone, and backAt is
//              null until its lens has been picked up
//   dropped    per side room: whether a lens lies there
//   tormentor  null | { area, hits, moveAt, strikeAt }
//   areas      per seat: where they stand; carrying: per seat, whether they hold a lens
//   walks      per seat null | { to, at }: on the way to area `to`, in the next area on at `at`
//   call       null | { main, seat, at }: a bot said that every lens stands right for this main
//              lens, and leaves its light to a person for a while
//   seen       per seat: the side rooms whose wheel they have seen since it changed
//   searched   per seat: the side rooms they have been in on this beam (the Truthspeaker moves
//              after every beam, the wheels don't)
//   wrongs, slips   wrong wheels and other mistakes on this beam
//   dazedUntil per seat: when somebody who was hit can move again
//   lastEvent  null | { kind, seat, at }: the last thing worth telling
//   freeAt     per seat: when they may make their next move
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { AREA_NAMES, CENTRE, L1, L2, MAIN_COUNT, nextArea, NODES, R1, R2, ROOMS, stepsBetween, traceBeam, wayThatLeavesRoom } from "./solve-the-riddle-map.js";
import { BOT_NAMES } from "./verity-looks.js";

// The symbols by their short names, and what players call them.
export const SYMBOL_NAMES = {
  darkness: "Darkness",
  drink: "Drink",
  enter: "Enter",
  give: "Give",
  guardian: "Guardian",
  hive: "Hive",
  kill: "Kill",
  light: "Light",
  pyramid: "Pyramid",
  queen: "Witch Queen",
  stop: "Stop",
  traveler: "Traveler",
  witness: "Witness",
  worm: "Worm",
  worship: "Worship",
};

// The truths players have written down from the dungeon.
export const TRUTHS = [
  ["guardian", "kill", "witness"],
  ["guardian", "worship", "traveler"],
  ["guardian", "worship", "light"],
  ["guardian", "enter", "pyramid"],
  ["hive", "worship", "worm"],
  ["hive", "worship", "darkness"],
  ["traveler", "give", "guardian"],
  ["traveler", "give", "light"],
  ["pyramid", "give", "darkness"],
  ["pyramid", "kill", "worm"],
  ["pyramid", "drink", "worm"],
  ["pyramid", "stop", "queen"],
  ["pyramid", "stop", "guardian"],
  ["darkness", "stop", "queen"],
];

export const TRUTH_COUNT = 3;
export const ROUND_COUNT = 6;
export const SEAT_COUNT = 3;

export const STEP_MILLISECONDS = 700;
export const HAND_MILLISECONDS = 350;
export const SHOT_MILLISECONDS = 250;
export const SETTLE_MILLISECONDS = 2600;
export const BEAM_MILLISECONDS = 300000;
export const SPEAKER_HITS = 5;
export const BEARER_HITS = 3;
export const BEARER_BACK_MILLISECONDS = 9000;
export const MOST_LIVE_TURNS = 3;
export const SOLO_TORMENTOR_HITS = 16;
export const TEAM_TORMENTOR_HITS = 30;
export const TORMENTOR_STEP_MILLISECONDS = 2800;
export const TORMENTOR_WINDUP_MILLISECONDS = 2200;
export const DAZED_MILLISECONDS = 1800;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;

// How long a bot thinks before each step, and how much that varies. Around a single person
// bots take their time, so that they don't do everything before the person can.
const BOT_STEP_MILLISECONDS = 1500;
const LONE_PERSON_BOT_STEP_MILLISECONDS = 3600;
const BOT_STEP_RANGE = 900;

// The points of a beam (1000 at most) lose this much for each wrong wheel and each
// other mistake.
const MOST_POINTS = 1000;
const WRONG_COST = 200;
const SLIP_COST = 75;

// What a shot can be aimed at: action n of "shoot".
export const TARGETS = ["speaker", "bearer", "tormentor"];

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

// Whether the game is being played right now.
export function isLive(state) {
  return state.phase === "beam";
}

export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// The drawn data of the beam in play, or null at the end.
export function beamData(state) {
  if (state.round >= ROUND_COUNT) {
    return null;
  }
  return state.fixed.beams[state.round];
}

// The symbol the great wheel wants now.
export function wantedSymbol(state) {
  const data = beamData(state);
  return state.fixed.truths[data.truth][data.slot];
}

// The side room whose wheel shows a symbol, or null.
export function roomWith(state, symbol) {
  const index = beamData(state).symbols.indexOf(symbol);
  if (index === -1) {
    return null;
  }
  return ROOMS[index];
}

// Which truth the great wheel shows; the last one stays up at the end.
export function truthIndex(state) {
  return state.fixed.beams[Math.min(state.round, ROUND_COUNT - 1)].truth;
}

// The symbols of one truth as the great wheel has them now, null for each still missing.
export function shownTruth(state, truth) {
  const missing = state.fixed.beams.slice(state.round).filter((beam) => {
    return beam.truth === truth;
  });
  return state.fixed.truths[truth].map((symbol, slot) => {
    const isMissing = missing.some((beam) => {
      return beam.slot === slot;
    });
    if (isMissing) {
      return null;
    }
    return symbol;
  });
}

// Whether the beam in play is the first of its truth, so that the wheels have just changed.
export function isFirstOfTruth(state) {
  const { beams } = state.fixed;
  return state.round === 0 || state.round >= ROUND_COUNT || beams[state.round].truth !== beams[state.round - 1].truth;
}

// Every node a locked light goes through.
export function lockedNodes(state) {
  return state.locks.flatMap((lock) => {
    return lock.path;
  });
}

// Whether a locked light goes through a node, so that nothing about it can change.
export function isLocked(state, node) {
  return state.locks.some((lock) => {
    return lock.path.includes(node);
  });
}

// Whether a locked light shines on a side room's wheel.
export function isRoomLit(state, room) {
  return state.locks.some((lock) => {
    return lock.room === room;
  });
}

// Whether some truth fits what is shown when this symbol goes into the slot.
export function isPossible(shown, slot, symbol) {
  return TRUTHS.some((truth) => {
    return truth[slot] === symbol && shown.every((known, index) => {
      return known === null || truth[index] === known;
    });
  });
}

// Whether a node holds a lens: main and fixed ones always do.
export function hasLens(state, node) {
  return NODES[node].kind !== "socket" || state.lenses[node] !== null;
}

// Where the light of a main lens goes, or would go, as traceBeam gives it.
export function beamFrom(state, main) {
  return traceBeam(main, state.turns, (node) => {
    return hasLens(state, node);
  }, (node) => {
    return isLocked(state, node);
  });
}

// The beam as it shines now besides the locked ones, or null when no such light is on.
export function liveBeam(state) {
  if (state.lit === null) {
    return null;
  }
  return beamFrom(state, state.lit);
}

// The hits a Tormentor takes.
export function tormentorHits(state) {
  if (state.fixed.isParty) {
    return TEAM_TORMENTOR_HITS;
  }
  return SOLO_TORMENTOR_HITS;
}

// Sets when a bot takes its next step. Does nothing for a person's seat. The wobble in
// the time depends only on the seed, the beam, the seat and the step.
export function scheduleBot(state, seat, time) {
  if (isHuman(state, seat) || !isLive(state)) {
    state.botAt[seat] = null;
    return;
  }
  const from = Math.max(time, state.openAt, state.dazedUntil[seat], state.freeAt[seat]);
  const jitter = hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${state.botSteps[seat]}`) % (BOT_STEP_RANGE + 1);
  let pause = BOT_STEP_MILLISECONDS;
  if (state.humans.length === 1) {
    pause = LONE_PERSON_BOT_STEP_MILLISECONDS;
  }
  state.botAt[seat] = from + pause + jitter;
  state.botSteps[seat] += 1;
}

// Notes something for the screen to tell.
export function noteEvent(state, kind, seat, time) {
  state.lastEvent = { kind, seat, at: time };
}

// A mistake: it costs points, but in a party only a person's mistakes count.
function slip(state, kind, seat, time) {
  noteEvent(state, kind, seat, time);
  if (isHuman(state, seat)) {
    state.slips += 1;
  }
}

// Somebody who stands in a side room has seen its wheel, and whether the Truthspeaker is there.
function lookAtWheel(state, seat) {
  const area = state.areas[seat];
  if (!ROOMS.includes(area)) {
    return;
  }
  if (!state.seen[seat].includes(area)) {
    state.seen[seat].push(area);
  }
  if (!state.searched[seat].includes(area)) {
    state.searched[seat].push(area);
  }
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Which slots of a truth are missing: one in the first, two in the second, all in the third.
function drawMissing(index, random) {
  const slots = shuffle([0, 1, 2], random).slice(0, index + 1);
  return slots.sort((first, second) => {
    return first - second;
  });
}

// Which side rooms the beams of each truth have to reach, as three lists. All lights of a truth
// shine side by side, so the order matters: see LIGHTS SIDE BY SIDE at the top of the map. The
// lower right room takes three lenses whichever way you go, the others two, so every game wants
// it exactly once, and never first. Two of the other rooms come twice and one once. This way a
// score depends on the player and not on the seed.
function drawRooms(random) {
  const lefts = shuffle([L1, L2], random);
  if (randomInteger(random, 2) === 0) {
    const [first, ...pair] = shuffle([L1, L2, R2], random);
    return [[first], pair, [...lefts, R1]];
  }
  const [partner, other] = shuffle([L1, L2], random);
  const [first] = shuffle([other, R2], random);
  return [[first], shuffle([partner, R1], random), [...lefts, R2]];
}

// Whether a symbol on another wheel could be taken for a wanted one by its lore: at some beam of
// the truth where something of it is already known, it would make a truth as well.
function isMisleading(truth, missing, symbol) {
  return missing.some((slot) => {
    const shown = truth.map((own, index) => {
      if (missing.includes(index) && index >= slot) {
        return null;
      }
      return own;
    });
    const isAnythingKnown = shown.some((own) => {
      return own !== null;
    });
    return isAnythingKnown && isPossible(shown, slot, symbol);
  });
}

// The symbols of the four side wheels for a whole truth: every missing one in the room its beam
// has to reach, and others in the rest. Those others are never of this truth and never mislead,
// so that somebody who knows the lore doesn't need the Truthspeaker once a symbol is known.
function drawWheels(truth, missing, rooms, random) {
  const others = shuffle(Object.keys(SYMBOL_NAMES), random).filter((symbol) => {
    return !truth.includes(symbol) && !isMisleading(truth, missing, symbol);
  });
  return ROOMS.map((room, index) => {
    if (rooms.includes(room)) {
      return truth[missing[rooms.indexOf(room)]];
    }
    return others[index];
  });
}

// Draws the six beams of the three truths.
function drawBeams(truths, random) {
  const beams = [];
  const rooms = drawRooms(random);
  truths.forEach((truth, index) => {
    const missing = drawMissing(index, random);
    const symbols = drawWheels(truth, missing, rooms[index], random);
    const turns = NODES.map((node) => {
      return randomInteger(random, node.exits.length);
    });
    for (const slot of missing) {
      beams.push({ truth: index, slot, symbols, speakerRoom: ROOMS[randomInteger(random, ROOMS.length)], turns });
    }
  });
  return beams;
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
  return { isParty: true, humanCount: Math.max(1, Math.min(SEAT_COUNT, context.h)), givenNames };
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isParty, humanCount, givenNames } = readContext(context);
  const botSeed = random();
  const botNames = shuffle(BOT_NAMES, random);
  const truths = shuffle(TRUTHS, random).slice(0, TRUTH_COUNT);
  const beams = drawBeams(truths, random);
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
  return {
    fixed: { isParty, seatCount, botSeed, names, truths, beams },
    humans,
    t: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    openAt: 0,
    endsAt: null,
    locks: [],
    turns: beams[0].turns,
    turnedAt: filled(NODES.length, null),
    lenses: filled(NODES.length, null),
    placedAt: null,
    lit: null,
    speaker: null,
    isRevealed: false,
    bearers: ROOMS.map(() => {
      return { hits: BEARER_HITS, backAt: null };
    }),
    dropped: filled(ROOMS.length, false),
    tormentor: null,
    areas: filled(seatCount, CENTRE),
    walks: filled(seatCount, null),
    call: null,
    carrying: filled(seatCount, false),
    seen: names.map(() => {
      return [];
    }),
    searched: names.map(() => {
      return [];
    }),
    wrongs: 0,
    slips: 0,
    dazedUntil: filled(seatCount, 0),
    lastEvent: null,
    freeAt: filled(seatCount, 0),
    botAt: filled(seatCount, null),
    botSteps: filled(seatCount, 0),
  };
}

// ---------------------------------------------------------------------------
// Beams starting and ending
// ---------------------------------------------------------------------------

// The room is set for a new truth: every light goes out, every placed lens is gone, the holders
// turn and the side wheels change.
function startTruth(state) {
  state.locks = [];
  state.lit = null;
  state.turns = [...beamData(state).turns];
  state.lenses = filled(NODES.length, null);
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    state.seen[seat] = [];
  }
}

// The next beam begins. Within a truth everything stays as it stands: the wheels, the lights that
// are locked, the lenses and the holders. Only the Truthspeaker comes back. People stay where they
// are and keep what they carry.
function startBeam(state, time) {
  if (isFirstOfTruth(state)) {
    startTruth(state);
  }
  state.phase = "beam";
  state.openAt = time;
  state.endsAt = time + BEAM_MILLISECONDS;
  state.turnedAt = filled(NODES.length, null);
  state.placedAt = null;
  state.speaker = { hits: SPEAKER_HITS };
  state.isRevealed = false;
  state.call = null;
  state.tormentor = null;
  state.wrongs = 0;
  state.slips = 0;
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    state.freeAt[seat] = Math.max(time, state.freeAt[seat]);
    state.searched[seat] = [];
    lookAtWheel(state, seat);
    scheduleBot(state, seat, time);
  }
}

// Writes the beam's result and goes on to the next one, or ends the game.
function finishBeam(state, outcome, base, time) {
  state.results[state.round] = { outcome, base, wrongs: state.wrongs, slips: state.slips };
  state.round += 1;
  if (state.round < ROUND_COUNT) {
    startBeam(state, time + SETTLE_MILLISECONDS);
    return;
  }
  state.phase = "done";
  state.endsAt = null;
  state.call = null;
  state.walks = filled(state.fixed.seatCount, null);
  state.tormentor = null;
  state.botAt = filled(state.fixed.seatCount, null);
}

// Time is up: the symbol fills in by itself, and the beam is lost.
export function endTime(state, time) {
  noteEvent(state, "late", 0, time);
  finishBeam(state, "lost", 0, time);
}

// ---------------------------------------------------------------------------
// Light and lenses
// ---------------------------------------------------------------------------

// Takes away the lenses the light goes through, and switches it off.
function goDark(state) {
  const beam = liveBeam(state);
  if (beam === null) {
    return;
  }
  for (const node of beam.path) {
    state.lenses[node] = null;
  }
  state.lit = null;
}

// The side rooms the truth still asks for after the beam in play, in order.
function laterRooms(state) {
  const { beams, truths } = state.fixed;
  return beams.slice(state.round + 1).filter((beam) => {
    return beam.truth === beamData(state).truth;
  }).map((beam) => {
    return ROOMS[beam.symbols.indexOf(truths[beam.truth][beam.slot])];
  });
}

// The light that has just reached the right wheel stays on, and its way is locked. A way that
// would shut a later wheel off is changed for the shortest one that doesn't; its lenses move over.
function lockBeam(state, beam) {
  const { room } = beam.end;
  const { path, turns, isMoved } = wayThatLeavesRoom(room, beam.path, state.turns, lockedNodes(state), laterRooms(state));
  if (isMoved) {
    for (const node of beam.path) {
      state.lenses[node] = null;
    }
  }
  path.forEach((node, index) => {
    state.turns[node] = turns[index];
    if (NODES[node].kind === "socket") {
      state.lenses[node] = { liveTurns: 0 };
    }
  });
  state.locks.push({ round: state.round, main: path[0], path, room, isMoved });
  state.lit = null;
  // Everybody knows by now what that wheel shows: it's on the great wheel.
  for (const areas of state.seen) {
    if (!areas.includes(room)) {
      areas.push(room);
    }
  }
}

// Looks where the light has got to after something changed. The right wheel ends the beam;
// a wrong one breaks the lenses and calls a Tormentor. A wheel that is lit already does nothing.
function checkBeam(state, seat, time) {
  const beam = liveBeam(state);
  if (beam === null || beam.end.kind !== "wheel" || isRoomLit(state, beam.end.room)) {
    return;
  }
  if (beam.end.room === roomWith(state, wantedSymbol(state))) {
    const base = Math.max(0, MOST_POINTS - WRONG_COST * state.wrongs - SLIP_COST * state.slips);
    const wasLast = state.round + 1 === ROUND_COUNT || state.fixed.beams[state.round + 1].truth !== beamData(state).truth;
    if (wasLast) {
      noteEvent(state, "truth", seat, time);
    } else {
      noteEvent(state, "right", seat, time);
    }
    lockBeam(state, beam);
    finishBeam(state, "won", base, time);
    return;
  }
  goDark(state);
  noteEvent(state, "wrong", seat, time);
  if (isHuman(state, seat)) {
    state.wrongs += 1;
  }
  if (state.tormentor === null) {
    state.tormentor = { area: CENTRE, hits: tormentorHits(state), moveAt: time + TORMENTOR_STEP_MILLISECONDS, strikeAt: null };
  }
}

// Shoots the node above a main lens: its light goes on, or off when it was on. Any other
// light goes out first, except the locked ones: those can't be switched and stay on.
function switchLight(state, seat, main, time) {
  if (state.areas[seat] !== CENTRE || isLocked(state, main)) {
    return false;
  }
  const wasLit = state.lit === main;
  goDark(state);
  if (!wasLit) {
    state.lit = main;
    checkBeam(state, seat, time);
  }
  return true;
}

// Turns a lens, or a holder that is still empty, to its next side. One in a locked light won't move.
function turnNode(state, seat, node, time) {
  if (NODES[node].kind === "fixed" || NODES[node].area !== state.areas[seat] || isLocked(state, node)) {
    return false;
  }
  const beam = liveBeam(state);
  const isInBeam = beam !== null && beam.path.includes(node);
  state.turns[node] = (state.turns[node] + 1) % NODES[node].exits.length;
  if (isHuman(state, seat)) {
    state.turnedAt[node] = time;
  }
  if (isInBeam && NODES[node].kind === "socket") {
    state.lenses[node].liveTurns += 1;
    if (state.lenses[node].liveTurns >= MOST_LIVE_TURNS) {
      state.lenses[node] = null;
      slip(state, "broke", seat, time);
      return true;
    }
  }
  checkBeam(state, seat, time);
  return true;
}

// Puts the lens somebody carries into an empty socket.
function placeLens(state, seat, node, time) {
  if (!state.carrying[seat] || NODES[node].kind !== "socket" || NODES[node].area !== state.areas[seat] || state.lenses[node] !== null) {
    return false;
  }
  state.carrying[seat] = false;
  state.lenses[node] = { liveTurns: 0 };
  state.placedAt = time;
  checkBeam(state, seat, time);
  return true;
}

// Picks up the lens that lies in the room. The next Lens Bearer is on its way from then on.
function takeLens(state, seat, time) {
  const room = ROOMS.indexOf(state.areas[seat]);
  if (room === -1 || !state.dropped[room] || state.carrying[seat]) {
    return false;
  }
  state.dropped[room] = false;
  state.carrying[seat] = true;
  state.bearers[room].backAt = time + BEARER_BACK_MILLISECONDS;
  return true;
}

// ---------------------------------------------------------------------------
// Friends and foes
// ---------------------------------------------------------------------------

// Shoots at the Truthspeaker, the Lens Bearer or the Tormentor in the same area.
function shoot(state, seat, target, time) {
  const area = state.areas[seat];
  const room = ROOMS.indexOf(area);
  if (target === "speaker") {
    if (state.speaker === null || beamData(state).speakerRoom !== area) {
      return false;
    }
    state.speaker.hits -= 1;
    if (state.speaker.hits === 0) {
      state.speaker = null;
      state.isRevealed = true;
      noteEvent(state, "revealed", seat, time);
    }
    return true;
  }
  if (target === "bearer") {
    if (room === -1 || state.bearers[room].hits === 0) {
      return false;
    }
    state.bearers[room].hits -= 1;
    if (state.bearers[room].hits === 0) {
      state.dropped[room] = true;
    }
    return true;
  }
  if (state.tormentor === null || state.tormentor.area !== area) {
    return false;
  }
  state.tormentor.hits -= 1;
  if (state.tormentor.hits === 0) {
    state.tormentor = null;
    noteEvent(state, "banished", seat, time);
  }
  return true;
}

// The next Lens Bearer comes into a side room.
export function returnBearer(state, room) {
  state.bearers[room] = { hits: BEARER_HITS, backAt: null };
}

// The Tormentor walks one area on towards the nearest Guardian, or raises its scythe when
// somebody is already there.
export function moveTormentor(state, time) {
  const { area } = state.tormentor;
  let nearest = state.areas[0];
  for (const place of state.areas) {
    if (stepsBetween(area, place) < stepsBetween(area, nearest)) {
      nearest = place;
    }
  }
  state.tormentor.area = nextArea(area, nearest);
  if (state.areas.includes(state.tormentor.area)) {
    state.tormentor.moveAt = null;
    state.tormentor.strikeAt = time + TORMENTOR_WINDUP_MILLISECONDS;
    return;
  }
  state.tormentor.moveAt = time + TORMENTOR_STEP_MILLISECONDS;
}

// Somebody on a walk comes into the next area on their way. They see its wheel in passing.
export function arrive(state, seat) {
  const { to, at } = state.walks[seat];
  state.areas[seat] = nextArea(state.areas[seat], to);
  state.walks[seat] = null;
  if (state.areas[seat] !== to) {
    state.walks[seat] = { to, at: at + STEP_MILLISECONDS };
  }
  lookAtWheel(state, seat);
}

// The scythe comes down: whoever is still in that area is knocked down, loses the lens they
// carry and gets no further on their walk. Setting off at the last moment doesn't help.
export function strike(state, time) {
  state.areas.forEach((area, seat) => {
    if (area === state.tormentor.area) {
      state.dazedUntil[seat] = time + DAZED_MILLISECONDS;
      state.carrying[seat] = false;
      state.walks[seat] = null;
      state.freeAt[seat] = time;
      slip(state, "struck", seat, time);
    }
  });
  state.tormentor.strikeAt = null;
  state.tormentor.moveAt = time + TORMENTOR_STEP_MILLISECONDS;
}

// ---------------------------------------------------------------------------
// Every move
// ---------------------------------------------------------------------------

// Whether a value is a whole number from 0 up to (not including) `count`.
function isIndex(value, count) {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// The moves of a seat. Each returns how long it takes in milliseconds, or null when it
// wasn't possible; the state is changed only when it was.
function performTurn(state, action, time) {
  const seat = action.g;
  if (action.k === "walk") {
    if (!isIndex(action.a, AREA_NAMES.length) || action.a === state.areas[seat]) {
      return null;
    }
    const steps = stepsBetween(state.areas[seat], action.a);
    state.walks[seat] = { to: action.a, at: time + STEP_MILLISECONDS };
    return steps * STEP_MILLISECONDS;
  }
  if (action.k === "shoot") {
    if (isIndex(action.n, TARGETS.length) && shoot(state, seat, TARGETS[action.n], time)) {
      return SHOT_MILLISECONDS;
    }
    return null;
  }
  let isDone = false;
  if (action.k === "take") {
    isDone = takeLens(state, seat, time);
  } else if (action.k === "light") {
    isDone = isIndex(action.n, MAIN_COUNT) && switchLight(state, seat, action.n, time);
  } else if (action.k === "turn") {
    isDone = isIndex(action.n, NODES.length) && turnNode(state, seat, action.n, time);
  } else if (action.k === "place") {
    isDone = isIndex(action.n, NODES.length) && placeLens(state, seat, action.n, time);
  }
  if (isDone) {
    return HAND_MILLISECONDS;
  }
  return null;
}

// A bot's call stands only as long as the light of its main lens would reach the right wheel.
function dropOldCall(state) {
  if (state.call === null) {
    return;
  }
  const { end } = beamFrom(state, state.call.main);
  if (end.kind !== "wheel" || end.room !== roomWith(state, wantedSymbol(state))) {
    state.call = null;
  }
}

// Makes one move on a state that is already up to `time`. Returns whether it was
// legal; the state is changed only then.
export function performAction(state, action, time) {
  if (action.k === "w") {
    return true;
  }
  if (action.k === "go") {
    if (state.phase !== "intro") {
      return false;
    }
    // The great wheel breaks up first, for as long as between two beams, so that every
    // beam's clock has the same settling time in it.
    startBeam(state, time + SETTLE_MILLISECONDS);
    return true;
  }
  if (action.k === "bot") {
    return handToBot(state, action.h, time);
  }
  const seat = action.g;
  if (!isLive(state) || time < state.openAt || time < state.freeAt[seat] || time < state.dazedUntil[seat]) {
    return false;
  }
  const wait = performTurn(state, action, time);
  if (wait === null) {
    return false;
  }
  if (isLive(state)) {
    state.freeAt[seat] = Math.max(state.freeAt[seat], time + wait);
    dropOldCall(state);
  }
  return true;
}

// Somebody left the party: a bot takes their seat. The last person can't be replaced.
function handToBot(state, seat, time) {
  if (!state.fixed.isParty || !isHuman(state, seat) || state.humans.length < 2) {
    return false;
  }
  state.humans = state.humans.filter((other) => {
    return other !== seat;
  });
  scheduleBot(state, seat, time);
  return true;
}
