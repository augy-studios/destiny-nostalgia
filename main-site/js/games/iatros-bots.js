// The bots of Iatros, who fill the empty seats of a party of six and stand in for people who have
// gone away. A bot takes one step each
// time it is due, and the step is a pure function of the state, so the browser and the server
// always see the same bots. Nothing a bot does is written in the log.
//
// While somebody climbs, the climber and the builders step on the beat, a little beside it as
// people do (botError in iatros-state.js). A bot builder never shoots before a person who builds
// too: its shot goes along with theirs. Bots leave the people their share of the gathering.

import { isFour, nearestBeat } from "./iatros-beat.js";
import {
  botRoll, climberSeat, CHRONONS_NEEDED, isBotVolley, isLive, isPresent, isUnderSlam, LANE_COUNT, LEVEL_COUNT, MOST_EXTENSIONS, performAction, PLATFORM_COUNT,
  roundData, scheduleBot, volleyGoBeat,
} from "./iatros-ops.js";

// How long bots leave a person's Minotaur, Chronon or crystal to them.
export const PATIENCE_MILLISECONDS = 18000;
export const CRYSTAL_WAIT_MILLISECONDS = 12000;
// A bot runner keeps its Chronon until the sand is down to this, or Iatros is open. One that
// runs along with a person only helps out when it gets tight.
const POUR_BELOW_MILLISECONDS = 40000;
const HELP_BELOW_MILLISECONDS = 25000;
// Between two shots at a Minotaur or at Iatros.
const BOT_SHOT_MILLISECONDS = 540;
const LAZY_ONE_IN = 3;
const WRONG_SIDE_ONE_IN = 14;

// The move that does something in an area: run there first, or do it when already there.
function doIn(state, seat, area, move) {
  if (state.areas[seat] !== area) {
    return { k: "walk", a: area };
  }
  return move;
}

// Goes for a Chronon: one that lies about, or the nearest Minotaur. Null when there is none.
function fetchChronon(state, seat, index = null) {
  const here = state.areas[seat];
  if (state.drops[here] > 0) {
    return { k: "take" };
  }
  let target = index;
  if (target === null) {
    target = state.minotaurs.findIndex((minotaur) => {
      return minotaur.hits > 0 && minotaur.area === here;
    });
    if (target === -1) {
      const lying = state.drops.findIndex((count) => { return count > 0; });
      if (lying !== -1) {
        return { k: "walk", a: lying };
      }
      target = state.minotaurs.findIndex((minotaur) => { return minotaur.hits > 0; });
    }
  }
  if (target === -1 || state.minotaurs[target].hits === 0) {
    return null;
  }
  return doIn(state, seat, state.minotaurs[target].area, { k: "minotaur", n: target });
}

// Before the start: every bot sees to one Minotaur, and helps with the rest after a while.
function gather(state, seat, time) {
  if (state.carried[seat] > 0) {
    return { k: "ring" };
  }
  if (state.poured >= CHRONONS_NEEDED) {
    const isMine = seat === climberSeat(state);
    if (isMine || (isPresent(state, climberSeat(state)) && time >= state.fullAt + CRYSTAL_WAIT_MILLISECONDS)) {
      return { k: "crystal" };
    }
    return null;
  }
  if (state.delivered[seat] === 0) {
    const own = state.minotaurs[seat];
    if (own.hits > 0) {
      return doIn(state, seat, own.area, { k: "minotaur", n: seat });
    }
    if (state.drops[own.area] > 0) {
      return doIn(state, seat, own.area, { k: "take" });
    }
  }
  if (time >= state.openAt + PATIENCE_MILLISECONDS) {
    return fetchChronon(state, seat);
  }
  return null;
}

// The climber's next step, on the beat.
function climb(state, seat, time) {
  const { lit, lanes } = roundData(state);
  if (state.areas[seat] !== lit) {
    return { k: "walk", a: lit };
  }
  if (!state.hasBuff) {
    return { k: "plate" };
  }
  if (!state.isFormed || state.grabUntil !== null) {
    return null;
  }
  if (state.step === PLATFORM_COUNT) {
    if (state.imps !== null && state.imps.hits > 0) {
      return { k: "imps" };
    }
    return { k: "grab" };
  }
  const beat = nearestBeat(state.beatAt, time);
  if (botRoll(state, seat, `lazy${beat}`, LAZY_ONE_IN) === 0) {
    return null;
  }
  let lane = lanes[state.level][state.step];
  if (botRoll(state, seat, `side${beat}`, WRONG_SIDE_ONE_IN) === 0) {
    lane = (lane + 1) % LANE_COUNT;
  }
  return { k: "jump", l: lane, b: time - state.beatAt };
}

// A builder stands by their pillar, and shoots on the "four" when no person builds.
function build(state, seat, time) {
  const { pillar } = state.roles[seat];
  if (state.areas[seat] !== pillar) {
    return { k: "walk", a: pillar };
  }
  const beat = nearestBeat(state.beatAt, time);
  const goBeat = volleyGoBeat(state);
  if (goBeat === null || beat < goBeat || !isFour(beat) || !isBotVolley(state)) {
    return null;
  }
  return { k: "cube", b: time - state.beatAt };
}

// A runner keeps a Chronon on hand and pours it in when the sand is getting low.
function run(state, seat, time) {
  const sand = state.sandEndsAt - time;
  if (state.carried[seat] > 0) {
    if (sand < POUR_BELOW_MILLISECONDS || state.wipeAt !== null) {
      return { k: "ring" };
    }
    return null;
  }
  const isHelping = state.roles.some((entry, other) => {
    return entry.role === "runner" && isPresent(state, other);
  });
  if (isHelping && sand >= HELP_BELOW_MILLISECONDS && state.wipeAt === null) {
    return null;
  }
  return fetchChronon(state, seat);
}

// Iatros is open: runners pour in what they have, and everybody else shoots. Mostly they mind
// his foot.
function fight(state, seat, time) {
  if (isUnderSlam(state, seat, time) && botRoll(state, seat, `slam${state.boss.slamAt}`, LAZY_ONE_IN) !== 0) {
    return { k: "dodge" };
  }
  if (state.carried[seat] > 0) {
    return { k: "ring" };
  }
  if (state.roles[seat].role === "runner" && state.boss.extensions < MOST_EXTENSIONS) {
    const move = fetchChronon(state, seat);
    if (move !== null) {
      return move;
    }
  }
  return doIn(state, seat, state.boss.area, { k: "fire" });
}

// What a bot does next, or null to wait.
function chooseMove(state, seat, time) {
  if (state.phase === "gather") {
    return gather(state, seat, time);
  }
  if (state.phase === "damage" || state.level === LEVEL_COUNT) {
    return fight(state, seat, time);
  }
  const { role } = state.roles[seat];
  if (role === "climber") {
    return climb(state, seat, time);
  }
  if (role === "builder") {
    return build(state, seat, time);
  }
  return run(state, seat, time);
}

// Lets a bot take the step that is due, and sets when its next one comes.
export function runBotStep(state, seat, time) {
  const move = chooseMove(state, seat, time);
  const { round, phase } = state;
  if (move !== null) {
    performAction(state, { ...move, t: time, g: seat }, time);
  }
  // When the step ended the round or the phase, every bot has a new time already.
  if (!isLive(state) || state.round !== round || state.phase !== phase) {
    return;
  }
  scheduleBot(state, seat, time);
  if (move !== null && (move.k === "fire" || move.k === "minotaur")) {
    state.botAt[seat] = time + BOT_SHOT_MILLISECONDS;
  }
}
