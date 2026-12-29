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
//   damage   stays in the aura and shoots. With no person free to go, the nearest bot runs for the
//            Brand Claimer. A free person gets as long as there is to go themselves. With the
//            Claimer in hand a bot says so and takes the Brand just before its time is up
//   oculus   hides where a person hides, or at the nearest monolith when nobody has chosen

import {
  BOT_BOSS_HIT, BRAND_MILLISECONDS, callClaim, CALL_FIVE_SECONDS, CALL_NOTHING_LIT, CALL_TEN_SECONDS, callOut, canTakeBrand,
  CLAIMS_PER_ROUND, grabClaimer, GUARDIAN_COUNT, hide, isAnyonePresent, isInAura, isLive, isPresent, isRunning, MIDDLE,
  monolithsLeft, plateBlockOf, runTo, RUN_MILLISECONDS, scheduleBot, shootBoss, shootFoe, shootGuard, SIDE_COUNT, stepOff, stepOn, takeBrand, visibleGlows,
} from "./warpriest-ops.js";

export const BOT_SHOT_MILLISECONDS = 1000;
// A bot is quicker with the Blightguard, so that one always gets back in time.
const BOT_GUARD_SHOT_MILLISECONDS = 600;
export const BOT_READ_MILLISECONDS = 700;
// How long a bot waits before it works out a plate by itself while a person plays.
export const BOT_THINK_MILLISECONDS = 5000;
// A bot with the Brand Claimer says that it's about to take the Brand once this little is left on it,
// and takes it once this little is left. Any earlier and Brand time goes to waste.
const BOT_WARN_AT_MILLISECONDS = 7000;
const BOT_CLAIM_AT_MILLISECONDS = 4000;
// A bot that gets there late gives this much warning, if there's still time for any.
const BOT_SHORT_WARNING_MILLISECONDS = 900;
// How long a bot is reckoned to take over the Claimer besides running: each shot at the
// Blightguard, picking the Claimer up, and time to spare before the Brand runs out.
const FETCH_SHOT_MILLISECONDS = 800;
const FETCH_GRAB_MILLISECONDS = 1000;
const FETCH_SPARE_MILLISECONDS = 4500;
// A bot next to the Claimer leaves it to a person until there's only this much left besides the run back.
const LEAVE_CLAIMER_MILLISECONDS = 7000;
// A person next to the Blightguard or its Claimer is seeing to it as long as they did something this recently.
const PERSON_BUSY_MILLISECONDS = 3000;
// Only in runs saved under rules version 1: with this much left, a bot went when no person had.
const OLD_FETCH_AT_MILLISECONDS = 14000;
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

// Where a guardian is, or where they will be once they have stopped running.
function headingOf(member) {
  if (member.to !== null) {
    return member.to;
  }
  return member.side;
}

// Which side the Blightguard or the Brand Claimer it left is on, or null for neither.
function claimerSide(state) {
  if (state.guard !== null) {
    return state.guard.side;
  }
  return state.floor;
}

// How much of the Brand's time a bot on `side` needs to fetch the Claimer and take the Brand.
function fetchTime(state, side) {
  const target = claimerSide(state);
  let hits = 0;
  if (state.guard !== null) {
    hits = state.guard.hits;
  }
  let runs = 0;
  if (side !== target) {
    runs += RUN_MILLISECONDS[Math.abs(side - target)];
  }
  const holderSide = headingOf(state.guardians[state.brand.holder]);
  if (holderSide !== target) {
    runs += RUN_MILLISECONDS[Math.abs(holderSide - target)];
  }
  return runs + hits * FETCH_SHOT_MILLISECONDS + FETCH_GRAB_MILLISECONDS + FETCH_SPARE_MILLISECONDS;
}

// Whether a person who is free to go is seeing to the Claimer: on the way to it, or next to it and busy.
function isPersonFetching(state, guardian, time) {
  const target = claimerSide(state);
  const member = state.guardians[guardian];
  if (member.to !== null) {
    return member.to === target;
  }
  const lastMoveAt = state.lastMoveAt[guardian];
  return member.side === target && lastMoveAt !== null && time - lastMoveAt <= PERSON_BUSY_MILLISECONDS;
}

// Whether a person who doesn't have the Brand is there to go for the Claimer.
function isPersonFree(state) {
  return state.humans.some((guardian) => {
    return guardian !== state.brand.holder && isPresent(state, guardian) && state.guardians[guardian].isAlive;
  });
}

