// The heart of Hexahedron (the tumbling cube room of the Prophecy dungeon): how a game
// is set up from its seed, what the state holds, and everything that can happen in it.
// hexahedron-rules.js (time and move checks), hexahedron-bots.js and hexahedron-view.js
// are built on this file. Everything here is pure: no DOM, no clock, no Math.random.
//
// FROM THE DUNGEON: a room like the inside of a cube, with a dark cube over the middle
// that has one face for each side. An orb of light (Toland) floats in front of the side to
// cleanse. Under every disc a pillar of white or black smoke rises from a plate. Taken
// Hobgoblins bring Knight Echoes. A Knight you kill while you stand in light drops Light
// Motes, and one you kill from the shadows drops Dark Motes. Five motes that match the
// pillar cleanse its plate (white needs Light, black needs Dark); the other kind of mote
// throws away what you carry, and motes run out 30 seconds after the last one you took.
// Then the plate in the middle lifts you, the room turns and that wall becomes the
// floor. An orb on the ceiling can't be reached, so any other plate turns the room
// first. Six lit faces bring two Centurion Echoes. Three players.
// OUR OWN CHOICES (never call these dungeon facts): all other numbers of milliseconds,
// hits and points below, six places to stand on each side with three of them lit, the
// light moving on from the fourth side, a time limit per side, and the Centurions'
// aimed blasts.
//
// SIDES    0 to 5. Opposite sides are 0 and 1, 2 and 3, 4 and 5. The room starts on side 0.
// WALLS    where a side is now: "front", "right", "back", "left" (and "floor", "ceiling").
// SPOTS    six places to stand on the floor, going round: 0 front left, 1 front right,
//          2 right, 3 back right, 4 back left, 5 left. null is the plate in the middle.
// KINDS    "L" Light (white smoke, lit floor), "D" Dark (black smoke, shadow).
//
// THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, seatCount, botSeed, foeSeed, names, order (the six
//              sides in the order the orb shows them), and per turn of the orb
//              turns: [{ pillars: kind per side, lit: the three lit spots }]
//   humans     seats played by people; the other seats of a party are bots
//   t          the last time the state was brought up to
//   phase      "intro" | "side" | "echoes" | "done"
//   round      which side the orb is asking for, 0 to 5; 6 for the Centurions; 7 when done
//   results    per round null | { outcome "won"|"lost", base, flips, slips, hits, mostHits }
//   frame      { floor, front, right }: which side is where; the others follow from it
//   openAt     when the room has finished turning
//   endsAt     when this side (or the Centurions) is lost
//   flips      turns of the room since the orb moved; detours: the ones that were needed
//   slips      mistakes on this side
//   foes       two places: null (one is on its way) | { kind "sniper"|"knight", spot, hits }
//   foeAt      per place: when the next Hobgoblin comes, or null; foeCount: how many have come
//   drops      [{ spot, kind, until }]: little heaps of motes on the floor
//   carried    per seat null | { kind, count, until }
//   spots      per seat: the spot they stand on, or null
//   primed     null | { wall, seat }: the plate that is cleansed, ready for the middle plate
//   echoes     null | [{ hits: hits left, spot }]
//   blasts     [{ spot, at }]: where the Centurions aim; blastAt: when they aim next
//   dazedUntil per seat: when somebody who was hit can move again
//   lastEvent  null | { kind, seat, at }: the last thing worth telling
//   freeAt     per seat: when they may make their next move
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import { BOT_NAMES } from "./verity-looks.js";

export const LIGHT = "L";
export const DARK = "D";
export const SIDE_COUNT = 6;
export const ROUND_COUNT = SIDE_COUNT + 1;
export const SEAT_COUNT = 3;
export const SPOT_COUNT = 6;
export const LIT_COUNT = 3;
export const FOE_PLACES = 2;
export const WALLS = ["front", "right", "back", "left"];

