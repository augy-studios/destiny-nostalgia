// What one guardian may see of a Verity game: the only thing a screen draws.
// viewFor(state, guardian, time) brings the game up to `time` and returns plain
// JSON (under 8 KB) holding ONLY what that guardian could see. It never holds
// the seed, the Ghost pedestal map, who sees whose statue, the deal, another
// room's wall or hand, or the statue of a fallen guardian (to someone alive).
// In a co-op party the host sends each player only their own view.
//
// Shape of a view (v is 1; a screen should ignore fields it does not know):
//   v, mode, you, t, round (0..2), rounds (3), phase, outcome (null|"won"|"wipe"),
//   timer (null | { endsAt, kind: "imminent"|"revive" }),
//   role ("outside"|"inside"|"survivor"|"dead"|"carrier"|"waiting"),
//   guardians [{ name, shell, helmet, colour, isHuman, isAlive, isYou }],
//   callouts [{ from, kind: "key"|"ghost", shapes?, h?, p?, at }],
//   inside, outside, ghosts (each null when it does not apply to this guardian),
//   hint (null or one of HINT_CODES), result (null until the game is over).

import { GUARDIAN_COLOURS } from "./verity-looks.js";
import {
  currentWave, exitBlockOf, FIRST_RULES, hasInsideOgres, hasReceivedBoth, hasShapeToSend, holdingLetters, INSIDE_KNIGHTS, insideKnights, insidePlan, isDoublingUp, KNIGHTS_PER_WAVE, knowsGhostPedestal, latestKey, looksEmpty, MAX_CALLOUTS,
  MODE_GHOSTS, roomLetters, roomOf, roundData, isHuman, isOutside, sendTargetOf, shouldPassOn,
} from "./verity-ops.js";
import { advanceTo } from "./verity-rules.js";
import { needOf } from "./verity-shapes.js";

// Which Ghost-event role a guardian has right now.
function ghostRole(state, guardian) {
  const ghost = state.ghost;
  if (!ghost.alive[guardian]) {
    return "dead";
  }
  if (ghost.kind === "B" && guardian === ghost.survivor) {
    return "survivor";
  }
  return "carrier";
}

// The guardian's role in this moment of the game.
function roleOf(state, guardian) {
  if (state.phase === "done") {
    return "waiting";
  }
  if (state.ghost !== null) {
    return ghostRole(state, guardian);
  }
  const data = roundData(state);
  if (state.fixed.mode === MODE_GHOSTS) {
    if (data.survivor === guardian) {
      return "survivor";
    }
    return "dead";
  }
  if (data.insideTeam.includes(guardian)) {
    return "inside";
  }
  if (data.outsideTeam.includes(guardian)) {
    return "outside";
  }
  return "waiting";
}

// The roster everybody sees: name, shell, helmet, colour, whether a person plays them.
function guardiansView(state, guardian) {
  const list = [];
  for (let index = 0; index < 6; index += 1) {
    let isAlive = true;
    if (state.ghost !== null) {
      isAlive = state.ghost.alive[index];
    }
    list.push({
      name: state.fixed.names[index],
      shell: state.fixed.shells[index],
      helmet: state.fixed.helmets[index],
      colour: GUARDIAN_COLOURS[index],
      isHuman: isHuman(state, index),
      isAlive,
      isYou: index === guardian,
    });
  }
  return list;
}

// The newest callouts in the form a screen reads.
function calloutsView(state) {
  return state.callouts.slice(-MAX_CALLOUTS).map((callout) => {
    if (callout.k === "key") {
      return { from: callout.f, kind: "key", shapes: callout.c, at: callout.a };
    }
    return { from: callout.f, kind: "ghost", h: callout.h, p: callout.p, at: callout.a };
  });
}

