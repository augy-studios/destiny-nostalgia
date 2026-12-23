// The bots of The Vault. They fill the empty seats of a co-op party and take over
// from someone who leaves. A bot takes one step each time its timer comes due (the
// timing is in the-vault-ops.js), and the step is a pure function of the state, so
// every device sees the same bots. Nothing a bot does is written in the log.
//
// A bot plays by what it could know: plates it has stood on, symbols its team called
// out, marks on the board, its own place, and the radar. It never reads which essence
// a plate needs. It leaves the running to people for a while before it steps in.
//
// What a bot does, first thing that applies:
//   1. call out its own middle symbol, then mark any plate it can work out
//   2. fight what is at its own place: a knight, then the Eye
//   3. carrying: go to a plate that needs it and use it, or go and read another plate
//   4. pick up the essence, when no person does
//   5. help a place that nobody is looking after, then go back to its own plate

import {
  canCarry, ESSENCE_GROUND_MILLISECONDS, isHuman, isStanding, knightsOut, performAction, PLACE_COUNT, roundData, scheduleBot,
} from "./the-vault-ops.js";
import { ANTUMBRA, fillThirdNeed, PENUMBRA, workOutNeeds } from "./the-vault-symbols.js";

// How long an essence lies there, an Eye stands or a knight walks before a bot does a person's job.
const PATIENCE_MILLISECONDS = 8000;

// The middle symbols a seat knows: read on a plate, or called out by a teammate.
function knownMiddles(state, seat) {
  const locks = knownLocks(state, seat);
  return locks.map((lock, plate) => {
    if (lock !== null) {
      return lock.m;
    }
    const call = state.calls.find((candidate) => {
      return candidate.p === plate;
    });
    if (call === undefined) {
      return null;
    }
    return call.n;
  });
}

// The locks a seat has read by standing on their plates; null for the others.
function knownLocks(state, seat) {
  const data = roundData(state);
  return data.locks.map((lock, plate) => {
    if (state.guardians[seat].seen[plate]) {
      return lock;
    }
    return null;
  });
}

// What a bot believes each plate needs: the other essence where one blew up, then what
// it worked out itself, then the board.
function beliefs(state, seat) {
  const worked = workOutNeeds(knownLocks(state, seat), knownMiddles(state, seat));
  const withMarks = worked.map((need, plate) => {
    if (state.blown[plate] === PENUMBRA) {
      return ANTUMBRA;
    }
    if (state.blown[plate] === ANTUMBRA) {
      return PENUMBRA;
    }
    if (need !== null) {
      return need;
    }
    return state.marks[plate];
  });
  return fillThirdNeed(withMarks);
}

// True when any guardian on their feet is at a place or on the way there. With
// `isPersonIgnored`, only bots count, because a person may not be paying attention.
function isLookedAfter(state, place, isPersonIgnored) {
  return state.guardians.some((guardian, seat) => {
    if (guardian.backAt !== null || (isPersonIgnored && isHuman(state, seat))) {
      return false;
    }
    if (guardian.to !== null) {
      return guardian.to === place;
    }
    return guardian.at === place;
  });
}

// Whether a bot with nothing in hand should go and look at a place now.
function needsHelp(state, place, time) {
  const knight = knightsOut(state).find((candidate) => {
    return candidate.room === place;
  });
  if (knight !== undefined) {
    return !isLookedAfter(state, place, time - knight.spawnAt > PATIENCE_MILLISECONDS);
  }
  if (state.eye !== null && state.eye.room === place) {
    return !isLookedAfter(state, place, time - state.eye.upAt > PATIENCE_MILLISECONDS);
  }
  return false;
}

// Whether a bot may pick the essence up now: at once when no person could, otherwise
// only once they have had their chance.
function mayTake(state, time) {
  const isPersonFree = state.humans.some((seat) => {
    return canCarry(state, seat);
  });
  return !isPersonFree || state.essence.goneAt - time <= ESSENCE_GROUND_MILLISECONDS - PATIENCE_MILLISECONDS;
}

// The lowest numbered bot that could fetch the essence, or -1.
function fetcher(state) {
  return state.guardians.findIndex((guardian, seat) => {
    return !isHuman(state, seat) && canCarry(state, seat);
  });
}

// Where a runner goes next: a plate that needs the essence, else a plate it has not read
// yet. Its own place is best, so a runner never walks past a plate it could use.
function runnerTarget(state, seat) {
  const guardian = state.guardians[seat];
  const believed = beliefs(state, seat);
  const order = [guardian.at, (guardian.at + 1) % PLACE_COUNT, (guardian.at + 2) % PLACE_COUNT];
  const wanted = order.find((plate) => {
    return !state.cleansed[plate] && believed[plate] === guardian.kind;
  });
  if (wanted !== undefined) {
    return { place: wanted, isSure: true };
  }
  const unread = order.find((plate) => {
    return !guardian.seen[plate];
  });
  if (unread !== undefined) {
    return { place: unread, isSure: false };
  }
  return { place: guardian.at, isSure: false };
}

// The next move of a bot, or null to wait.
function chooseMove(state, seat, time) {
  const guardian = state.guardians[seat];
  const data = roundData(state);
  const hasCalled = state.calls.some((call) => {
    return call.f === seat;
  });
  if (!hasCalled) {
    return { k: "call", n: data.locks[seat].m };
  }
  const worked = workOutNeeds(knownLocks(state, seat), knownMiddles(state, seat));
  const markable = worked.findIndex((need, plate) => {
    return need !== null && state.marks[plate] === null;
  });
  if (markable >= 0) {
    return { k: "mark", p: markable, s: worked[markable] };
  }
  if (!isStanding(guardian)) {
    return null;
  }
  const knight = knightsOut(state).find((candidate) => {
    return candidate.room === guardian.at;
  });
  if (knight !== undefined) {
    return { k: "hit", n: knight.id };
  }
  if (guardian.kind !== null) {
    const target = runnerTarget(state, seat);
    if (target.place !== guardian.at) {
      return { k: "move", p: target.place };
    }
    if (target.isSure) {
      return { k: "use" };
    }
    return null;
  }
  if (state.eye !== null && state.eye.room === guardian.at) {
    return { k: "hit", n: 0 };
  }
  if (state.essence !== null && canCarry(state, seat) && mayTake(state, time)) {
    if (state.essence.room === guardian.at) {
      return { k: "take" };
    }
    if (fetcher(state) === seat) {
      return { k: "move", p: state.essence.room };
    }
  }
  for (let place = 0; place < PLACE_COUNT; place += 1) {
    if (place !== guardian.at && needsHelp(state, place, time)) {
      return { k: "move", p: place };
    }
  }
  if (guardian.at !== seat) {
    return { k: "move", p: seat };
  }
  return null;
}

// Runs one due bot step for a seat at `time`, then books the next one.
export function runBotStep(state, seat, time) {
  state.botAt[seat] = null;
  if (isHuman(state, seat)) {
    return;
  }
  const move = chooseMove(state, seat, time);
  if (move !== null) {
    performAction(state, seat, move, time);
  }
  if (state.phase === "play") {
    scheduleBot(state, seat, time, false);
  }
}