export const MOTES_NEEDED = 5;
export const MOTES_PER_KNIGHT = 3;
export const MOTE_MILLISECONDS = 30000;
export const DROP_MILLISECONDS = 12000;
export const KNIGHT_HITS = 3;
export const SHOT_MILLISECONDS = 250;
export const WALK_MILLISECONDS = 500;
export const TURN_MILLISECONDS = 2400;
export const SIDE_MILLISECONDS = 80000;
// From this round on (counting from 0) the light moves one spot on, this often.
export const MOVING_LIGHT_ROUND = 3;
export const LIGHT_STEP_MILLISECONDS = 9000;
const FOE_GAP_MILLISECONDS = 1800;

// The Centurion Echoes: hits for each of the two, alone and for a team.
export const ECHO_COUNT = 2;
export const SOLO_ECHO_HITS = 12;
export const TEAM_ECHO_HITS = 24;
export const ECHOES_MILLISECONDS = 45000;
export const BLAST_GAP_MILLISECONDS = 3600;
export const BLAST_WARNING_MILLISECONDS = 1700;
export const DAZED_MILLISECONDS = 1500;
export const MAX_ACTION_TIME_MILLISECONDS = 7200000;

const BOT_STEP_MILLISECONDS = 1000;
const BOT_STEP_RANGE = 700;

// The points of a round (1000 at most) lose this much for each needless turn of the
// room and each slip.
const MOST_POINTS = 1000;
const FLIP_COST = 200;
const SLIP_COST = 75;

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
  return state.phase === "side" || state.phase === "echoes";
}

// Whether a person has this seat; if not, a bot does.
export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// The side across the room from this one (0 and 1, 2 and 3, 4 and 5).
export function oppositeSide(side) {
  if (side % 2 === 0) {
    return side + 1;
  }
  return side - 1;
}

// Which side is where, by name, for a frame { floor, front, right }.
export function sidesOf(frame) {
  return {
    floor: frame.floor,
    ceiling: oppositeSide(frame.floor),
    front: frame.front,
    back: oppositeSide(frame.front),
    right: frame.right,
    left: oppositeSide(frame.right),
  };
}

// The frame after the room has turned so that `wall` is the floor. The ceiling takes
// that wall's place, and the old floor goes up on the other side.
export function turnFrame(frame, wall) {
  const sides = sidesOf(frame);
  if (wall === "front") {
    return { floor: sides.front, front: sides.ceiling, right: sides.right };
  }
  if (wall === "back") {
    return { floor: sides.back, front: sides.floor, right: sides.right };
  }
  if (wall === "right") {
    return { floor: sides.right, front: sides.front, right: sides.ceiling };
  }
  return { floor: sides.left, front: sides.front, right: sides.floor };
}

// The drawn data of the round in play, or null at the Centurions and the end.
export function roundData(state) {
  if (state.round >= SIDE_COUNT) {
    return null;
  }
  return state.fixed.turns[state.round];
}

// The side the orb floats in front of, or null.
export function orbSide(state) {
  if (state.round >= SIDE_COUNT) {
    return null;
  }
  return state.fixed.order[state.round];
}

// Where the orb is: one of WALLS, or "ceiling". Null when there is no orb.
export function orbPlace(state) {
  const target = orbSide(state);
  if (target === null) {
    return null;
  }
  const sides = sidesOf(state.frame);
  return Object.keys(sides).find((place) => {
    return sides[place] === target;
  });
}

// The colour of the smoke on a wall: the kind of mote its plate needs.
export function pillarOn(state, wall) {
  return roundData(state).pillars[sidesOf(state.frame)[wall]];
}

// The spots in the light at `time`. In the later rounds the light moves round.
export function litSpots(state, time) {
  const data = roundData(state);
  if (data === null) {
    return [];
  }
  let steps = 0;
  if (state.round >= MOVING_LIGHT_ROUND) {
    steps = Math.max(0, Math.floor((time - state.openAt) / LIGHT_STEP_MILLISECONDS));
  }
  return data.lit.map((spot) => {
    return (spot + steps) % SPOT_COUNT;
  });
}

