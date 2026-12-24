// What one player may see of Reestablish Power: the only thing a screen draws.
// viewFor(state, seat, time) returns plain JSON. It never holds the seed, where the next
// Minotaur or the next Supplicants will come from, or a node nobody has been near. What one
// player has seen the whole party knows, as if they talked to each other.
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, isShort, phase "intro"|"town"|"done", endsAt,
//   round (circuits finished in this game), rounds (how many it takes),
//   spot (the place you stand; on a walk the one you have left), about (what you see there),
//   ways [{ spot, name, milliseconds }]: where you can go in one step (from `spot`, or from the next
//          place when you're on a walk),
//   chargedUntil null | when your Arctrician runs out, canPool, canShoot (standing, with
//          Arctrician),
//   seats [{ name, isHuman, isYou, spot, walk null | { to, next, from, at }, chargedUntil, dazedUntil,
//          focus null | circuit }],
//   circuits [{ name, count, powered, isDone, wasLit (from the start of a short game), isOneCharge (nobody has
//          used a second charge on it so far), wrongs,
//          calledAt (a bot says its last node is ready), path [per step of the cable: the
//          place, or null while nobody knows it] }]. Its part from node n to node n + 1 is blue
//          when powered is n + 2 or more, else yellow,
//   nodes [{ index (n of "node"), circuit, order, isStart, isLast, place and spots (null while nobody
//          has been near), isHere (you see it now), canShoot, hasPower, openUntil null | time }],
//   cables [{ circuit, name, step (its place in that circuit's path), about, isLit, back null | { spot,
//          name } (towards the start node), on null | { spot, name } (towards the hatch) }]: the
//          cables you see where you stand. The last leg into the hatch says on: null,
//   minotaurs [{ spot, hits, mostHits, isHere }]: the ones that are there now,
//   pools [{ spot, until, isHere, isForYou }],
//   swarms [{ spot, count, isHere, blowAt null | time }],
//   foes [{ target (n of "shoot"), kind "minotaur"|"supplicants", left, most }] where you stand,
//   visited [places anybody has been to],
//   events [{ id, kind, seat, circuit, node, spot, at }]: the last few; lastEvent: the newest, or null,
//   slips, readyAt (your next move can't come before it), hint null | { code (one of HINT_CODES),
//          circuit, node, spot, way }: `spot` is where it is and `way` the next place on the way there, or null when
//          you're there. A hint button should walk to `spot` in one go: Arctrician runs down while you
//          stop at every place in between,
//   results [per circuit finished: null | { outcome, circuit, base, secondsLeft, isInOneGo, wrongs, slips,
//          timePoints }]: isInOneGo means on one charge. timePoints are for the time of the whole run;
//          they're 0 until the hatch opens, and then part of base,
//   isWon (at the end)
// Kinds of event: "pool" (a Minotaur fell), "minotaur", "charged", "expired", "powered", "opened",
// "shut", "complete", "hatch", "supplicants", "cleared", "blast", "ready" (a bot's call), "late".

import { adviceFor } from "./reestablish-power-bots.js";
import { CIRCUITS, neighboursOf, NODES, SPOTS, travelTime } from "./reestablish-power-map.js";
import { hasPower, isCharged, isComplete, isPoolFor, minotaurHits, TARGETS } from "./reestablish-power-ops.js";
import { advanceTo } from "./reestablish-power-rules.js";

export const HINT_CODES = ["start", "follow", "minotaur", "pool", "node", "supplicants", "wait"];

// Whether somebody has been to one of the places a node can be seen from.
function isNodeKnown(state, node) {
  return node.spots.some((spot) => {
    return state.visited.includes(spot);
  });
}

// Whether a player stands still at a place, with the game running.
function isStanding(state, seat) {
  return state.phase === "town" && state.walks[seat] === null;
}

function nodesView(state, seat) {
  const canShootNow = isStanding(state, seat) && isCharged(state, seat, state.t);
  return NODES.map((node, index) => {
    const isKnown = isNodeKnown(state, node);
    const isHere = state.walks[seat] === null && node.spots.includes(state.spots[seat]);
    const opened = state.open.find((entry) => {
      return entry.node === index;
    });
    let openUntil = null;
    if (opened !== undefined) {
      openUntil = opened.until;
    }
    let place = null;
    let spots = null;
    if (isKnown) {
      place = node.place;
      spots = node.spots;
    }
    return {
      index,
      circuit: node.circuit,
      order: node.order,
      isStart: node.order === 0,
      isLast: node.order === CIRCUITS[node.circuit].nodes.length - 1,
      place,
      spots,
      isHere,
      canShoot: isHere && canShootNow && openUntil === null && !hasPower(state, index),
      hasPower: hasPower(state, index),
      openUntil,
    };
  });
}

// The way of a cable as far as it's known: the places somebody has been to, and the ones you
// can see it lead to from there. That it ends at the hatch is known from the start.
function pathView(state, circuit) {
  const { path } = CIRCUITS[circuit];
  return path.map((step, index) => {
    const isKnown = [index - 1, index, index + 1].some((near) => {
      return path[near] !== undefined && state.visited.includes(path[near].spot);
    });
    if (isKnown || index === path.length - 1) {
      return step.spot;
    }
    return null;
  });
}

function circuitsView(state) {
  return CIRCUITS.map((circuit, index) => {
    const line = state.circuits[index];
    return {
      name: circuit.name,
      count: circuit.nodes.length,
      powered: line.powered,
      isDone: isComplete(state, index),
      wasLit: state.fixed.litCircuits.includes(index),
      isOneCharge: line.isOneCharge,
      wrongs: line.wrongs,
      calledAt: line.calledAt,
      path: pathView(state, index),
    };
  });
}

