// The heart of Reestablish Power (the first encounter of the Spire of the Watcher dungeon):
// how a game is set up from its seed, what the state holds, and everything that can happen
// in it. reestablish-power-map.js holds the town and its cables, and
// reestablish-power-rules.js, -bots.js and -view.js are built on this file. Everything here
// is pure: no DOM, no clock, no Math.random.
//
// FROM THE DUNGEON                              | OUR OWN CHOICE (never call it a dungeon fact)
// ----------------------------------------------+----------------------------------------------
// Four circuits of 6, 4, 4 and 6 nodes, in any  | The names and numbers of the circuits (the
// order. Each starts at a node with arrow boxes | cables all look the same in the dungeon); one
// and ends on the block by the hatch            | shot opens a node, and it takes 450 ms
// A Conduit Minotaur leaves a pool of light     | Its hits; the pool lasts 15 s and works once
// that gives Arctrician for 30 s to everybody   | for each player; the next Minotaur comes 9 s
// who stands in it. More Minotaurs keep coming  | after the last fell, on open ground; the seed
//                                               | says where; their shots do no harm here
// Each powered node adds 5 s, up to 45 s        |
// Only Arctrician powers a node, and only when  | Without it a shot at a node isn't a move
// the one before it on the cable has power      |
// A node shot too early opens, then shuts off   | It stays open for 2.5 s (guides say "about 2",
// again, unless the one before it gets power in | "a couple" or "a few" seconds)
// time. Nothing else is lost                    |
// Nodes with power keep it when Arctrician runs | A circuit done on one charge scores more, and so
// out. You fetch a new charge and go on from    | does a quick run
// the first dark node                           |
// Cables between two powered nodes turn from    | Cables you haven't been to stay off the map
// yellow to blue                                |
// A finished circuit brings Supplicants that    | How many, how fast, where from, and that their
// chase you and blow up                         | blast only knocks you down for a moment. Whoever
//                                               | set off half a second before it gets away. Walking
//                                               | is a run: a second or so from place to place
// With all four done every foe is gone and the  |
// hatch opens. There is no time limit           |
// Goblins, Harpies and Cyclopes all over town   | Left out of the rules; the room may show them
// Up to three players                           | Up to four seats, one for each circuit
//
// Sources are in the plan of the game. THE STATE (a plain object; clone it before changing it)
//   fixed      never changes: isParty, isShort, seatCount, names, botSeed, foeSeed, swarmSpots
//              (where the Supplicants come from after each circuit), litCircuits (the circuits
//              that already have power in a short game)
//   humans     seats played by people; the other seats of a party are bots
//   t          the last time the state was brought up to
//   pace       which of the PACES below the run goes at
//   phase      "intro" | "town" | "done"
//   startedAt  when the town woke up, or null before that
//   round      how many circuits have been finished in this game
//   results    per round null | { outcome (always "won"), circuit, base, secondsLeft, isInOneGo,
//              wrongs, slips, timePoints };
//              in the order they were finished. base gets its timePoints when the last circuit is
//              done, and they're the same for each circuit
//   circuits   per circuit { powered (how many nodes have power, always the first ones), lastSeat (who
//              powered the last of them), charges (per seat null | the number of the charge it
//              used here), isOneCharge (nobody has used a second charge on it), wrongs, calledAt (when a bot left its last node to the people, or null) }
//   open       [{ node, seat, until }]: nodes shot too early, still open
//   minotaurs  per place in the fight { spot, hits, at }: hits is 0 while the next one is on its
//              way, and then it comes to `spot` at `at`; minotaurCount: how many have been drawn
//   pools      [{ spot, until, takenBy: [seats] }]
//   swarms     [{ spot, count, moveAt, blowAt }]: Supplicants. blowAt is null while they fly
//   spots      per seat: the place they stand; on a walk, the one they have just left
//   walks      per seat null | { to, next, from (when this stretch began), at (when they get to `next`) }
//   visited    every place somebody has been to
//   chargedUntil  per seat null | when their Arctrician runs out
//   charges    per seat: how many times they have stepped into a pool
//   focus      per seat null | the circuit they're busy with. For a person it's the one the hints stay
//              with
//   slips      blasts that caught somebody since the last circuit was finished
//   dazedUntil per seat: when somebody who was knocked down can move again
//   events     the last few things worth telling: { id, kind, seat, circuit, node, spot, at }
//   freeAt     per seat: when they may make their next move
//   botAt, botSteps   per seat: when its next bot step is due, steps taken