// The kind of mote a Knight drops for somebody who shoots from this spot.
export function kindAt(state, spot, time) {
  if (litSpots(state, time).includes(spot)) {
    return LIGHT;
  }
  return DARK;
}

// The hits each Centurion Echo takes.
export function echoHits(state) {
  if (state.fixed.isParty) {
    return TEAM_ECHO_HITS;
  }
  return SOLO_ECHO_HITS;
}

// A small wobble in the bots' timing. It depends only on the numbers given and
// never draws from the game's random source.
function jitter(state, seat, range) {
  return hashString(`${state.fixed.botSeed}:${state.round}:${seat}:${state.botSteps[seat]}`) % (range + 1);
}

// Sets when a bot takes its next step. Does nothing for a person's seat.
export function scheduleBot(state, seat, time) {
  if (isHuman(state, seat) || !isLive(state)) {
    state.botAt[seat] = null;
    return;
  }
  const from = Math.max(time, state.openAt, state.dazedUntil[seat]);
  state.botAt[seat] = from + BOT_STEP_MILLISECONDS + jitter(state, seat, BOT_STEP_RANGE);
  state.botSteps[seat] += 1;
}

// Notes something for the screen to tell.
function noteEvent(state, kind, seat, time) {
  state.lastEvent = { kind, seat, at: time };
}

