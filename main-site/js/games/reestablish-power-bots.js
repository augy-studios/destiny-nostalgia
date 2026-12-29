// What to do next in Reestablish Power, as far as the players can know: adviceFor() gives it
// for one seat. The hints on the screen are this advice, and the bots who fill the empty seats
// of a party follow it, so a bot never knows more than somebody has seen. A bot takes one
// step each time it is due, and the step is a pure function of the state, so the browser and
// the server always see the same bots. Nothing a bot does is written in the log.
//
// The last node of a circuit bots leave to a person for a while: they call out that it's
// ready. Only when nobody shoots it does a bot do it.

import {
  CIRCUIT_COUNT, hasPower, isCharged, isComplete, isHuman, isLive, isPoolFor, noteEvent, paceOf, performAction, scheduleBot, TARGETS, wantedNode,
  walkTime, whereTo,
} from "./reestablish-power-ops.js";
import { CIRCUITS, nextSpot, NODES } from "./reestablish-power-map.js";

const BOT_SHOT_MILLISECONDS = 500;

// How long after its call a bot leaves the last node of a circuit to the people.
export const LAST_NODE_WAIT_MILLISECONDS = 15000;

// With less Arctrician than this left, a pool at your feet is worth stepping into.
const TOP_UP_MILLISECONDS = 20000;

// How much longer Arctrician or a pool has to last than the walk there takes. Nobody shoots in
// the very moment they arrive.
const ARRIVAL_MILLISECONDS = 1000;

// How circuits are weighed against each other, in milliseconds of walking: one that somebody
// else is busy with, and one a bot has called out. The one a bot is busy with itself (ownCost) and
// what spreads out the seats at the start (seatCost) go with the pace of the run. A person
// stays with their circuit until it's done: learning a second cable halfway only confuses.
const TAKEN_COST = 45000;
const CALLED_COST = -30000;
const PERSON_OWN_COST = -1000000;

// Where a seat stands, or gets to next when they're on a walk.
function standingSpot(state, seat) {
  if (state.walks[seat] !== null) {
    return state.walks[seat].next;
  }
  return state.spots[seat];
}

// Whether the last node of a circuit is still being left to the people.
function isLeftToPeople(state, circuit, time) {
  const { calledAt } = state.circuits[circuit];
  return calledAt !== null && time < calledAt + LAST_NODE_WAIT_MILLISECONDS;
}

// How far away a circuit's next node is for a seat, in walking time, with what speaks for and
// against it. Seats start with different circuits, so that a party splits up.
function circuitCost(state, seat, circuit) {
  const pace = paceOf(state);
  const from = standingSpot(state, seat);
  let cost = walkTime(state, from, whereTo(state, circuit, from).spot);
  cost += pace.seatCost * ((circuit - seat + CIRCUIT_COUNT) % CIRCUIT_COUNT);
  if (state.focus[seat] === circuit) {
    if (isHuman(state, seat)) {
      cost += PERSON_OWN_COST;
    } else {
      cost += pace.ownCost;
    }
  }
  const isTaken = state.focus.some((busyWith, other) => {
    return other !== seat && busyWith === circuit;
  });
  if (isTaken) {
    cost += TAKEN_COST;
  }
  if (isHuman(state, seat) && state.circuits[circuit].calledAt !== null) {
    cost += CALLED_COST;
  }
  return cost;
}

// The circuit a seat should go for, or null when there's none left for them.
function chooseCircuit(state, seat, time) {
  let best = null;
  for (let circuit = 0; circuit < CIRCUIT_COUNT; circuit += 1) {
    const isBotWaiting = !isHuman(state, seat) && isLeftToPeople(state, circuit, time);
    if (isComplete(state, circuit) || isBotWaiting) {
      continue;
    }
    const cost = circuitCost(state, seat, circuit);
    if (best === null || cost < best.cost) {
      best = { circuit, cost };
    }
  }
  if (best === null) {
    return null;
  }
  return best.circuit;
}

// Keeps a person with the circuit their hint is about, from their first move on. Called before
// every move of a seat.
export function settleOnCircuit(state, seat, time) {
  if (!isLive(state) || !isHuman(state, seat) || state.focus[seat] !== null) {
    return;
  }
  state.focus[seat] = chooseCircuit(state, seat, time);
}

// How long it takes a seat to be at a place and ready to do something there: the rest of the
// stretch they're on, the way from there, and a moment to look round.
function arrivalTime(state, seat, spot, time) {
  let wait = walkTime(state, standingSpot(state, seat), spot);
  if (state.walks[seat] !== null) {
    wait += state.walks[seat].at - time;
  }
  if (wait > 0) {
    wait += ARRIVAL_MILLISECONDS;
  }
  return wait;
}

// The best entry of a list of things with a spot, or null. The way from there to the goal counts
// double, because Arctrician runs down on it.
function handiest(state, from, entries, goal) {
  let best = null;
  for (const entry of entries) {
    const cost = walkTime(state, from, entry.spot) + 2 * walkTime(state, entry.spot, goal);
    if (best === null || cost < best.cost) {
      best = { entry, cost };
    }
  }
  if (best === null) {
    return null;
  }
  return best.entry;
}

