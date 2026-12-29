// The bots of Solve the Riddle, who fill the empty seats of a party. A bot takes one step
// each time it is due, and the step is a pure function of the state, so the browser and
// the server always see the same bots. Nothing a bot does is written in the log.
//
// Bots only use what somebody in the party has seen: they look into the side rooms for the
// Truthspeaker, bring him down, look for the wheel with his symbol, and set lenses along the
// way that is nearest to done. The last lens they leave to a person who plays alone with them,
// and the light to anybody: they call out that it can go on. Only when nobody does it for a
// good while does a bot do it.

import {
  beamData, hasLens, isHuman, isLive, isLocked, noteEvent, performAction, roomWith, scheduleBot, TARGETS, wantedSymbol,
} from "./solve-the-riddle-ops.js";
import { bestWay, CENTRE, NODES, ROOMS, stepsBetween } from "./solve-the-riddle-map.js";

const BOT_SHOT_MILLISECONDS = 600;

// How long after its call a bot leaves the light to the people.
export const LIGHT_WAIT_MILLISECONDS = 18000;

// How long bots leave the last lens on the way to a single person, once the one before is set.
const LAST_LENS_WAIT_MILLISECONDS = 20000;

// How long bots keep their hands off a lens a person has turned. Without this, somebody who
// builds another way than the bots would have it turned back again and again.
const HANDS_OFF_MILLISECONDS = 45000;

// The side rooms that are in anybody's list, for a list of side rooms per seat.
function anybodysRooms(lists) {
  return ROOMS.filter((area) => {
    return lists.some((areas) => {
      return areas.includes(area);
    });
  });
}

// The walk to the nearest side room that isn't in the list and nobody is heading for, or null.
function scout(state, seat, seen) {
  let best = null;
  for (const area of ROOMS) {
    const isTaken = seen.includes(area) || state.walks.some((walk) => {
      return walk !== null && walk.to === area;
    });
    const steps = stepsBetween(state.areas[seat], area);
    if (!isTaken && (best === null || steps < best.steps)) {
      best = { area, steps };
    }
  }
  if (best === null) {
    return null;
  }
  return { k: "walk", a: best.area };
}

// The move that does something in an area: walk there first, or do it when already there.
function doIn(state, seat, area, move) {
  if (state.areas[seat] !== area) {
    return { k: "walk", a: area };
  }
  return move;
}

function shootAt(target) {
  return { k: "shoot", n: TARGETS.indexOf(target) };
}

// Fetches a lens from the nearest side room that has one or a Lens Bearer, or null.
function fetchLens(state, seat) {
  let best = null;
  ROOMS.forEach((area, room) => {
    if (!state.dropped[room] && state.bearers[room].hits === 0) {
      return;
    }
    const steps = stepsBetween(state.areas[seat], area);
    if (best === null || steps < best.steps) {
      best = { area, room, steps };
    }
  });
  if (best === null) {
    return null;
  }
  let move = { k: "take" };
  if (!state.dropped[best.room]) {
    move = shootAt("bearer");
  }
  return doIn(state, seat, best.area, move);
}

// How many bots in the seats before this one carry a lens. People don't count: nobody knows
// whether they'll ever bring theirs, and the bots mustn't wait for it.
function carriersBefore(state, seat) {
  return state.carrying.slice(0, seat).filter((isCarrying, index) => {
    return isCarrying && !isHuman(state, index);
  }).length;
}

// Turns a lens where it stands, or waits when a person has just been busy with it.
function turnIn(state, seat, node, time) {
  if (state.turnedAt[node] !== null && time < state.turnedAt[node] + HANDS_OFF_MILLISECONDS) {
    return null;
  }
  return doIn(state, seat, NODES[node].area, { k: "turn", n: node });
}

// The next move for the way to the right wheel, whose side room is known.
function setLenses(state, seat, target, time) {
  const way = bestWay(target, state.turns, (node) => {
    return hasLens(state, node);
  }, (node) => {
    return isLocked(state, node);
  });
  const empty = way.filter((step) => {
    return !hasLens(state, step.node);
  });
  if (state.carrying[seat] && empty.length > 0) {
    const isLastLeft = state.humans.length === 1 && empty.length === 1 && state.placedAt !== null;
    if (isLastLeft && time < state.placedAt + LAST_LENS_WAIT_MILLISECONDS) {
      return null;
    }
    const step = empty[carriersBefore(state, seat) % empty.length];
    if (state.turns[step.node] !== step.turn) {
      return turnIn(state, seat, step.node, time);
    }
    return doIn(state, seat, NODES[step.node].area, { k: "place", n: step.node });
  }
  if (carriersBefore(state, state.carrying.length) < empty.length) {
    return fetchLens(state, seat);
  }
  const crooked = way.find((step) => {
    return hasLens(state, step.node) && state.turns[step.node] !== step.turn;
  });
  if (crooked !== undefined) {
    return turnIn(state, seat, crooked.node, time);
  }
  if (empty.length > 0) {
    return null;
  }
  if (state.call === null) {
    state.call = { main: way[0].node, seat, at: time };
    noteEvent(state, "ready", seat, time);
  }
  if (state.areas[seat] === CENTRE && time < state.call.at + LIGHT_WAIT_MILLISECONDS) {
    return null;
  }
  return doIn(state, seat, CENTRE, { k: "light", n: state.call.main });
}

// What a bot does next, or null to wait.
function chooseMove(state, seat, time) {
  const area = state.areas[seat];
  if (state.tormentor !== null && state.tormentor.area === area) {
    return shootAt("tormentor");
  }
  if (state.isRevealed) {
    // The wheels stay as they are for a whole truth, so what was seen on an earlier beam counts.
    const seen = anybodysRooms(state.seen);
    const target = roomWith(state, wantedSymbol(state));
    if (seen.includes(target)) {
      return setLenses(state, seat, target, time);
    }
    return scout(state, seat, seen);
  }
  // Whoever has walked into the Truthspeaker's room knows where he is, and says so.
  const { speakerRoom } = beamData(state);
  if (area === speakerRoom) {
    return shootAt("speaker");
  }
  const searched = anybodysRooms(state.searched);
  const move = scout(state, seat, searched);
  if (move === null && searched.includes(speakerRoom)) {
    return { k: "walk", a: speakerRoom };
  }
  return move;
}

// Lets a bot take the step that is due, and sets when its next one comes.
export function runBotStep(state, seat, time) {
  const round = state.round;
  const move = chooseMove(state, seat, time);
  if (move !== null) {
    performAction(state, { ...move, t: time, g: seat }, time);
  }
  // When the step ended the beam, every bot has a new time already.
  if (!isLive(state) || state.round !== round) {
    return;
  }
  scheduleBot(state, seat, time);
  if (move !== null && move.k === "shoot") {
    state.botAt[seat] = time + BOT_SHOT_MILLISECONDS;
  }
}