// What a guardian in an inside room sees: the three statues, their own wall and hand.
function insideView(state, room) {
  const data = roundData(state);
  const inside = state.inside;
  const hand = inside.hand[room];
  const isExited = inside.exited[room];
  const isActive = state.phase === "play" && !isExited;
  let exitBlock = null;
  if (isActive) {
    exitBlock = exitBlockOf(state, room);
  }
  const canTakeNow = isActive && (hand === null || hand.length === 1);
  // By the first rules a room had a knight for each shape, and no ogres.
  let knights = inside.holdings[room].map((holding, index) => {
    return { shape: holding.s, isDown: false, index };
  });
  let ogres = [];
  if (state.rules !== FIRST_RULES) {
    const hasOgres = hasInsideOgres(state, room);
    knights = insideKnights(state, room).map(({ index, isDown }) => {
      let shape = null;
      if (index >= 0) {
        shape = inside.holdings[room][index].s;
      }
      return { shape, isDown, index };
    });
    ogres = inside.ogres[room].map((isStanding) => {
      return { isUp: hasOgres && isStanding, isDown: hasOgres && !isStanding };
    });
  }
  const teammates = [];
  for (let other = 0; other < 3; other += 1) {
    if (other !== room) {
      teammates.push({ room: other, isExited: inside.exited[other] });
    }
  }
  // Your own shape can come round again after both other rooms had one from you. Only the
  // rules know who sent theirs on, so then the view says who needs it.
  let sendTo = null;
  const hasGivenBoth = teammates.every((mate) => {
    return mate.isExited || inside.given[room][mate.room];
  });
  if (state.rules !== FIRST_RULES && hand === data.key[room] && hasGivenBoth) {
    const target = sendTargetOf(state, room, hand);
    if (target >= 0) {
      sendTo = target;
    }
  }
  // Once out through the glass you stand in the hall, in front of its three statues.
  let hallStatues = null;
  if (isExited) {
    hallStatues = data.key.map(needOf);
    if (state.outside !== null) {
      hallStatues = state.outside.statues.slice();
    }
  }
  return {
    room,
    hallStatues,
    sendTo,
    statues: data.key.map((shape, index) => {
      return { shape, isYou: index === room, isCleared: index === room || inside.received[room].includes(shape) || hasReceivedBoth(state, room) };
    }),
    holdings: inside.holdings[room].map((holding) => {
      return holding.s;
    }),
    hand,
    received: inside.received[room].slice(),
    knights,
    ogres,
    canTake: knights.map((knight) => {
      return canTakeNow && knight.shape !== null;
    }),
    // Leaving a shape is only worth offering while others wait behind it.
    canLeave: knights.map((knight) => {
      return isActive && state.rules !== FIRST_RULES && knight.shape !== null && inside.holdings[room].length > 1;
    }),
    canHitOgre: ogres.map((ogre) => {
      return isActive && ogre.isUp;
    }),
    canSend: [0, 1, 2].map((index) => {
      if (isActive && state.rules !== FIRST_RULES && hand !== null && hand.length === 2) {
        // Into any statue: it brings the knights back with both shapes.
        return true;
      }
      return isActive && hand !== null && hand.length === 1 && index !== room && !inside.exited[index];
    }),
    canExit: isActive && exitBlock === null,
    exitBlock,
    isExited,
    teammates,
  };
}

// What an outside guardian sees: statues, knights, the ogres, shapes on the floor, their hand.
function outsideView(state, guardian) {
  const outside = state.outside;
  const hand = outside.hands[guardian];
  const key = latestKey(state);
  const isActive = state.phase === "play" || state.phase === "eventA";
  const wave = currentWave(state);
  const hasOgres = !outside.knights.some(Boolean);
  const canUseHand = hand === null || hand.length === 1;
  return {
    statues: outside.statues.map((solid, index) => {
      let target = null;
      if (key !== null) {
        target = needOf(key[index]);
      }
      let stagedShape = null;
      if (outside.staged !== null && outside.staged.s === index) {
        stagedShape = outside.staged.x;
      }
      return { solid, target, stagedShape };
    }),
    key,
    knights: wave.slice(0, KNIGHTS_PER_WAVE).map((shape, index) => {
      return { shape, isAlive: outside.knights[index] };
    }),
    // The ogres come once the knights are down. `isDown` is one already beaten this wave.
    ogres: outside.ogres.map((isStanding) => {
      return { isUp: hasOgres && isStanding, isDown: hasOgres && !isStanding };
    }),
    floor: outside.floor.map((item) => {
      return { n: item.n, shape: item.s };
    }),
    hand,
    canKill: outside.knights.map((isAlive) => {
      return isActive && isAlive;
    }),
    canHitOgre: outside.ogres.map((isStanding) => {
      return isActive && hasOgres && isStanding;
    }),
    canPick: outside.floor.map(() => {
      return isActive && canUseHand;
    }),
    canDissect: outside.statues.map((solid, index) => {
      const isStaged = outside.staged !== null && outside.staged.s === index;
      return isActive && key !== null && hand !== null && hand.length === 1 && solid.includes(hand) && !isStaged;
    }),
    canDump: isActive && hand !== null && hand.length === 2,
    swaps: outside.swaps,
  };
}

