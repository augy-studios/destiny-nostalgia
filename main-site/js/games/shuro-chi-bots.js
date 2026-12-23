// The bots of Shuro Chi, who fill the empty seats of a party and stand in for people who
// don't move for a while. A bot takes one step
// each time it is due, and the step is a pure function of the state, so the browser and
// the server always see the same bots. Nothing a bot does is written in the log.
//
// Bots leave room for people: a person can always have a crystal or a plate first, and
// bots plan round the plates people stand on, so that everyone still has one to go to.

import {
  canUseEssence, FOE_COUNT, hitsNeeded, isLive, isPresent, levelOf, performAction, planPlates, PRISM_COUNT, prismOnTheRight, scheduleBot,
} from "./shuro-chi-ops.js";

// How long bots leave crystals for people who aren't holding one yet.
const CRYSTAL_COURTESY_MILLISECONDS = 5000;
// A bot uses the Taken Essence when this little of her attack is left.
const ESSENCE_MILLISECONDS = 2200;
// A bot steps off this long before its plate would burn it.
const PLATE_CARE_MILLISECONDS = 2600;
// How long people get to look at a new picture before bots walk to it.
const PICTURE_COURTESY_MILLISECONDS = 1500;

// The crystal plate a seat stands on, or null.
function prismOf(state, seat) {
  const prism = state.prisms.findIndex((holder) => {
    return holder !== null && holder.guardian === seat;
  });
  if (prism === -1) {
    return null;
  }
  return prism;
}

// Shoots one of the Taken. Every bot starts at another one.
function shootTaken(state, seat) {
  for (let offset = 0; offset < FOE_COUNT; offset += 1) {
    const foe = (seat * 2 + offset) % FOE_COUNT;
    if (state.foes[foe] > 0) {
      return { k: "shoot", n: foe };
    }
  }
  return null;
}

// Which plate a bot on `prism` shoots at: the same way round as a beam that is
// already there, or else to the right.
function beamTarget(state, prism) {
  const right = prismOnTheRight(prism);
  const isGoingLeft = state.prisms.some((holder, other) => {
    return holder !== null && holder.target !== null && holder.target !== prismOnTheRight(other);
  });
  if (isGoingLeft) {
    return prismOnTheRight(right);
  }
  return right;
}

// Takes a crystal, or shoots the beam once all three plates have somebody on them.
function workCrystals(state, seat, time) {
  const prism = prismOf(state, seat);
  if (prism !== null) {
    const isEveryPlateHeld = state.prisms.every((holder) => {
      return holder !== null;
    });
    if (isEveryPlateHeld && state.prisms[prism].target === null) {
      return { k: "beam", p: prism, q: beamTarget(state, prism) };
    }
    return null;
  }
  const free = [];
  for (let other = 0; other < PRISM_COUNT; other += 1) {
    if (state.prisms[other] === null) {
      free.push(other);
    }
  }
  let keptForPeople = 0;
  if (time < state.phaseAt + CRYSTAL_COURTESY_MILLISECONDS) {
    keptForPeople = state.humans.filter((person) => {
      return isPresent(state, person) && prismOf(state, person) === null;
    }).length;
  }
  if (free.length <= keptForPeople) {
    return null;
  }
  return { k: "prism", p: free[free.length - 1] };
}

// Shoots Shuro Chi, and interrupts her when the bar won't go in time.
function shootBoss(state, seat, time) {
  const isLate = state.damage.endsAt - time < ESSENCE_MILLISECONDS;
  if (isLate && state.damage.hits < hitsNeeded(state) && canUseEssence(state, seat, time)) {
    return { k: "super" };
  }
  return { k: "fire" };
}

// In the puzzle room: shoots the Phalanx, gets off a plate that is about to burn, or
// goes to the plate it has in the plan.
function solvePicture(state, seat, time) {
  if (state.phalanx !== null) {
    return { k: "phalanx" };
  }
  const stand = state.stands[seat];
  if (stand !== null && time - stand.since > levelOf(state).plateBurnMilliseconds - PLATE_CARE_MILLISECONDS) {
    return { k: "off", h: seat };
  }
  if (time < state.openAt + PICTURE_COURTESY_MILLISECONDS) {
    return null;
  }
  const plan = planPlates(state);
  if (plan === null) {
    // The people stand where no bot can fill the rest. Getting off shows them that.
    if (stand !== null) {
      return { k: "off", h: seat };
    }
    return null;
  }
  if (stand !== null && stand.plate === plan[seat]) {
    return null;
  }
  return { k: "step", h: seat, p: plan[seat] };
}

function chooseMove(state, seat, time) {
  if (state.phase === "adds") {
    return shootTaken(state, seat);
  }
  if (state.phase === "prisms") {
    return workCrystals(state, seat, time);
  }
  if (state.phase === "damage") {
    return shootBoss(state, seat, time);
  }
  return solvePicture(state, seat, time);
}

// Lets a bot take the step that is due, and sets when its next one comes. A new phase
// has already given every bot a new time, which then stays.
export function runBotStep(state, seat, time) {
  const round = state.round;
  const phase = state.phase;
  const phaseAt = state.phaseAt;
  const move = chooseMove(state, seat, time);
  if (move !== null) {
    performAction(state, { ...move, t: time, g: seat }, time);
  }
  const hasMovedOn = state.round !== round || state.phase !== phase || state.phaseAt !== phaseAt;
  if (isLive(state) && !hasMovedOn) {
    scheduleBot(state, seat, time);
  }
}