import { hashString, randomInteger, shuffle } from "../engine/seed.js";
import {
  CIRCUITS, EDGE, HATCH, LEFT_ROOF, nextSpot, NODES, nodeNumber, RIGHT_ROOF, SPIRE_END, SPOTS, STREET, travelTime,
} from "./reestablish-power-map.js";
import { BOT_NAMES } from "./verity-looks.js";

export const CIRCUIT_COUNT = CIRCUITS.length;
export const SEAT_COUNT = 4;

export const CHARGE_MILLISECONDS = 30000;
export const NODE_CHARGE_MILLISECONDS = 5000;
export const MOST_CHARGE_MILLISECONDS = 45000;
export const OPEN_MILLISECONDS = 2500;
export const POOL_MILLISECONDS = 15000;
export const MINOTAUR_BACK_MILLISECONDS = 9000;
export const SOLO_MINOTAUR_HITS = 6;
export const TEAM_MINOTAUR_HITS = 10;
export const SOLO_SWARM_COUNT = 3;
export const TEAM_SWARM_COUNT = 5;
export const SWARM_START_MILLISECONDS = 1000;
export const SWARM_FUSE_MILLISECONDS = 2600;
// Whoever set off at least this long before the blast gets away.
export const ESCAPE_MILLISECONDS = 500;
export const DAZED_MILLISECONDS = 1800;
export const SHOT_MILLISECONDS = 250;
export const NODE_SHOT_MILLISECONDS = 450;
export const POOL_STEP_MILLISECONDS = 400;

// How fast a run goes. Walking became much quicker in rules version 3, and with it everything that
// belongs to it. The move that starts a run holds its pace ({ k: "go", v: 3 }), and runs from
// before have none, so saved ones still play exactly as they did.
//   walkTimes, walkParts   a walk takes the time in reestablish-power-map.js times one, divided by the other
//   swarmStep   how long the Supplicants fly from one place to the next, in milliseconds
//   quickCircuit, slowCircuit   with all circuits done in the first time each, every one gets
//               TIME_POINTS, and from the second each on nothing
//   fullSeconds   what Arctrician you have left counts in full from here on, in seconds
//   seatCost, ownCost   how bots weigh circuits, see reestablish-power-bots.js
export const PACE = 3;
const OLD_PACE = 2;
const PACES = {
  [OLD_PACE]: { walkTimes: 20, walkParts: 9, swarmStep: 2300, quickCircuit: 30000, slowCircuit: 110000, fullSeconds: 25, seatCost: 700, ownCost: -12000 },
  [PACE]: { walkTimes: 1, walkParts: 1, swarmStep: 1100, quickCircuit: 15000, slowCircuit: 90000, fullSeconds: 35, seatCost: 315, ownCost: -5400 },
};

// Only there to turn away a nonsense stamp: a day. The game itself has no time limit.
export const MAX_ACTION_TIME_MILLISECONDS = 86400000;

// How many circuits a short game has to do; the seed picks which of the others are lit already.
const SHORT_CIRCUITS = 2;

// How long a bot thinks before each step, and how much that varies. Around a single person
// bots take their time, so that they don't do everything before the person can.
const BOT_STEP_MILLISECONDS = 1100;
const LONE_PERSON_BOT_STEP_MILLISECONDS = 5500;
const BOT_STEP_RANGE = 800;