// What a guardian sees in a Ghost event. Someone alive sees the statues of the living and every
// Ghost lying in the hall; someone fallen sees just the one statue they are shown.
function ghostsView(state, guardian) {
  const ghost = state.ghost;
  const isAlive = ghost.alive[guardian];
  let sees = null;
  // Anyone who fell sees one statue, and keeps seeing it until they have called it out.
  if (ghost.dead.includes(guardian) && (!isAlive || !ghost.called[guardian])) {
    const seen = ghost.sees[guardian];
    sees = { h: seen, p: ghost.pedestalOf[seen] };
  }
  const pedestals = [];
  for (let pedestal = 0; pedestal < 6; pedestal += 1) {
    const owner = ghost.pedestalOf.indexOf(pedestal);
    let statue = null;
    if (isAlive && ghost.alive[owner]) {
      statue = owner;
    }
    if (sees !== null && sees.p === pedestal) {
      statue = sees.h;
    }
    pedestals.push({ statue });
  }
  let carrying = null;
  if (ghost.carrying[guardian] >= 0) {
    carrying = ghost.carrying[guardian];
  }
  let canCarry = [];
  if (isAlive && carrying === null) {
    canCarry = ghost.lying.slice();
  }
  return {
    pedestals,
    lying: ghost.lying.slice(),
    carrying,
    canCarry,
    canDeposit: [0, 1, 2, 3, 4, 5].map((pedestal) => {
      return isAlive && carrying !== null && looksEmpty(ghost, pedestal) && knowsGhostPedestal(state, guardian, carrying, state.t);
    }),
    sees,
    hasCalled: ghost.called[guardian],
  };
}

// The hint for a room with two knights at a time, by what they and the hand hold.
function knightHint(state, room) {
  const inside = state.inside;
  const own = roundData(state).key[room];
  const need = needOf(own);
  const hand = inside.hand[room];
  const wallShapes = inside.holdings[room].map((holding) => {
    return holding.s;
  });
  if (hand !== null && hand.length === 2) {
    const block = exitBlockOf(state, room);
    if (block === null) {
      return "leave";
    }
    if (["waitPairs", "waitEvent", "waitOutside"].includes(block)) {
      return block;
    }
    return "sendBack";
  }
  if (hand === own) {
    if (isDoublingUp(state, room)) {
      return "waitDouble";
    }
    return "giveOwn";
  }
  if (hand !== null && shouldPassOn(state, room, hand)) {
    return "gatherToOwner";
  }
  if (roomLetters(state, room) === need && hasReceivedBoth(state, room)) {
    if (hasInsideOgres(state, room)) {
      return "hitOgre";
    }
    return "collect";
  }
  if (hand !== null) {
    // One of the two to keep. It has to go round again if something is waiting to be sent.
    if (hasShapeToSend(state, room, wallShapes)) {
      return "sendRound";
    }
    return "waitShapes";
  }
  if (hasInsideOgres(state, room)) {
    return "hitOgre";
  }
  const upShapes = insideKnights(state, room).filter((knight) => {
    return knight.index >= 0;
  }).map((knight) => {
    return wallShapes[knight.index];
  });
  const isOneToPassOn = upShapes.some((shape) => {
    return shape !== own && shouldPassOn(state, room, shape);
  });
  if (isOneToPassOn) {
    return "gatherToOwner";
  }
  const hasForeignToPassOn = wallShapes.some((shape) => {
    return shape !== own && shouldPassOn(state, room, shape);
  });
  if (!hasForeignToPassOn && isDoublingUp(state, room)) {
    return "waitDouble";
  }
  if (hasShapeToSend(state, room, upShapes)) {
    return "giveOwn";
  }
  if (hasShapeToSend(state, room, wallShapes.slice(0, INSIDE_KNIGHTS))) {
    return "leaveShape";
  }
  if (hasShapeToSend(state, room, wallShapes)) {
    return "sendRound";
  }
  return "waitShapes";
}

// A friendly hint code for what to do inside, from the room's wall and hand.
function insideHint(state, room) {
  const data = roundData(state);
  const inside = state.inside;
  const hand = inside.hand[room];
  const need = needOf(data.key[room]);
  if (inside.exited[room]) {
    return "waitTeam";
  }
  if (state.phase !== "play") {
    return "waitTeam";
  }
  if (state.rules !== FIRST_RULES) {
    return knightHint(state, room);
  }
  if (hand === null) {
    const plan = insidePlan(state, room);
    if (plan.kind === "exit") {
      return "collect";
    }
    if (plan.kind === "gather") {
      return "gatherToOwner";
    }
    if (plan.kind === "give") {
      return "giveOwn";
    }
    return plan.code;
  }
  if (hand.length === 1) {
    if (hand === data.key[room]) {
      return "giveOwn";
    }
    const together = [hand, holdingLetters(state, room)].join("").split("").sort().join("");
    if (together === need) {
      return "collect";
    }
    return "gatherToOwner";
  }
  if (hand !== need) {
    return "dropHand";
  }
  const block = exitBlockOf(state, room);
  if (block === null) {
    return "leave";
  }
  if (block === "needClear") {
    return "dropHand";
  }
  if (block === "needReceive") {
    // The right shape, but made from shapes that weren't sent: put it back and wait for the team.
    return "waitReceive";
  }
  return block;
}

