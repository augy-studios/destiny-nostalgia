// The bots of Verity. A bot takes one step each time its timer comes due (the
// timing is in verity-ops.js), and the step is a pure function of the state, so
// the browser and the server always see the same bots. Nothing a bot does is
// written in the log: the log holds only what people do, and the bots follow
// from the seed and the time.
//
//   Inside room bot    the "double up" method: send any shape that is not yours back to
//                      its owner; once your wall shows two of your own, give one to each
//                      other room; when you
//                      have been given both shapes you need, collect them and leave. Its
//                      knights and ogres aren't played out: a step takes as long as they would.
//   Outside dissector  follows the shortest dissection plan for the newest key callout,
//                      one half per step (full encounter, when nobody is outside).
//   Ghost bots         a fallen bot calls out the one statue it sees; a living bot carries
//                      the oldest called Ghost and puts it on the pedestal that was called.

import {
  botExit, botInterval, dissectBotStep, FIRST_RULES, ghostBotStep, insidePlan, isDissectorBot, isHuman, isLive,
  moveHolding, returnHand, roomOf, scheduleBot,
} from "./verity-ops.js";

// A bot that was holding something when a person left (the person's hand) puts it back on the wall.
function emptyHand(state, room) {
  const inside = state.inside;
  const hand = inside.hand[room];
  if (hand === null) {
    return;
  }
  if (state.rules !== FIRST_RULES) {
    returnHand(state, room);
    return;
  }
  for (const letter of hand) {
    inside.holdings[room].push({ s: letter, o: room });
  }
  inside.hand[room] = null;
}

// One step of an inside room bot.
function insideBotStep(state, room, time) {
  emptyHand(state, room);
  const plan = insidePlan(state, room);
  if (plan.kind === "exit") {
    botExit(state, room, time);
  } else if (plan.kind === "gather" || plan.kind === "give") {
    moveHolding(state, room, plan.index, plan.target, time);
  }
}

// Runs one due bot step for a guardian at `time`, then books the next one.
export function runBotStep(state, guardian, time) {
  state.botAt[guardian] = null;
  if (isHuman(state, guardian)) {
    return;
  }
  if (state.phase === "eventA" || state.phase === "eventB") {
    const hasActed = ghostBotStep(state, guardian, time);
    if (!hasActed && state.phase === "eventA" && isDissectorBot(state, guardian)) {
      dissectBotStep(state);
    }
  } else if (state.phase === "play") {
    const room = roomOf(state, guardian);
    if (state.inside !== null && room >= 0 && !state.inside.exited[room]) {
      insideBotStep(state, room, time);
    } else if (isDissectorBot(state, guardian)) {
      dissectBotStep(state);
    }
  }
  if (isLive(state) && state.botAt[guardian] === null) {
    const interval = botInterval(state, guardian);
    if (interval !== null) {
      scheduleBot(state, guardian, time, interval.base, interval.range);
    }
  }
}
