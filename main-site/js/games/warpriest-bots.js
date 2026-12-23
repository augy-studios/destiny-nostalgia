// The bots of Warpriest. A bot takes one step each time its timer comes due,
// and the step is a pure function of the state, so the browser and the server
// always see the same bots. Nothing a bot does is written in the log: the log
// holds only what people do, and the bots follow from the seed and the time.
//
// A bot never uses anything its guardian couldn't know. It reads a glow only
// from a plate (visibleGlows), and otherwise goes by what was called out:
//   clear    shoots the foes on its own side, then helps the next side over
//   read     in the middle it reads, calls what it saw and steps off. On any plate it calls
//            what it sees. It steps on when a call names its plate. When a person plays, it
//            leaves working out the rest to them and only does it itself after a long wait
//   damage   stays in the aura and shoots. With no person free to go, the nearest bot runs
//            for the Brand Claimer. With a person holding the Brand it waits for the word
//   oculus   hides where a person hides, or at the nearest monolith when nobody has chosen

import {
  BOT_BOSS_HIT, BRAND_MILLISECONDS, CALL_FIVE_SECONDS, CALL_NOTHING_LIT, CALL_TEN_SECONDS, callOut, canTakeBrand,
  CLAIMS_PER_ROUND, grabClaimer, GUARDIAN_COUNT, hide, isAnyonePresent, isInAura, isLive, isPresent, isRunning, MIDDLE,
  monolithsLeft, plateBlockOf, runTo, RUN_MILLISECONDS, scheduleBot, shootBoss, shootFoe, shootGuard, SIDE_COUNT, stepOff, stepOn, takeBrand, visibleGlows,
} from "./warpriest-ops.js";

export const BOT_SHOT_MILLISECONDS = 1000;
// A bot is quicker with the Blightguard, so that one always gets back in time.
const BOT_GUARD_SHOT_MILLISECONDS = 600;
export const BOT_READ_MILLISECONDS = 700;
// How long a bot waits before it works out a plate by itself while a person plays.
export const BOT_THINK_MILLISECONDS = 5000;
// Between bots, the Brand is taken once this little is left on it.
const BOT_CLAIM_AT_MILLISECONDS = 4000;
// With this much of the Brand's time left, a bot fetches the Brand Claimer when no person has gone for it.
const BOT_FETCH_AT_MILLISECONDS = 14000;
// With this long to go before the Oculus fires, a bot stops waiting for a person to choose.
const BOT_HIDE_BY_MILLISECONDS = 4500;

// The clear phase: the first foe still up, starting on the bot's own side.
function clearStep(state, guardian, time) {
  const home = state.guardians[guardian].side;
  for (let offset = 0; offset < SIDE_COUNT; offset += 1) {
    const side = (home + offset) % SIDE_COUNT;
    for (let place = 0; place < 3; place += 1) {
      if (state.foes[side * 3 + place] > 0) {
        shootFoe(state, guardian, side * 3 + place, time);
        return;
      }
    }
  }
}

// What a guardian standing on a plate would call out: the lit side, or nothing lit.
function callForGlows(glows) {
  const lit = glows.find((glow) => {
    return glow.isLit;
  });
  if (lit === undefined) {
    return CALL_NOTHING_LIT;
  }
  return lit.side;
}

// The calls made since the last plate was held.
function callsThisStage(state) {
  return state.calls.filter((call) => {
    return call.s === state.read.held.length && call.a >= state.read.stageAt;
  });
}

// Whether this guardian has already called something since the last plate was held.
function hasCalled(state, guardian) {
  return callsThisStage(state).some((call) => {
    return call.f === guardian;
  });
}

// Whether the bot should step on its plate now, from the calls and by elimination.
function shouldStepOn(state, guardian, time) {
  const side = state.guardians[guardian].side;
  const calls = callsThisStage(state);
  const lastCall = calls[calls.length - 1];
  const isPersonPlaying = isAnyonePresent(state);
  const hasWaited = !isPersonPlaying || time - state.read.stageAt >= BOT_THINK_MILLISECONDS;
  if (state.read.held.length === SIDE_COUNT - 1) {
    const isNamed = lastCall !== undefined && lastCall.n === side;
    return isNamed || hasWaited;
  }
  if (lastCall === undefined) {
    return false;
  }
  if (lastCall.n === CALL_NOTHING_LIT) {
    return side === MIDDLE && (hasWaited || isPresent(state, lastCall.f));
  }
  return lastCall.n === side;
}

// The reading: look and call, step off the reading plate, or step on when it's this bot's turn.
function readStep(state, guardian, time) {
  const member = state.guardians[guardian];
  const glows = visibleGlows(state, guardian);
  // With one plate left there is nothing more to read.
  if (glows !== null && !hasCalled(state, guardian) && state.read.held.length < SIDE_COUNT - 1) {
    callOut(state, guardian, callForGlows(glows), time);
    return;
  }
  if (member.plate === "read") {
    stepOff(state, guardian);
    return;
  }
  if (member.plate !== null || plateBlockOf(state, guardian) !== null) {
    return;
  }
  if (!state.read.isStarted || shouldStepOn(state, guardian, time)) {
    stepOn(state, guardian, time);
  }
}

// Which bot should fetch the Brand Claimer, or -1 when there is none or a person will do it: one who is free to, and either
// still has the time or is on the way.
function runnerOf(state, time) {
  let target = state.floor;
  if (state.guard !== null) {
    target = state.guard.side;
  }
  if (target === null) {
    return -1;
  }
  let best = -1;
  let bestDistance = SIDE_COUNT;
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    if (guardian === state.brand.holder || !state.guardians[guardian].isAlive) {
      continue;
    }
    if (isPresent(state, guardian)) {
      if (state.brand.endsAt - time > BOT_FETCH_AT_MILLISECONDS || state.guardians[guardian].to === target) {
        return -1;
      }
      continue;
    }
    let side = state.guardians[guardian].side;
    if (state.guardians[guardian].to !== null) {
      side = state.guardians[guardian].to;
    }
    const distance = Math.abs(side - target);
    if (distance < bestDistance) {
      best = guardian;
      bestDistance = distance;
    }
  }
  return best;
}