// Which bot should fetch the Brand Claimer, or -1 when there is none or it's left to a person. A
// person who is free gets the job for as long as a bot could still manage it by itself. After that
// a bot comes along to help, or to do it for them.
function runnerOf(state, time) {
  const target = claimerSide(state);
  if (target === null) {
    return -1;
  }
  const left = state.brand.endsAt - time;
  let best = -1;
  let bestDistance = SIDE_COUNT;
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    if (guardian === state.brand.holder || !state.guardians[guardian].isAlive) {
      continue;
    }
    if (isPresent(state, guardian)) {
      if (state.rules === 1) {
        if (left > OLD_FETCH_AT_MILLISECONDS || state.guardians[guardian].to === target) {
          return -1;
        }
        continue;
      }
      continue;
    }
    const distance = Math.abs(headingOf(state.guardians[guardian]) - target);
    if (distance < bestDistance) {
      best = guardian;
      bestDistance = distance;
    }
  }
  // There's still time to wait for the person. That goes for a bot that happens to stand next to the
  // Blightguard too. Once a bot has set off it sees the job through, however much time is left, and
  // nobody waits for a Claimer that a person has carried about and let fall.
  if (state.rules !== 1 && best >= 0 && !state.isBotsTurn && isPersonFree(state)) {
    if (left > fetchTime(state, state.guardians[best].side)) {
      return -1;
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

// Whether a bot next to the Claimer leaves it on the floor a little longer, for a person who is after it.
function shouldLeaveClaimer(state, time) {
  if (state.rules === 1) {
    return false;
  }
  const isWanted = state.humans.some((guardian) => {
    return isPresent(state, guardian) && guardian !== state.brand.holder && isPersonFetching(state, guardian, time);
  });
  const holderSide = headingOf(state.guardians[state.brand.holder]);
  let runBack = 0;
  if (holderSide !== state.floor) {
    runBack = RUN_MILLISECONDS[Math.abs(holderSide - state.floor)];
  }
  return isWanted && state.brand.endsAt - time > runBack + LEAVE_CLAIMER_MILLISECONDS;
}

// Goes after the Brand Claimer: run to it, shoot the Blightguard, pick it up.
function fetchStep(state, guardian, time) {
  if (state.guard !== null) {
    if (!shootGuard(state, guardian, time)) {
      runTo(state, guardian, state.guard.side, time);
    }
    return;
  }
  if (state.guardians[guardian].side === state.floor && shouldLeaveClaimer(state, time)) {
    return;
  }
  if (!grabClaimer(state, guardian, time)) {
    runTo(state, guardian, state.floor, time);
  }
}

// What a bot next to the Brand's holder does with the Brand Claimer: it waits while the Brand still
// has time on it, says that it's about to take it, and takes it. It never waits to be told, whoever
// holds the Brand. Returns whether that was this step.
function claimStep(state, guardian, time) {
  const left = state.brand.endsAt - time;
  if (state.rules === 1) {
    if (isPresent(state, state.brand.holder) || left > BOT_CLAIM_AT_MILLISECONDS) {
      return false;
    }
    return takeBrand(state, guardian, time);
  }
  if (left <= BOT_WARN_AT_MILLISECONDS && callClaim(state, guardian, time)) {
    if (left <= BOT_CLAIM_AT_MILLISECONDS + BOT_SHOT_MILLISECONDS) {
      // It got here late, so it takes the Brand soon after saying so, and at once if there's no time at all.
      if (left <= BOT_SHORT_WARNING_MILLISECONDS * 2) {
        return takeBrand(state, guardian, time);
      }
      scheduleBot(state, guardian, time, BOT_SHORT_WARNING_MILLISECONDS, 0);
    }
    return true;
  }
  if (left > BOT_CLAIM_AT_MILLISECONDS) {
    return false;
  }
  return takeBrand(state, guardian, time);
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
  if (canTakeBrand(state, guardian) && claimStep(state, guardian, time)) {
    return;
  }
  if (runnerOf(state, time) === guardian) {
    state.isBotsTurn = true;
    fetchStep(state, guardian, time);
    return;
  }
  if (isInAura(state, guardian)) {
    shootBoss(state, guardian, BOT_BOSS_HIT, time);
    return;
  }
  // A Blightguard is about to come on one of the sides without the Brand. With nobody but bots to go
  // for it, a bot who is still on one of them waits there and doesn't run off first.
  if (state.rules !== 1 && state.guardAt !== null && !isPersonFree(state)) {
    return;
  }
  runTo(state, guardian, headingOf(state.guardians[holder]), time);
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