// A hint code for what to do outside.
function outsideHint(state, guardian) {
  const outside = state.outside;
  const hand = outside.hands[guardian];
  if (latestKey(state) === null) {
    return "waitKey";
  }
  if (hand !== null && hand.length === 2) {
    return "dump";
  }
  if (hand !== null) {
    return "dissect";
  }
  if (outside.floor.length > 0) {
    return "pickShape";
  }
  if (outside.knights.some(Boolean)) {
    return "findKnight";
  }
  return "hitOgre";
}

// A hint code for a Ghost event.
function ghostHint(state, guardian) {
  const ghost = state.ghost;
  if (ghost.dead.includes(guardian) && !ghost.called[guardian]) {
    return "callOut";
  }
  if (!ghost.alive[guardian]) {
    return "waitRevive";
  }
  if (ghost.carrying[guardian] >= 0) {
    if (!knowsGhostPedestal(state, guardian, ghost.carrying[guardian], state.t)) {
      return "waitCall";
    }
    return "deposit";
  }
  if (ghost.lying.length > 0) {
    return "carry";
  }
  return "waitTeam";
}

// The one hint for this guardian now (a code from HINT_CODES), or null.
function hintFor(state, guardian) {
  if (state.phase === "intro") {
    return "readStatues";
  }
  if (state.phase === "done") {
    return null;
  }
  if (state.ghost !== null) {
    const ghostCode = ghostHint(state, guardian);
    const isOutsideDissecting = state.phase === "eventA" && state.outside !== null && isOutside(state, guardian);
    if (ghostCode === "waitTeam" && isOutsideDissecting) {
      return outsideHint(state, guardian);
    }
    return ghostCode;
  }
  const room = roomOf(state, guardian);
  if (state.inside !== null && room >= 0) {
    return insideHint(state, room);
  }
  if (state.outside !== null && isOutside(state, guardian)) {
    return outsideHint(state, guardian);
  }
  return null;
}

// The timer to draw: the round's 3:30, or the Ghost event's minute.
function timerView(state) {
  if (state.ghost !== null && state.ghost.endsAt !== null) {
    return { endsAt: state.ghost.endsAt, kind: "revive" };
  }
  if (state.endsAt !== null) {
    return { endsAt: state.endsAt, kind: "imminent" };
  }
  return null;
}

// How the last finished round ended, or null.
function outcomeOf(state) {
  let last = null;
  for (const result of state.results) {
    if (result !== null) {
      last = result;
    }
  }
  if (last === null || state.phase === "play" || state.phase === "eventA" || state.phase === "eventB") {
    return null;
  }
  return last.o;
}

// The whole view for one guardian at `time`.
export function viewFor(state, guardian, time) {
  const current = advanceTo(state, time);
  const room = roomOf(current, guardian);
  let inside = null;
  if (current.inside !== null && room >= 0) {
    inside = insideView(current, room);
  }
  let outside = null;
  if (current.outside !== null && isOutside(current, guardian)) {
    outside = outsideView(current, guardian);
  }
  let ghosts = null;
  if (current.ghost !== null) {
    ghosts = ghostsView(current, guardian);
  }
  let result = null;
  if (current.phase === "done") {
    let total = 0;
    const rounds = current.results.map((entry) => {
      if (entry === null) {
        return { outcome: null, base: 0 };
      }
      total += entry.b;
      return { outcome: entry.o, base: entry.b, reason: entry.r };
    });
    result = { score: total, rounds };
  }
  return {
    v: 1,
    mode: current.fixed.mode,
    you: guardian,
    t: current.t,
    round: Math.min(current.round, 2),
    rounds: 3,
    phase: current.phase,
    outcome: outcomeOf(current),
    timer: timerView(current),
    role: roleOf(current, guardian),
    guardians: guardiansView(current, guardian),
    callouts: calloutsView(current),
    inside,
    outside,
    ghosts,
    hint: hintFor(current, guardian),
    result,
  };
}