// The points of a circuit, 1000 at most. What Arctrician you have left counts too, in full from the
// pace's fullSeconds on. Whatever goes wrong, a finished circuit is worth LEAST_POINTS. Time counts for
// the run as a whole, so it doesn't matter in which order the last nodes are shot. How quick is
// quick depends on the pace, see PACES.
const DONE_POINTS = 350;
const ONE_CHARGE_POINTS = 150;
const LEFT_POINTS = 150;
const TIME_POINTS = 350;
const WRONG_COST = 100;
const SLIP_COST = 50;
const LEAST_POINTS = 100;

const EVENTS_KEPT = 8;

// What a shot can be aimed at: action n of "shoot".
export const TARGETS = ["minotaur", "supplicants"];

// Where Minotaurs can come up, and where Supplicants fly in from: all of it open air.
export const MINOTAUR_SPOTS = [EDGE, STREET, HATCH, SPIRE_END];
export const SWARM_SPOTS = [EDGE, SPIRE_END, LEFT_ROOF, RIGHT_ROOF];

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

// The numbers of the pace a run goes at.
export function paceOf(state) {
  return PACES[state.pace];
}

// How long the quickest way from one place to another takes in this run, in milliseconds.
export function walkTime(state, from, to) {
  const { walkTimes, walkParts } = paceOf(state);
  return (travelTime(from, to) * walkTimes) / walkParts;
}

// Whether the game is being played right now.
export function isLive(state) {
  return state.phase === "town";
}

export function isHuman(state, seat) {
  return state.humans.includes(seat);
}

// Whether a circuit has power all the way to the hatch.
export function isComplete(state, circuit) {
  return state.circuits[circuit].powered >= CIRCUITS[circuit].nodes.length;
}

// The number of the node a circuit needs next, or null when it's complete.
export function wantedNode(state, circuit) {
  if (isComplete(state, circuit)) {
    return null;
  }
  return nodeNumber(circuit, state.circuits[circuit].powered);
}

export function hasPower(state, node) {
  return NODES[node].order < state.circuits[NODES[node].circuit].powered;
}

// Whether a seat has Arctrician at a time.
export function isCharged(state, seat, time) {
  return state.chargedUntil[seat] !== null && time < state.chargedUntil[seat];
}

// Whether a pool can still give this seat Arctrician.
export function isPoolFor(pool, seat, time) {
  return time < pool.until && !pool.takenBy.includes(seat);
}

// The hits a Minotaur takes.
export function minotaurHits(state) {
  if (state.fixed.isParty) {
    return TEAM_MINOTAUR_HITS;
  }
  return SOLO_MINOTAUR_HITS;
}

// Notes something for the screen to tell. `details` may hold circuit, node and spot.
export function noteEvent(state, kind, seat, time, details = {}) {
  let id = 1;
  if (state.events.length > 0) {
    id = state.events[state.events.length - 1].id + 1;
  }
  state.events.push({ id, kind, seat, circuit: null, node: null, spot: null, ...details, at: time });
  state.events = state.events.slice(-EVENTS_KEPT);
}

// Sets when a bot takes its next step. Does nothing for a person's seat. The wobble in
// the time depends only on the seed, the seat and the step.
export function scheduleBot(state, seat, time) {
  if (isHuman(state, seat) || !isLive(state)) {
    state.botAt[seat] = null;
    return;
  }
  let from = Math.max(time, state.dazedUntil[seat], state.freeAt[seat]);
  if (state.walks[seat] !== null) {
    from = Math.max(from, state.walks[seat].at);
  }
  const jitter = hashString(`${state.fixed.botSeed}:${seat}:${state.botSteps[seat]}`) % (BOT_STEP_RANGE + 1);
  let pause = BOT_STEP_MILLISECONDS;
  if (state.humans.length === 1) {
    pause = LONE_PERSON_BOT_STEP_MILLISECONDS;
  }
  state.botAt[seat] = from + pause + jitter;
  state.botSteps[seat] += 1;
}