// The holder counts the Brand down out loud, once at ten seconds and once at five.
// Returns whether it called.
function countDown(state, guardian, time) {
  const left = state.brand.endsAt - time;
  const hasSaid = (words) => {
    return state.calls.some((call) => {
      return call.n === words && call.a > state.brand.endsAt - BRAND_MILLISECONDS;
    });
  };
  if (left <= 5000 && !hasSaid(CALL_FIVE_SECONDS)) {
    return callOut(state, guardian, CALL_FIVE_SECONDS, time);
  }
  if (left <= 10000 && left > 5000 && !hasSaid(CALL_TEN_SECONDS)) {
    return callOut(state, guardian, CALL_TEN_SECONDS, time);
  }
  return false;
}

// Goes after the Brand Claimer: run to it, shoot the Blightguard, pick it up.
function fetchStep(state, guardian, time) {
  if (state.guard !== null) {
    if (!shootGuard(state, guardian, time)) {
      runTo(state, guardian, state.guard.side, time);
    }
    return;
  }
  if (!grabClaimer(state, guardian, time)) {
    runTo(state, guardian, state.floor, time);
  }
}

// The damage phase.
function damageStep(state, guardian, time) {
  const holder = state.brand.holder;
  if (guardian === holder) {
    if (state.brand.claims < CLAIMS_PER_ROUND && countDown(state, guardian, time)) {
      return;
    }
    shootBoss(state, guardian, BOT_BOSS_HIT, time);
    return;
  }
  if (canTakeBrand(state, guardian) && !isPresent(state, holder) && state.brand.endsAt - time <= BOT_CLAIM_AT_MILLISECONDS) {
    takeBrand(state, guardian, time);
    return;
  }
  if (runnerOf(state, time) === guardian) {
    fetchStep(state, guardian, time);
    return;
  }
  if (isInAura(state, guardian)) {
    shootBoss(state, guardian, BOT_BOSS_HIT, time);
    return;
  }
  let holderSide = state.guardians[holder].side;
  if (state.guardians[holder].to !== null) {
    holderSide = state.guardians[holder].to;
  }
  runTo(state, guardian, holderSide, time);
}

// The monolith a guardian is behind or running to, or -1.
function hidingPlace(member) {
  if (member.hideAt !== null) {
    return member.hideAt;
  }
  return member.hidden;
}

// The monolith the bots go to: where the first person to choose is going, or the nearest to the
// first living guardian once time runs short (so that all bots go to the same one). -1 for not yet.
function chosenMonolith(state, time) {
  for (const human of state.humans) {
    const place = hidingPlace(state.guardians[human]);
    if (place >= 0 && state.guardians[human].isAlive && isPresent(state, human)) {
      return place;
    }
  }
  if (isAnyonePresent(state) && state.endsAt - time > BOT_HIDE_BY_MILLISECONDS) {
    return -1;
  }
  const left = monolithsLeft(state);
  if (left.length === 0) {
    return -1;
  }
  const first = state.guardians.find((member) => {
    return member.isAlive;
  });
  const alreadyChosen = state.guardians.find((member) => {
    return member.isAlive && hidingPlace(member) >= 0;
  });
  if (alreadyChosen !== undefined) {
    return hidingPlace(alreadyChosen);
  }
  return left.reduce((nearest, side) => {
    if (Math.abs(side - first.side) < Math.abs(nearest - first.side)) {
      return side;
    }
    return nearest;
  });
}

// The Oculus: hide with the others, unless there's no time left to change place.
function oculusStep(state, guardian, time) {
  const member = state.guardians[guardian];
  const target = chosenMonolith(state, time);
  if (target < 0 || hidingPlace(member) === target) {
    return;
  }
  let from = member.side;
  let leavesAt = time;
  if (member.arriveAt !== null) {
    from = member.to;
    leavesAt = member.arriveAt;
  }
  const arrivesAt = leavesAt + RUN_MILLISECONDS[Math.abs(target - from)];
  if (hidingPlace(member) < 0 || arrivesAt < state.endsAt) {
    hide(state, guardian, target, time);
  }
}

// Runs one due bot step for a guardian at `time`, then books the next one.
export function runBotStep(state, guardian, time) {
  state.botAt[guardian] = null;
  if (isPresent(state, guardian) || !state.guardians[guardian].isAlive) {
    return;
  }
  const phase = state.phase;
  let wait = BOT_SHOT_MILLISECONDS;
  if (phase === "clear") {
    clearStep(state, guardian, time);
  } else if (phase === "read") {
    readStep(state, guardian, time);
    wait = BOT_READ_MILLISECONDS;
  } else if (phase === "damage") {
    if (!isRunning(state, guardian)) {
      const wasGuardUp = state.guard !== null;
      damageStep(state, guardian, time);
      if (state.phase === "damage" && wasGuardUp && state.brand.holder !== guardian && !isInAura(state, guardian)) {
        wait = BOT_GUARD_SHOT_MILLISECONDS;
      }
    }
  } else if (phase === "oculus") {
    oculusStep(state, guardian, time);
    wait = 400;
  }
  // A step that began a new phase has already booked everybody's next one.
  if (isLive(state) && state.phase !== "break" && state.botAt[guardian] === null) {
    scheduleBot(state, guardian, time, wait, 200);
  }
}