// A mistake: it costs points, but in a party only a person's mistakes count.
function slip(state, kind, seat, time) {
  noteEvent(state, kind, seat, time);
  if (isHuman(state, seat)) {
    state.slips += 1;
  }
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Whether an order of the six sides can be played: the room starts on side 0, and
// the orb is on the ceiling once or twice, never more.
function isGoodOrder(order) {
  if (order[0] === 0) {
    return false;
  }
  let ceilings = 0;
  order.forEach((side, index) => {
    let floor = 0;
    if (index > 0) {
      floor = order[index - 1];
    }
    if (side === oppositeSide(floor)) {
      ceilings += 1;
    }
  });
  return ceilings === 1 || ceilings === 2;
}

// Draws the order of the sides. Most orders are good, so this never tries for long.
function drawOrder(random) {
  let order = shuffle([0, 1, 2, 3, 4, 5], random);
  while (!isGoodOrder(order)) {
    order = shuffle(order, random);
  }
  return order;
}

// Draws the smoke and the light for one round.
function drawTurn(random) {
  const pillars = [];
  for (let side = 0; side < SIDE_COUNT; side += 1) {
    pillars.push([LIGHT, DARK][randomInteger(random, 2)]);
  }
  const lit = shuffle([...Array(SPOT_COUNT).keys()], random).slice(0, LIT_COUNT);
  return { pillars, lit };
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
  const foeSeed = random();
  const botNames = shuffle(BOT_NAMES, random);
  const order = drawOrder(random);
  const turns = order.map(() => {
    return drawTurn(random);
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
  return {
    fixed: { isParty, seatCount, botSeed, foeSeed, names, order, turns },
    humans,
    t: 0,
    phase: "intro",
    round: 0,
    results: filled(ROUND_COUNT, null),
    frame: { floor: 0, front: 2, right: 4 },
    openAt: 0,
    endsAt: null,
    flips: 0,
    detours: 0,
    slips: 0,
    foes: filled(FOE_PLACES, null),
    foeAt: filled(FOE_PLACES, null),
    foeCount: 0,
    drops: [],
    carried: filled(seatCount, null),
    spots: filled(seatCount, null),
    primed: null,
    echoes: null,
    blasts: [],
    blastAt: null,
    dazedUntil: filled(seatCount, 0),
    lastEvent: null,
    freeAt: filled(seatCount, 0),
    botAt: filled(seatCount, null),
    botSteps: filled(seatCount, 0),
  };
}

// ---------------------------------------------------------------------------
// Rounds starting and ending
// ---------------------------------------------------------------------------

// Everybody lands on the plate in the middle of a new floor, and the Taken come.
// What people carry stays with them until the side is done (finishRound clears it);
// what lay on the floor is gone.
function landOnFloor(state, time) {
  const seatCount = state.fixed.seatCount;
  state.openAt = time;
  state.primed = null;
  state.drops = [];
  state.spots = filled(seatCount, null);
  state.freeAt = filled(seatCount, time);
  state.foes = filled(FOE_PLACES, null);
  state.foeAt = [time + 600, time + 1400];
  for (let seat = 0; seat < seatCount; seat += 1) {
    scheduleBot(state, seat, time);
  }
}

// The orb floats to the next side; after the sixth the Centurions come.
function startRound(state, time) {
  state.flips = 0;
  state.detours = 0;
  state.slips = 0;
  if (state.round < SIDE_COUNT) {
    state.phase = "side";
    state.endsAt = time + SIDE_MILLISECONDS;
    landOnFloor(state, time);
    return;
  }
  state.phase = "echoes";
  state.endsAt = time + ECHOES_MILLISECONDS;
  landOnFloor(state, time);
  state.foeAt = filled(FOE_PLACES, null);
  state.echoes = [{ hits: echoHits(state), spot: 0 }, { hits: echoHits(state), spot: 1 }];
  state.blastAt = time + BLAST_GAP_MILLISECONDS;
}

// Writes the round's result and goes on to the next one at `time`. Motes nobody used are
// gone: the next wall may need the other kind, and then they could only cost points.
function finishRound(state, outcome, base, time) {
  let hits = 0;
  let mostHits = 0;
  if (state.echoes !== null) {
    mostHits = ECHO_COUNT * echoHits(state);
    hits = mostHits - state.echoes[0].hits - state.echoes[1].hits;
  }
  state.results[state.round] = { outcome, base, flips: state.flips, slips: state.slips, hits, mostHits };
  state.carried = filled(state.fixed.seatCount, null);
  state.round += 1;
  if (state.round < ROUND_COUNT) {
    startRound(state, time);
    return;
  }
  state.phase = "done";
  state.endsAt = null;
  state.echoes = null;
  state.blasts = [];
  state.blastAt = null;
  state.botAt = filled(state.fixed.seatCount, null);
}

// Time is up. A side that wasn't cleansed is lost and the room turns to it by itself;
// at the Centurions the hits so far count.
export function endTime(state, time) {
  if (state.phase === "echoes") {
    finishRound(state, "lost", echoesBase(state), time);
    return;
  }
  if (orbPlace(state) === "ceiling") {
    state.frame = turnFrame(state.frame, "front");
  }
  state.frame = turnFrame(state.frame, orbPlace(state));
  noteEvent(state, "late", 0, time);
  finishRound(state, "lost", 0, time + TURN_MILLISECONDS);
}

// The points for the Centurions as things stand.
function echoesBase(state) {
  const mostHits = ECHO_COUNT * echoHits(state);
  const hits = mostHits - state.echoes[0].hits - state.echoes[1].hits;
  return Math.max(0, Math.floor((MOST_POINTS * hits) / mostHits) - SLIP_COST * state.slips);
}

// ---------------------------------------------------------------------------
// The Taken and their motes
// ---------------------------------------------------------------------------

// A Hobgoblin takes the empty place. Where it stands follows from the seed and from how
// many came before, and it never stands where the other one is.
export function sendFoe(state, place) {
  const other = state.foes[1 - place];
  let spot = hashString(`${state.fixed.foeSeed}:${state.foeCount}`) % SPOT_COUNT;
  if (other !== null && other.spot === spot) {
    spot = (spot + 1) % SPOT_COUNT;
  }
  state.foes[place] = { kind: "sniper", spot, hits: 1 };
  state.foeAt[place] = null;
  state.foeCount += 1;
}

// Hits one of the Taken. A dead Hobgoblin draws out a Knight Echo on the same spot. A dead
// Knight drops motes by where the last shot came from.
function shootFoe(state, seat, place, time) {
  const foe = state.foes[place];
  if (foe === null) {
    return false;
  }
  // From the plate in the middle you're in neither light nor shadow.
  if (foe.kind === "knight" && state.spots[seat] === null) {
    return false;
  }
  foe.hits -= 1;
  if (foe.hits > 0) {
    return true;
  }
  if (foe.kind === "sniper") {
    state.foes[place] = { kind: "knight", spot: foe.spot, hits: KNIGHT_HITS };
    return true;
  }
  state.foes[place] = null;
  state.foeAt[place] = time + FOE_GAP_MILLISECONDS;
  state.drops.push({ spot: foe.spot, kind: kindAt(state, state.spots[seat], time), until: time + DROP_MILLISECONDS });
  if (state.spots[seat] === foe.spot) {
    pickUp(state, seat, time);
  }
  return true;
}

// Takes every heap of motes on the spot where a seat stands. The other kind of mote
// throws away what they carried.
function pickUp(state, seat, time) {
  const spot = state.spots[seat];
  const found = state.drops.filter((drop) => {
    return drop.spot === spot;
  });
  state.drops = state.drops.filter((drop) => {
    return drop.spot !== spot;
  });
  for (const drop of found) {
    const carried = state.carried[seat];
    let count = 0;
    if (carried !== null && carried.kind === drop.kind) {
      count = carried.count;
    } else if (carried !== null) {
      slip(state, "mixed", seat, time);
    }
    state.carried[seat] = { kind: drop.kind, count: Math.min(MOTES_NEEDED, count + MOTES_PER_KNIGHT), until: time + MOTE_MILLISECONDS };
  }
}

// What somebody carried has run out.
export function loseMotes(state, seat, time) {
  state.carried[seat] = null;
  slip(state, "faded", seat, time);
}

// Heaps nobody took in time are gone.
export function clearDrops(state, time) {
  state.drops = state.drops.filter((drop) => {
    return drop.until > time;
  });
}

// ---------------------------------------------------------------------------
// Cleansing and turning
// ---------------------------------------------------------------------------

// Whether a seat carries what the plate under this wall's disc needs.
export function canCleanse(state, seat, wall) {
  const carried = state.carried[seat];
  if (state.phase !== "side" || state.primed !== null || carried === null) {
    return false;
  }
  return carried.count >= MOTES_NEEDED && carried.kind === pillarOn(state, wall);
}

// Cleanses the plate under a wall's disc with the motes a seat carries, and puts them back
// in the middle of the room. Every bot then waits a full step, so that people get the
// first chance at the middle plate. Returns whether it was possible.
function cleanse(state, seat, wall, time) {
  if (!canCleanse(state, seat, wall)) {
    return false;
  }
  state.carried[seat] = null;
  state.primed = { wall, seat };
  state.spots[seat] = null;
  for (let other = 0; other < state.fixed.seatCount; other += 1) {
    scheduleBot(state, other, time);
  }
  return true;
}

// Steps on the plate in the middle. Once a wall is cleansed it lifts everybody and the
// room turns; before that it is just somewhere to stand.
function stepToMiddle(state, seat, time) {
  if (state.primed === null) {
    if (state.spots[seat] === null) {
      return false;
    }
    state.spots[seat] = null;
    return true;
  }
  const wall = state.primed.wall;
  const isRight = orbPlace(state) === wall;
  const isDetour = orbPlace(state) === "ceiling";
  state.frame = turnFrame(state.frame, wall);
  state.flips += 1;
  const landedAt = time + TURN_MILLISECONDS;
  if (isRight) {
    const needless = state.flips - 1 - state.detours;
    const base = Math.max(0, MOST_POINTS - FLIP_COST * needless - SLIP_COST * state.slips);
    noteEvent(state, "lit", seat, time);
    finishRound(state, "won", base, landedAt);
    return true;
  }
  if (isDetour) {
    state.detours += 1;
    noteEvent(state, "detour", seat, time);
  } else {
    noteEvent(state, "turned", seat, time);
  }
  // Nobody can act while the room turns, so nobody's motes run down in that time.
  for (const carried of state.carried) {
    if (carried !== null) {
      carried.until += TURN_MILLISECONDS;
    }
  }
  landOnFloor(state, landedAt);
  return true;
}

// Walks to a spot and picks up what lies there. Walking to the spot you are on only
// makes sense when a heap has fallen at your feet.
function walk(state, seat, spot, time) {
  const hasHeap = state.drops.some((drop) => {
    return drop.spot === spot;
  });
  if (state.spots[seat] === spot && !hasHeap) {
    return false;
  }
  state.spots[seat] = spot;
  pickUp(state, seat, time);
  return true;
}

// ---------------------------------------------------------------------------
// The Centurion Echoes
// ---------------------------------------------------------------------------

// Hits one of the Centurions. When both are gone the game is won.
function shootEcho(state, index, time) {
  const echo = state.echoes[index];
  if (echo.hits === 0) {
    return false;
  }
  echo.hits -= 1;
  if (state.echoes[0].hits === 0 && state.echoes[1].hits === 0) {
    finishRound(state, "won", echoesBase(state), time);
  }
  return true;
}

// Every Centurion that is left aims at somebody, and steps to a new spot itself.
export function aimBlasts(state, time) {
  const turn = Math.floor((time - state.openAt) / BLAST_GAP_MILLISECONDS);
  state.echoes.forEach((echo, index) => {
    if (echo.hits === 0) {
      return;
    }
    echo.spot = hashString(`${state.fixed.foeSeed}:echo:${index}:${turn}`) % SPOT_COUNT;
    const seat = (turn + index) % state.fixed.seatCount;
    const isAimedAt = state.blasts.some((blast) => {
      return blast.spot === state.spots[seat];
    });
    if (!isAimedAt) {
      state.blasts.push({ spot: state.spots[seat], at: time + BLAST_WARNING_MILLISECONDS });
    }
  });
  state.blastAt = time + BLAST_GAP_MILLISECONDS;
}

// The blasts land: whoever still stands there is knocked down.
export function landBlasts(state, time) {
  const landing = state.blasts.filter((blast) => {
    return blast.at <= time;
  });
  state.blasts = state.blasts.filter((blast) => {
    return blast.at > time;
  });
  state.spots.forEach((spot, seat) => {
    const isHit = landing.some((blast) => {
      return blast.spot === spot;
    });
    if (isHit) {
      state.dazedUntil[seat] = time + DAZED_MILLISECONDS;
      slip(state, "blasted", seat, time);
    }
  });
}

// ---------------------------------------------------------------------------
// Every move
// ---------------------------------------------------------------------------

// Whether a value is a whole number from 0 up to (not including) `count`.
function isIndex(value, count) {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// The moves of a seat. Each returns whether it was possible, and changes the state if so.
function performTurn(state, action, time) {
  const seat = action.g;
  if (action.k === "shoot") {
    if (!isIndex(action.n, FOE_PLACES)) {
      return false;
    }
    if (state.phase === "echoes") {
      return shootEcho(state, action.n, time);
    }
    return shootFoe(state, seat, action.n, time);
  }
  if (action.k === "walk") {
    return isIndex(action.p, SPOT_COUNT) && walk(state, seat, action.p, time);
  }
  if (action.k === "cleanse") {
    return isIndex(action.w, WALLS.length) && cleanse(state, seat, WALLS[action.w], time);
  }
  if (action.k === "middle") {
    return stepToMiddle(state, seat, time);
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
    if (state.phase !== "intro") {
      return false;
    }
    startRound(state, time);
    return true;
  }
  if (action.k === "bot") {
    return handToBot(state, action.h, time);
  }
  const seat = action.g;
  if (!isLive(state) || time < state.openAt || time < state.freeAt[seat] || time < state.dazedUntil[seat]) {
    return false;
  }
  const openAt = state.openAt;
  if (!performTurn(state, action, time)) {
    return false;
  }
  // A move that turned the room has already set when everybody is free again.
  if (state.openAt === openAt && isLive(state)) {
    let wait = WALK_MILLISECONDS;
    if (action.k === "shoot") {
      wait = SHOT_MILLISECONDS;
    }
    state.freeAt[seat] = time + wait;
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