// ---------------------------------------------------------------------------
// Following a cable
// ---------------------------------------------------------------------------

// Where to look for the next node of a circuit, as far as anybody can know. A node somebody has
// been near is known: { spot, isKnown: true }. Otherwise the cable has to be followed, to the first
// place on it where nobody has been: { spot, isKnown: false }. That goes back from the hatch, or on
// from the last node with power once there is one.
// The bots and the hints both use this, so neither knows more than the players.
export function whereTo(state, circuit, from) {
  const node = wantedNode(state, circuit);
  let nearest = null;
  for (const spot of NODES[node].spots) {
    const isNearer = nearest === null || travelTime(from, spot) < travelTime(from, nearest);
    if (state.visited.includes(spot) && isNearer) {
      nearest = spot;
    }
  }
  if (nearest !== null) {
    return { spot: nearest, isKnown: true };
  }
  const { path } = CIRCUITS[circuit];
  const { powered } = state.circuits[circuit];
  if (powered > 0) {
    const lastLit = path.findIndex((step) => {
      return step.node === powered - 1;
    });
    const ahead = path.slice(lastLit).find((step) => {
      return !state.visited.includes(step.spot);
    });
    return { spot: ahead.spot, isKnown: false };
  }
  for (let index = path.length - 1; index >= 0; index -= 1) {
    if (!state.visited.includes(path[index].spot)) {
      return { spot: path[index].spot, isKnown: false };
    }
  }
  return { spot: HATCH, isKnown: true };
}

// ---------------------------------------------------------------------------
// Setup from the seed
// ---------------------------------------------------------------------------

// Reads the context a party gives, { h: how many people, n: their names }. q: 1 asks for a short
// game. Anything else is a whole game for one, with no bots.
function readContext(context) {
  const isObject = context !== null && typeof context === "object";
  const isShort = isObject && context.q === 1;
  if (!isObject || !Number.isInteger(context.h)) {
    return { isParty: false, isShort, humanCount: 1, givenNames: ["You"] };
  }
  let givenNames = [];
  if (Array.isArray(context.n)) {
    givenNames = context.n;
  }
  return { isParty: true, isShort, humanCount: Math.max(1, Math.min(SEAT_COUNT, context.h)), givenNames };
}

// The names of every seat: the people first, then bots.
function drawNames(seatCount, humanCount, givenNames, random) {
  const botNames = shuffle(BOT_NAMES, random);
  const names = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    if (seat >= humanCount) {
      names.push(botNames[seat]);
      continue;
    }
    let name = givenNames[seat];
    if (typeof name !== "string" || name.trim() === "") {
      name = `Guardian ${seat + 1}`;
    }
    names.push(name.trim().slice(0, 20));
  }
  return names;
}