function placeOf(step) {
  if (step === undefined) {
    return null;
  }
  return { spot: step.spot, name: SPOTS[step.spot].name };
}

// The nearest step that leads to another place, going one way along a path from `index`.
function otherStep(path, index, direction) {
  let step = index + direction;
  while (path[step] !== undefined && path[step].spot === path[index].spot) {
    step += direction;
  }
  return path[step];
}

// The cables that run through the place where a player stands. When a cable has several nodes in
// one place, its steps there come one after the other. A step is lit when the cable coming in is
// blue: both the last node before it and the next one have power.
function cablesView(state, seat) {
  const cables = [];
  if (state.walks[seat] !== null) {
    return cables;
  }
  CIRCUITS.forEach((circuit, circuitIndex) => {
    circuit.path.forEach((step, index) => {
      if (step.spot !== state.spots[seat]) {
        return;
      }
      const nextWithNode = circuit.path.slice(index).find((later) => {
        return later.node !== null;
      });
      const needed = Math.max(2, nextWithNode.node + 1);
      cables.push({
        circuit: circuitIndex,
        name: circuit.name,
        step: index,
        about: step.about,
        isLit: state.circuits[circuitIndex].powered >= needed,
        back: placeOf(otherStep(circuit.path, index, -1)),
        on: placeOf(otherStep(circuit.path, index, 1)),
      });
    });
  });
  return cables;
}

// The foes that are there, and those that can be shot from where you stand.
function foesView(state, seat) {
  const here = state.spots[seat];
  const minotaurs = state.minotaurs.filter((minotaur) => {
    return minotaur.hits > 0;
  }).map((minotaur) => {
    return { spot: minotaur.spot, hits: minotaur.hits, mostHits: minotaurHits(state), isHere: minotaur.spot === here };
  });
  const swarms = state.swarms.map((swarm) => {
    return { spot: swarm.spot, count: swarm.count, isHere: swarm.spot === here, blowAt: swarm.blowAt };
  });
  const foes = [];
  if (isStanding(state, seat)) {
    for (const minotaur of minotaurs) {
      if (minotaur.isHere) {
        foes.push({ target: TARGETS.indexOf("minotaur"), kind: "minotaur", left: minotaur.hits, most: minotaur.mostHits });
      }
    }
    const count = swarms.reduce((sum, swarm) => {
      if (swarm.isHere) {
        return sum + swarm.count;
      }
      return sum;
    }, 0);
    if (count > 0) {
      foes.push({ target: TARGETS.indexOf("supplicants"), kind: "supplicants", left: count, most: count });
    }
  }
  return { minotaurs, swarms, foes };
}

// The advice for a seat, or null once the game is over. It only uses what the players know.
function hintFor(state, seat) {
  if (state.phase === "intro") {
    return { code: "start", circuit: null, node: null, spot: null, way: null };
  }
  const plan = adviceFor(state, seat, state.t);
  if (plan === null) {
    return null;
  }
  const { code, circuit, node, spot, way } = plan;
  return { code, circuit, node, spot, way };
}

function waysView(state, seat) {
  let from = state.spots[seat];
  if (state.walks[seat] !== null) {
    from = state.walks[seat].next;
  }
  return neighboursOf(from).map((spot) => {
    return { spot, name: SPOTS[spot].name, milliseconds: travelTime(from, spot) };
  });
}

// The view of one seat. `time` is the game time to look at; the state is brought up to
// it first.
export function viewFor(state, seat, time) {
  const now = advanceTo(state, Math.max(time, state.t));
  const { minotaurs, swarms, foes } = foesView(now, seat);
  const pools = now.pools.map((pool) => {
    return { spot: pool.spot, until: pool.until, isHere: pool.spot === now.spots[seat], isForYou: isPoolFor(pool, seat, now.t) };
  });
  let lastEvent = null;
  if (now.events.length > 0) {
    lastEvent = now.events[now.events.length - 1];
  }
  return {
    v: 1,
    you: seat,
    t: now.t,
    isParty: now.fixed.isParty,
    isShort: now.fixed.isShort,
    phase: now.phase,
    endsAt: now.endsAt,
    round: now.round,
    rounds: now.results.length,
    spot: now.spots[seat],
    about: SPOTS[now.spots[seat]].about,
    ways: waysView(now, seat),
    chargedUntil: now.chargedUntil[seat],
    canPool: isStanding(now, seat) && pools.some((pool) => {
      return pool.isHere && pool.isForYou;
    }),
    canShoot: isStanding(now, seat) && isCharged(now, seat, now.t),
    seats: now.fixed.names.map((name, index) => {
      return {
        name,
        isHuman: now.humans.includes(index),
        isYou: index === seat,
        spot: now.spots[index],
        walk: now.walks[index],
        chargedUntil: now.chargedUntil[index],
        dazedUntil: now.dazedUntil[index],
        focus: now.focus[index],
      };
    }),
    circuits: circuitsView(now),
    nodes: nodesView(now, seat),
    cables: cablesView(now, seat),
    minotaurs,
    pools,
    swarms,
    foes,
    visited: now.visited,
    events: now.events,
    lastEvent,
    slips: now.slips,
    readyAt: Math.max(now.freeAt[seat], now.dazedUntil[seat]),
    hint: hintFor(now, seat),
    results: now.results,
    isWon: now.phase === "done" && now.results.every((result) => {
      return result.outcome === "won";
    }),
  };
}
