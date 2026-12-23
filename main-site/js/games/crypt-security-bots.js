// The bots of Crypt Security. A bot takes one step each time its timer comes due
// (scheduleBot in crypt-security-ops.js). Nothing a bot does is written in the
// log: the bots follow from the seed and the time. A bot plays fair, too: it
// acts only on what a guardian in its place could see and what was called out,
// so if you call the wrong keypad, it shoots the wrong keypad.
//
// The same moves tell whether a person in a team has something to do. Somebody who has
// and does nothing gets a bot to stand in for them (noteJobs), so that an augment in
// the hands of a friend who has walked off never stops the others.

import {
  AWAY_MILLISECONDS, AWAY_RUSH_MILLISECONDS, BASEMENT, BOT_SHOT_RANGE, BOT_SHOT_STEP, BOT_STEP, BOT_STEP_RANGE, canGet, cycleData, DARK, doAct, isBlocked, isBot, isLive, isSolo,
  LIGHT, openFuse, PLACE_COUNT, placeOf, scheduleBot, sideOfFuse, sideOfPanel, WINDOW_COUNT, WINDOW_PANELS,
} from "./crypt-security-ops.js";

// The keypads of one room that were called out, or of both with side null. One that
// turned out wrong no longer counts (the alarm tells everybody), so the room looks again.
function calledPanels(state, side) {
  return state.cycle.calls.filter((call) => {
    if (call.k !== "panel" || state.cycle.panelsWrong.includes(call.n)) {
      return false;
    }
    return side === null || sideOfPanel(call.n) === side;
  }).map((call) => {
    return call.n;
  });
}

// The newest fuse called out, as { n, a }, or null.
function newestFuseCall(state) {
  const fuseCalls = state.cycle.calls.filter((call) => {
    return call.k === "fuse";
  });
  if (fuseCalls.length === 0) {
    return null;
  }
  return fuseCalls[fuseCalls.length - 1];
}

// A glowing keypad this room has seen through a window and nobody has called yet, or
// undefined. It is remembered, so a servitor that drags you off the window costs nothing.
function uncalledPanel(state, place) {
  const called = calledPanels(state, place);
  return state.cycle.seen[place].flatMap((windowNumber) => {
    return WINDOW_PANELS[place][windowNumber];
  }).find((panel) => {
    return cycleData(state).glows.includes(panel) && !called.includes(panel);
  });
}

// What a Scanner bot does upstairs: look through the windows, call what glows,
// and pass the Scanner on once its own two are out.
function scannerMove(state, place) {
  const cycle = state.cycle;
  if (state.phase !== "scan" || calledPanels(state, place).length >= 2) {
    return { k: "put" };
  }
  const look = cycle.looks[place];
  if (look !== null && !look.isSeen) {
    return null;
  }
  const fresh = uncalledPanel(state, place);
  if (fresh !== undefined) {
    return { k: "call", n: fresh };
  }
  for (let windowNumber = 0; windowNumber < WINDOW_COUNT; windowNumber += 1) {
    if (!cycle.seen[place].includes(windowNumber)) {
      return { k: "look", n: windowNumber };
    }
  }
  return { k: "put" };
}

// What a bot upstairs does.
function upstairsMove(state, place) {
  const cycle = state.cycle;
  const hasServitor = cycle.servitors.some((servitor) => {
    return servitor.isUp && servitor.side === place;
  });
  if (hasServitor) {
    return { k: "serv" };
  }
  const hand = cycle.hands[place];
  if (state.phase === "escape" && hand === "o") {
    return { k: "free" };
  }
  if (state.phase === "fuses") {
    const call = newestFuseCall(state);
    if (call !== null && sideOfFuse(call.n) === place) {
      const isShut = state.fixed.fuseOrder.indexOf(call.n) < state.shutCount;
      const wrongAt = cycle.wrongAt[call.n];
      if (!isShut && (wrongAt === null || call.a > wrongAt)) {
        return { k: "fire", n: call.n };
      }
    }
  }
  const isVandalHere = !cycle.vandal.isDown && cycle.vandal.side === place;
  if (hand === "o" && (state.phase === "scan" || isVandalHere)) {
    // Left over from a player who went: the runner needs Operator, not this room.
    return { k: "put" };
  }
  if (isVandalHere && hand === null) {
    return { k: "vandal" };
  }
  if (hand === "s") {
    return scannerMove(state, place);
  }
  // Left over from a player who passed Scanner on without calling what they saw.
  if (state.phase === "scan" && uncalledPanel(state, place) !== undefined) {
    return { k: "call", n: uncalledPanel(state, place) };
  }
  if (state.phase === "scan" && calledPanels(state, place).length < 2 && canGet(state, place, "s")) {
    return { k: "get", a: "s" };
  }
  if (state.phase !== "scan" && canGet(state, place, "o")) {
    return { k: "get", a: "o" };
  }
  return null;
}