// The engine's setup(seed, context, random).
export function setup(seed, context, random) {
  const { isParty, isShort, humanCount, givenNames } = readContext(context);
  const botSeed = random();
  const foeSeed = random();
  const swarmSpots = [];
  for (let round = 0; round < CIRCUIT_COUNT; round += 1) {
    swarmSpots.push(SWARM_SPOTS[randomInteger(random, SWARM_SPOTS.length)]);
  }
  const circuitOrder = shuffle(filled(CIRCUIT_COUNT, 0).map((nothing, index) => {
    return index;
  }), random);
  let litCircuits = [];
  if (isShort) {
    litCircuits = circuitOrder.slice(SHORT_CIRCUITS).sort();
  }
  let seatCount = 1;
  if (isParty) {
    seatCount = SEAT_COUNT;
  }
  const names = drawNames(seatCount, humanCount, givenNames, random);
  const circuits = CIRCUITS.map((circuit, index) => {
    let powered = 0;
    if (litCircuits.includes(index)) {
      powered = circuit.nodes.length;
    }
    return { powered, lastSeat: null, charges: filled(seatCount, null), isOneCharge: true, wrongs: 0, calledAt: null };
  });
  return {
    fixed: { isParty, isShort, seatCount, names, botSeed, foeSeed, swarmSpots, litCircuits },
    humans: names.map((name, seat) => {
      return seat;
    }).slice(0, humanCount),
    t: 0,
    pace: PACE,
    phase: "intro",
    startedAt: null,
    round: 0,
    results: filled(CIRCUIT_COUNT - litCircuits.length, null),
    circuits,
    open: [],
    minotaurs: [],
    minotaurCount: 0,
    pools: [],
    swarms: [],
    spots: filled(seatCount, EDGE),
    walks: filled(seatCount, null),
    visited: [EDGE],
    chargedUntil: filled(seatCount, null),
    charges: filled(seatCount, 0),
    focus: filled(seatCount, null),
    slips: 0,
    dazedUntil: filled(seatCount, 0),
    events: [],
    freeAt: filled(seatCount, 0),
    botAt: filled(seatCount, null),
    botSteps: filled(seatCount, 0),
  };
}

// ---------------------------------------------------------------------------
// The town coming to life and going quiet
// ---------------------------------------------------------------------------

// Draws where the next Minotaur comes up: open ground where no other stands or is on its
// way, and not where the last one was. Depends only on the seed, the number and those places.
function drawMinotaurSpot(state, lastSpot) {
  const taken = state.minotaurs.map((minotaur) => {
    return minotaur.spot;
  });
  const free = MINOTAUR_SPOTS.filter((spot) => {
    return spot !== lastSpot && !taken.includes(spot);
  });
  const number = hashString(`${state.fixed.foeSeed}:${state.minotaurCount}`);
  state.minotaurCount += 1;
  return free[number % free.length];
}

// The start: the first Minotaur stands somewhere ahead of you. A party gets a second one.
function wakeTown(state, time) {
  state.phase = "town";
  state.startedAt = time;
  let count = 1;
  if (state.fixed.isParty) {
    count = 2;
  }
  for (let number = 0; number < count; number += 1) {
    const spot = drawMinotaurSpot(state, EDGE);
    state.minotaurs.push({ spot, hits: minotaurHits(state), at: time });
  }
  for (let seat = 0; seat < state.fixed.seatCount; seat += 1) {
    state.freeAt[seat] = time;
    scheduleBot(state, seat, time);
  }
}

// Everything stops: the foes are gone and nobody walks any more.
function quietTown(state) {
  const { seatCount } = state.fixed;
  state.phase = "done";
  state.open = [];
  state.minotaurs = [];
  state.pools = [];
  state.swarms = [];
  state.walks = filled(seatCount, null);
  state.chargedUntil = filled(seatCount, null);
  state.botAt = filled(seatCount, null);
}

// ---------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------

// The hatch is open: every circuit gets the points for the time of the whole run.
function addTimePoints(state, time) {
  const count = state.results.length;
  const { quickCircuit, slowCircuit } = paceOf(state);
  const taken = time - state.startedAt;
  const over = Math.max(0, taken - count * quickCircuit);
  const longest = count * (slowCircuit - quickCircuit);
  const timePoints = Math.floor((TIME_POINTS * Math.max(0, longest - over)) / longest);
  for (const result of state.results) {
    result.timePoints = timePoints;
    result.base += timePoints;
  }
}