// One piece of advice. `spot` is where to do it, `way` the next place on the way there (null
// when you're there already), and `move` the move that does it, without t and g.
function advice(state, seat, code, spot, move, circuit, node) {
  const from = standingSpot(state, seat);
  if (from === spot) {
    return { code, circuit, node, spot, way: null, move };
  }
  return { code, circuit, node, spot, way: nextSpot(from, spot), move: { k: "walk", a: spot } };
}

// How to get Arctrician for a node at `goal`: a pool that's still there when you arrive, or else a
// Minotaur.
function fetchCharge(state, seat, time, circuit, goal) {
  const from = standingSpot(state, seat);
  const pool = handiest(state, from, state.pools.filter((entry) => {
    return isPoolFor(entry, seat, time + arrivalTime(state, seat, entry.spot, time));
  }), goal);
  if (pool !== null) {
    return advice(state, seat, "pool", pool.spot, { k: "pool" }, circuit, null);
  }
  const minotaur = handiest(state, from, state.minotaurs.filter((entry) => {
    return entry.hits > 0;
  }), goal);
  if (minotaur !== null) {
    return advice(state, seat, "minotaur", minotaur.spot, { k: "shoot", n: TARGETS.indexOf("minotaur") }, circuit, null);
  }
  return { code: "wait", circuit, node: null, spot: null, way: null, move: null };
}

// What a seat had best do now, as { code, circuit, node, spot, way, move }, or null when
// the game isn't running. The codes:
//   supplicants  shoot the Supplicants that are here
//   pool         step into the pool of light (or go there)
//   minotaur     shoot the Minotaur (or go there)
//   node         shoot this node (or go to where you can see it)
//   follow       follow this circuit's cable: nobody has been to its next node yet
//   wait         the next Minotaur is on its way
export function adviceFor(state, seat, time) {
  if (!isLive(state)) {
    return null;
  }
  const from = standingSpot(state, seat);
  const isSwarmHere = state.swarms.some((swarm) => {
    return swarm.spot === from;
  });
  if (isSwarmHere) {
    return advice(state, seat, "supplicants", from, { k: "shoot", n: TARGETS.indexOf("supplicants") }, null, null);
  }
  const circuit = chooseCircuit(state, seat, time);
  if (circuit === null) {
    return { code: "wait", circuit: null, node: null, spot: null, way: null, move: null };
  }
  const goal = whereTo(state, circuit, from);
  let left = 0;
  if (isCharged(state, seat, time)) {
    left = state.chargedUntil[seat] - time;
  }
  const isPoolHere = state.pools.some((entry) => {
    return entry.spot === from && isPoolFor(entry, seat, time + arrivalTime(state, seat, from, time));
  });
  // In the middle of a circuit a second charge costs points, so there it's only for when the first
  // one won't last.
  const isMidCircuit = state.circuits[circuit].charges[seat] === state.charges[seat];
  if (isPoolHere && left < TOP_UP_MILLISECONDS && !isMidCircuit) {
    return advice(state, seat, "pool", from, { k: "pool" }, circuit, null);
  }
  if (!goal.isKnown) {
    return advice(state, seat, "follow", goal.spot, null, circuit, null);
  }
  if (left <= arrivalTime(state, seat, goal.spot, time)) {
    return fetchCharge(state, seat, time, circuit, goal.spot);
  }
  const node = wantedNode(state, circuit);
  return advice(state, seat, "node", goal.spot, { k: "node", n: node }, circuit, node);
}

// Whether a bot should call out a node instead of shooting it: the last one of a circuit,
// that nobody has called yet.
function shouldCall(state, move) {
  if (move.k !== "node") {
    return false;
  }
  const { circuit, order } = NODES[move.n];
  const isLast = order === CIRCUITS[circuit].nodes.length - 1 && !hasPower(state, move.n);
  return isLast && state.circuits[circuit].calledAt === null;
}

// Lets a bot take the step that is due, and sets when its next one comes.
export function runBotStep(state, seat, time) {
  const plan = adviceFor(state, seat, time);
  let move = null;
  if (plan !== null) {
    move = plan.move;
    if (plan.circuit !== null) {
      state.focus[seat] = plan.circuit;
    }
  }
  if (move !== null && shouldCall(state, move)) {
    const { circuit } = NODES[move.n];
    state.circuits[circuit].calledAt = time;
    state.focus[seat] = null;
    noteEvent(state, "ready", seat, time, { circuit, node: move.n });
  } else if (move !== null) {
    performAction(state, { ...move, t: time, g: seat }, time);
  }
  // When the step ended the game, nobody has a next step.
  if (!isLive(state)) {
    return;
  }
  scheduleBot(state, seat, time);
  if (move !== null && move.k === "shoot") {
    state.botAt[seat] = time + BOT_SHOT_MILLISECONDS;
  }
}