// What a bot in the basement does: wait at the door for two calls from each room, shoot them
// in the order they came, then swap augments and read out the fuse lights.
function basementMove(state) {
  const cycle = state.cycle;
  const hand = cycle.hands[BASEMENT];
  if (state.phase === "scan") {
    const called = calledPanels(state, null);
    if (!cycle.isInside) {
      if (calledPanels(state, DARK).length >= 2 && calledPanels(state, LIGHT).length >= 2) {
        return { k: "enter" };
      }
      return null;
    }
    if (hand === null && canGet(state, BASEMENT, "o")) {
      return { k: "get", a: "o" };
    }
    const next = called.find((panel) => {
      return !cycle.panelsDone.includes(panel);
    });
    if (next === undefined) {
      return null;
    }
    return { k: "shoot", n: next };
  }
  if (hand === "o") {
    return { k: "put" };
  }
  if (state.phase !== "fuses") {
    return null;
  }
  if (hand === null) {
    return { k: "get", a: "s" };
  }
  const call = newestFuseCall(state);
  if (call === null || call.a < cycle.openedAt || call.n !== openFuse(state)) {
    return { k: "lamp", n: openFuse(state) };
  }
  return null;
}

// The move a bot would make for this guardian now, or null.
function botMove(state, guardian) {
  const place = placeOf(state, guardian);
  if (place === BASEMENT) {
    return basementMove(state);
  }
  return upstairsMove(state, place);
}

// How long a person may leave the job they have now, or null when there is nothing they
// could do. With the shields down or a servitor in the room, everybody is waiting.
function patienceFor(state, guardian) {
  const move = botMove(state, guardian);
  if (move === null || (move.k === "put" && isBlocked(state))) {
    return null;
  }
  // Fetching Operator early is only being helpful, not a job that anybody waits for.
  if (state.phase === "fuses" && move.k === "get" && placeOf(state, guardian) !== BASEMENT) {
    return null;
  }
  if (state.phase !== "scan" || move.k === "serv") {
    return AWAY_RUSH_MILLISECONDS;
  }
  return AWAY_MILLISECONDS;
}

// Keeps up when each person of a team counts as away. Called after everything that happens,
// so the time runs from the moment there was something to do, never while somebody waits.
export function noteJobs(state, time) {
  if (isSolo(state) || !isLive(state)) {
    return;
  }
  const { awayAt } = state.cycle;
  for (let guardian = 0; guardian < PLACE_COUNT; guardian += 1) {
    if (isBot(state, guardian) || state.isAway[guardian]) {
      continue;
    }
    const patience = patienceFor(state, guardian);
    if (patience === null) {
      awayAt[guardian] = null;
    } else if (awayAt[guardian] === null) {
      awayAt[guardian] = time + patience;
    } else {
      awayAt[guardian] = Math.min(awayAt[guardian], time + patience);
    }
  }
}

// Runs one due bot step for a guardian at `time`, then books the next one:
// soon when it is shooting, slower for everything else.
export function runBotStep(state, guardian, time) {
  state.botAt[guardian] = null;
  const move = botMove(state, guardian);
  let hasActed = false;
  if (move !== null) {
    hasActed = doAct(state, guardian, move, time);
  }
  if (!isLive(state)) {
    return;
  }
  const isShooting = hasActed && ["fire", "serv", "vandal"].includes(move.k);
  if (isShooting && (move.k !== "serv" || isBlocked(state))) {
    scheduleBot(state, guardian, time, BOT_SHOT_STEP, BOT_SHOT_RANGE);
  } else {
    scheduleBot(state, guardian, time, BOT_STEP, BOT_STEP_RANGE);
  }
}