// A circuit is done: writes its result, and either the hatch opens or Supplicants come.
function finishCircuit(state, circuit, seat, time) {
  const { isOneCharge, wrongs } = state.circuits[circuit];
  const secondsLeft = Math.floor((state.chargedUntil[seat] - time) / 1000);
  const { fullSeconds } = paceOf(state);
  let points = DONE_POINTS + Math.floor((LEFT_POINTS * Math.min(fullSeconds, secondsLeft)) / fullSeconds);
  if (isOneCharge) {
    points += ONE_CHARGE_POINTS;
  }
  points -= WRONG_COST * wrongs + SLIP_COST * state.slips;
  const base = Math.max(LEAST_POINTS, points);
  state.results[state.round] = { outcome: "won", circuit, base, secondsLeft, isInOneGo: isOneCharge, wrongs, slips: state.slips, timePoints: 0 };
  noteEvent(state, "complete", seat, time, { circuit });
  state.circuits[circuit].calledAt = null;
  state.focus = state.focus.map((busyWith) => {
    if (busyWith === circuit) {
      return null;
    }
    return busyWith;
  });
  state.slips = 0;
  state.round += 1;
  if (state.round === state.results.length) {
    noteEvent(state, "hatch", seat, time);
    addTimePoints(state, time);
    quietTown(state);
    return;
  }
  let count = SOLO_SWARM_COUNT;
  if (state.fixed.isParty) {
    count = TEAM_SWARM_COUNT;
  }
  const spot = state.fixed.swarmSpots[state.round - 1];
  state.swarms.push({ spot, count, moveAt: time + SWARM_START_MILLISECONDS, blowAt: null });
  noteEvent(state, "supplicants", seat, time, { spot });
}

// Gives the next node of a circuit power, and with it the ones after it that still stand open.
function powerNode(state, circuit, seat, time) {
  const line = state.circuits[circuit];
  if (line.charges[seat] !== null && line.charges[seat] !== state.charges[seat]) {
    line.isOneCharge = false;
  }
  line.charges[seat] = state.charges[seat];
  let isGoingOn = true;
  while (isGoingOn) {
    const node = wantedNode(state, circuit);
    line.powered += 1;
    line.lastSeat = seat;
    state.open = state.open.filter((entry) => {
      return entry.node !== node;
    });
    state.chargedUntil[seat] = Math.min(time + MOST_CHARGE_MILLISECONDS, state.chargedUntil[seat] + NODE_CHARGE_MILLISECONDS);
    noteEvent(state, "powered", seat, time, { circuit, node });
    const following = wantedNode(state, circuit);
    isGoingOn = state.open.some((entry) => {
      return entry.node === following;
    });
  }
  state.focus[seat] = circuit;
  if (isComplete(state, circuit)) {
    finishCircuit(state, circuit, seat, time);
  }
}

// Shoots a node you can see. Out of turn it only opens for a moment.
function shootNode(state, seat, node, time) {
  if (!NODES[node].spots.includes(state.spots[seat]) || !isCharged(state, seat, time) || hasPower(state, node)) {
    return false;
  }
  const isOpen = state.open.some((entry) => {
    return entry.node === node;
  });
  if (isOpen) {
    return false;
  }
  const { circuit } = NODES[node];
  if (wantedNode(state, circuit) === node) {
    powerNode(state, circuit, seat, time);
    return true;
  }
  state.open.push({ node, seat, until: time + OPEN_MILLISECONDS });
  noteEvent(state, "opened", seat, time, { circuit, node });
  return true;
}

// A node that was shot too early shuts off again. Now it counts as a wrong one, but in a party only
// when a person shot it.
export function shutNode(state, index, time) {
  const { node, seat } = state.open[index];
  const { circuit } = NODES[node];
  state.open.splice(index, 1);
  if (isHuman(state, seat)) {
    state.circuits[circuit].wrongs += 1;
  }
  noteEvent(state, "shut", seat, time, { circuit, node });
}

// ---------------------------------------------------------------------------
// Arctrician, Minotaurs and Supplicants
// ---------------------------------------------------------------------------

// Somebody's Arctrician is over. Nodes keep their power.
export function runOut(state, seat, time) {
  state.chargedUntil[seat] = null;
  noteEvent(state, "expired", seat, time);
}

// Steps into a pool of light: a full charge, or whatever is left when that is more.
function standInPool(state, seat, time) {
  const pool = state.pools.find((entry) => {
    return entry.spot === state.spots[seat] && isPoolFor(entry, seat, time);
  });
  if (pool === undefined) {
    return false;
  }
  pool.takenBy.push(seat);
  let until = time + CHARGE_MILLISECONDS;
  if (state.chargedUntil[seat] !== null) {
    until = Math.max(until, state.chargedUntil[seat]);
  }
  state.chargedUntil[seat] = until;
  state.charges[seat] += 1;
  noteEvent(state, "charged", seat, time);
  return true;
}

export function dryPool(state, index) {
  state.pools.splice(index, 1);
}

// Shoots the Minotaur where you stand. Its last hit leaves a pool, and the next is on its way.
function shootMinotaur(state, seat, time) {
  const spot = state.spots[seat];
  const minotaur = state.minotaurs.find((entry) => {
    return entry.spot === spot && entry.hits > 0;
  });
  if (minotaur === undefined) {
    return false;
  }
  minotaur.hits -= 1;
  if (minotaur.hits === 0) {
    state.pools.push({ spot, until: time + POOL_MILLISECONDS, takenBy: [] });
    noteEvent(state, "pool", seat, time, { spot });
    minotaur.spot = drawMinotaurSpot(state, spot);
    minotaur.at = time + MINOTAUR_BACK_MILLISECONDS;
  }
  return true;
}

// The next Minotaur comes up at the place that was drawn for it.
export function bringMinotaur(state, index, time) {
  state.minotaurs[index].hits = minotaurHits(state);
  noteEvent(state, "minotaur", 0, time, { spot: state.minotaurs[index].spot });
}

// Shoots a Supplicant where you stand; one shot is enough for each.
function shootSwarm(state, seat, time) {
  const index = state.swarms.findIndex((swarm) => {
    return swarm.spot === state.spots[seat];
  });
  if (index === -1) {
    return false;
  }
  state.swarms[index].count -= 1;
  if (state.swarms[index].count === 0) {
    state.swarms.splice(index, 1);
    noteEvent(state, "cleared", seat, time);
  }
  return true;
}

// Where each seat is for the Supplicants: somebody who set off long enough ago is out of reach, and
// counts as being in the next place on their way.
function reachableSpots(state, time) {
  return state.spots.map((spot, seat) => {
    const current = state.walks[seat];
    if (current !== null && time - current.from >= ESCAPE_MILLISECONDS) {
      return current.next;
    }
    return spot;
  });
}

// Lights the fuse of every swarm that has somebody in the same place.
function lightFuses(state, time) {
  const spots = reachableSpots(state, time);
  for (const swarm of state.swarms) {
    if (swarm.blowAt === null && spots.includes(swarm.spot)) {
      swarm.moveAt = null;
      swarm.blowAt = time + SWARM_FUSE_MILLISECONDS;
    }
  }
}

// The Supplicants fly one place on towards the nearest Guardian.
export function moveSwarm(state, index, time) {
  const swarm = state.swarms[index];
  const spots = reachableSpots(state, time);
  let nearest = spots[0];
  for (const spot of spots) {
    if (travelTime(swarm.spot, spot) < travelTime(swarm.spot, nearest)) {
      nearest = spot;
    }
  }
  swarm.spot = nextSpot(swarm.spot, nearest);
  swarm.moveAt = time + paceOf(state).swarmStep;
  lightFuses(state, time);
}

// The Supplicants blow up. Whoever is still there is knocked down, and so is somebody who only
// just set off: their walk is over. When everybody got away, they go after them instead.
export function blowUp(state, index, time) {
  const swarm = state.swarms[index];
  const spots = reachableSpots(state, time);
  if (!spots.includes(swarm.spot)) {
    swarm.blowAt = null;
    swarm.moveAt = time;
    return;
  }
  state.swarms.splice(index, 1);
  spots.forEach((spot, seat) => {
    if (spot !== swarm.spot) {
      return;
    }
    state.dazedUntil[seat] = time + DAZED_MILLISECONDS;
    state.walks[seat] = null;
    if (isHuman(state, seat)) {
      state.slips += 1;
    }
    noteEvent(state, "blast", seat, time, { spot });
  });
}

// ---------------------------------------------------------------------------
// Every move
// ---------------------------------------------------------------------------

// Whether a value is a whole number from 0 up to (not including) `count`.
function isIndex(value, count) {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// Sets off, or picks another goal in the middle of a walk: then the stretch you're on is
// finished first.
function walk(state, seat, to, time) {
  const current = state.walks[seat];
  if (!isIndex(to, SPOTS.length)) {
    return false;
  }
  if (current !== null) {
    if (current.to === to) {
      return false;
    }
    current.to = to;
    return true;
  }
  if (to === state.spots[seat]) {
    return false;
  }
  startStretch(state, seat, to, time);
  return true;
}

// Starts the stretch to the next place on the way.
function startStretch(state, seat, to, time) {
  const from = state.spots[seat];
  const next = nextSpot(from, to);
  state.walks[seat] = { to, next, from: time, at: time + walkTime(state, from, next) };
}

// Somebody who walked to a place where only one unfinished circuit runs is following that one now,
// unless they already know where the next node of their own circuit is.
function noticeCable(state, seat) {
  const spot = state.spots[seat];
  const own = state.focus[seat];
  if (!isHuman(state, seat) || own === null || whereTo(state, own, spot).isKnown) {
    return;
  }
  const running = CIRCUITS.map((circuit, index) => {
    return index;
  }).filter((index) => {
    return !isComplete(state, index) && CIRCUITS[index].path.some((step) => {
      return step.spot === spot;
    });
  });
  if (running.length === 1) {
    state.focus[seat] = running[0];
  }
}

// Somebody gets to the next place on their way.
export function arrive(state, seat) {
  const { to, next, at } = state.walks[seat];
  state.spots[seat] = next;
  state.walks[seat] = null;
  if (!state.visited.includes(next)) {
    state.visited.push(next);
  }
  if (next !== to) {
    startStretch(state, seat, to, at);
  } else {
    noticeCable(state, seat);
  }
  lightFuses(state, at);
}

// The moves of a seat that stands still. Each returns how long it takes in milliseconds, or
// null when it wasn't possible; the state is changed only when it was.
function performTurn(state, action, time) {
  const seat = action.g;
  let isDone = false;
  let wait = SHOT_MILLISECONDS;
  if (action.k === "shoot" && TARGETS[action.n] === "minotaur") {
    isDone = shootMinotaur(state, seat, time);
  } else if (action.k === "shoot" && TARGETS[action.n] === "supplicants") {
    isDone = shootSwarm(state, seat, time);
  } else if (action.k === "node") {
    wait = NODE_SHOT_MILLISECONDS;
    isDone = isIndex(action.n, NODES.length) && shootNode(state, seat, action.n, time);
  } else if (action.k === "pool") {
    wait = POOL_STEP_MILLISECONDS;
    isDone = standInPool(state, seat, time);
  }
  if (isDone) {
    return wait;
  }
  return null;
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
    if (action.v !== PACE) {
      state.pace = OLD_PACE;
    }
    wakeTown(state, time);
    return true;
  }
  if (action.k === "bot") {
    return handToBot(state, action.h, time);
  }
  const seat = action.g;
  if (!isLive(state) || time < state.freeAt[seat] || time < state.dazedUntil[seat]) {
    return false;
  }
  if (action.k === "walk") {
    return walk(state, seat, action.a, time);
  }
  if (state.walks[seat] !== null) {
    return false;
  }
  const wait = performTurn(state, action, time);
  if (wait === null) {
    return false;
  }
  state.freeAt[seat] = time + wait;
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
