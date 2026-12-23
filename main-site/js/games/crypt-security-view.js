// What one player may see of a Crypt Security game: the only thing a screen
// draws. viewFor(state, guardian, time) brings the game up to `time` and returns
// plain JSON holding ONLY what somebody in that guardian's place could see. It
// never holds the seed, which keypads are right (unless the Scanner is looking at
// one through a window), which fuse is open (unless the Scanner is under the
// lights, or somebody has already hurt it), or what is still to come.
//
// Shape of a view (v is 1; a screen should ignore fields it does not know):
//   v, you, t, round (0..2), rounds (3), phase, isSolo,
//   place (0 basement, 1 dark room, 2 light room),
//   timer (null | { endsAt, kind: "shields"|"window"|"escape"|"break" }),
//   burnsAt (null | when the basement burns), isBurning (a wrong keypad started the fire),
//   guardians [{ name, isHuman, isYou, isAway, place }],   (isAway: a person who does nothing, so a bot stands in)
//   hand (null|"o"|"s"), terminal { isBlocked, augments: ["o"...] , canPut, canGet: ["s"...] },
//   security { hits, total }   the boss bar: hits done on fuses in all
//   goal, shutCount             fuses to be shut by the end of this cycle, and shut so far
//   strikes, strikeLimit        shots on a wrong fuse this cycle, and how many end the run
//   calls [{ from, kind: "panel"|"fuse", n, at }]   co-op callouts of this cycle
//   room      upstairs only: { window (null | { n, isClear }), windows: [{ n, panels }], glows, seen,
//             hasVandal, hasServitor, fuses [{ n, isShut, hits, isStruck }] }
//   basement  { isInside, panels (null at the door) [{ n, isDone, isWrong }], lights (null | the lit fuse) }
//   solo      alone only: what you know from being everywhere: { hands, vandalSide, servitorSides, isInside }
//             isStruck: shot by mistake since the last fuse opened
//   hint      null or one of HINT_CODES
//   results, outcome   results is null until the game is over

import {
  BASEMENT, canGet, canUseTerminal, cycleData, DARK, FUSE_COUNT, FUSE_HITS, guardianAt, isBlocked, isLive, isSolo, LIGHT, MAX_CALLS,
  openFuse, PANEL_NAMES, PLACE_COUNT, placeOf, ROUND_COUNT, sideOfFuse, sideOfPanel, WINDOW_PANELS, WRONG_FUSE_LIMIT,
} from "./crypt-security-ops.js";
import { advanceTo } from "./crypt-security-rules.js";

// Every hint a view can carry (the screen writes one friendly line each).
export const HINT_CODES = [
  "start", "servitor", "servitorElsewhere", "vandal", "look", "callPanels", "sendScanner", "takeScanner", "enter", "shootPanels",
  "waitPanels", "waitScanner", "sendOperator", "readLights", "callFuse", "shootFuse", "takeOperator", "free", "waitFree", "waitTeam", "break",
  "vandalElsewhere", "scannerElsewhere", "operatorElsewhere", "goOtherRoom", "goBasement", "goFree",
];

// The timer to draw.
function timerView(state) {
  if (state.phase === "break") {
    return { endsAt: state.breakEndsAt, kind: "break" };
  }
  if (!isLive(state)) {
    return null;
  }
  const kinds = { scan: "shields", fuses: "window", escape: "escape" };
  return { endsAt: state.cycle.phaseEndsAt, kind: kinds[state.phase] };
}

// The terminal as it looks from this place. Terminals are linked, so everybody
// sees which augments wait in them.
function terminalView(state, place) {
  const cycle = state.cycle;
  const augments = cycle.terminals.filter((augment) => {
    return augment !== null;
  });
  return {
    isBlocked: isBlocked(state),
    augments,
    canPut: isLive(state) && canUseTerminal(state, place) && cycle.hands[place] !== null,
    canGet: augments.filter((augment) => {
      return isLive(state) && canGet(state, place, augment);
    }),
  };
}

// The keypads glowing below the window somebody with the Scanner is looking through.
function glowsAt(state, place) {
  const look = state.cycle.looks[place];
  if (look === null || !look.isSeen || state.cycle.hands[place] !== "s" || state.phase !== "scan") {
    return [];
  }
  return WINDOW_PANELS[place][look.n].filter((panel) => {
    return cycleData(state).glows.includes(panel) && !state.cycle.panelsDone.includes(panel);
  });
}

// Whether a fuse was shot by mistake since the last one opened. An older mistake says
// nothing any more: that fuse may be the open one by now.
function wasStruckNow(cycle, fuse) {
  const wrongAt = cycle.wrongAt[fuse];
  return wrongAt !== null && cycle.openedAt !== null && wrongAt >= cycle.openedAt;
}

// One room upstairs.
function roomView(state, place) {
  const cycle = state.cycle;
  const look = cycle.looks[place];
  let window = null;
  if (look !== null) {
    window = { n: look.n, isClear: look.isSeen };
  }
  const fuses = [];
  for (let fuse = 0; fuse < FUSE_COUNT; fuse += 1) {
    if (sideOfFuse(fuse) === place) {
      let hits = 0;
      if (fuse === openFuse(state)) {
        hits = cycle.fuseHits;
      }
      fuses.push({ n: fuse, isShut: state.fixed.fuseOrder.indexOf(fuse) < state.shutCount, hits, isStruck: wasStruckNow(cycle, fuse) });
    }
  }
  return {
    window,
    windows: WINDOW_PANELS[place].map((panels, index) => {
      return { n: index, panels };
    }),
    glows: glowsAt(state, place),
    seen: cycle.seen[place].slice(),
    hasVandal: !cycle.vandal.isDown && cycle.vandal.side === place,
    hasServitor: cycle.servitors.some((servitor) => {
      return servitor.isUp && servitor.side === place;
    }),
    fuses,
  };
}

// The basement, or the door to it.
function basementView(state) {
  const cycle = state.cycle;
  if (!cycle.isInside) {
    return { isInside: false, panels: null, lights: null };
  }
  let lights = null;
  if (cycle.hands[BASEMENT] === "s") {
    lights = openFuse(state);
  }
  return {
    isInside: true,
    panels: PANEL_NAMES.map((name, panel) => {
      return { n: panel, isDone: cycle.panelsDone.includes(panel), isWrong: cycle.panelsWrong.includes(panel) };
    }),
    lights,
  };
}

// What to do in the basement, or null.
function basementHint(state) {
  const cycle = state.cycle;
  const hand = cycle.hands[BASEMENT];
  if (state.phase === "scan") {
    if (!cycle.isInside) {
      return "enter";
    }
    if (hand === "o") {
      return "shootPanels";
    }
    return "takeOperator";
  }
  if (hand === "o") {
    return "sendOperator";
  }
  if (state.phase === "escape") {
    return "waitFree";
  }
  if (hand === "s") {
    if (isSolo(state)) {
      return "readLights";
    }
    return "callFuse";
  }
  if (cycle.terminals.includes("s")) {
    return "takeScanner";
  }
  return "waitScanner";
}

// How many glowing keypads this room's Scanner has found so far. It counts only
// what was seen, so it gives nothing away.
function foundCount(state, place) {
  let found = 0;
  for (const windowNumber of state.cycle.seen[place]) {
    for (const panel of WINDOW_PANELS[place][windowNumber]) {
      if (cycleData(state).glows.includes(panel)) {
        found += 1;
      }
    }
  }
  return found;
}

// What to do upstairs.
function roomHint(state, place) {
  const cycle = state.cycle;
  const hand = cycle.hands[place];
  if (state.phase === "escape") {
    if (hand === "o") {
      return "free";
    }
    if (hand === null && cycle.terminals.includes("o")) {
      return "takeOperator";
    }
    if (hand === "s") {
      return "sendScanner";
    }
    return "waitTeam";
  }
  const isVandalHere = !cycle.vandal.isDown && cycle.vandal.side === place;
  if (hand === "o" && (state.phase === "scan" || isVandalHere)) {
    return "sendOperator";
  }
  if (isVandalHere) {
    return "vandal";
  }
  if (state.phase === "fuses") {
    if (hand === "s") {
      return "sendScanner";
    }
    return "shootFuse";
  }
  const found = foundCount(state, place);
  if (found >= 2 && !isSolo(state)) {
    // Also for somebody who has passed Scanner on already: a bot below waits for the calls.
    const calledCount = cycle.calls.filter((call) => {
      return call.k === "panel" && sideOfPanel(call.n) === place && !cycle.panelsWrong.includes(call.n);
    }).length;
    if (calledCount < 2) {
      return "callPanels";
    }
  }
  if (hand === "s") {
    if (found < 2) {
      return "look";
    }
    return "sendScanner";
  }
  if (found < 2 && cycle.terminals.includes("s")) {
    return "takeScanner";
  }
  if (found < 2) {
    return "waitScanner";
  }
  return "waitPanels";
}

// Alone there is no team to wait for, so a hint that says "wait" becomes one that says
// where to go. It uses only what the player has done themselves in the other places.
function soloHint(state, place, hint) {
  const cycle = state.cycle;
  if (hint === "waitPanels") {
    if (foundCount(state, DARK + LIGHT - place) < 2) {
      return "goOtherRoom";
    }
    return "goBasement";
  }
  if (hint === "waitScanner") {
    if (!cycle.vandal.isDown) {
      return "vandalElsewhere";
    }
    return "scannerElsewhere";
  }
  if (hint === "waitFree") {
    return "goFree";
  }
  if (hint === "waitTeam" || (hint === "takeOperator" && !cycle.terminals.includes("o"))) {
    return "operatorElsewhere";
  }
  return hint;
}

// The one hint for this place now, or null.
function hintFor(state, place) {
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase === "break") {
    return "break";
  }
  if (state.phase === "done") {
    return null;
  }
  if (isBlocked(state)) {
    const isHere = state.cycle.servitors.some((servitor) => {
      return servitor.isUp && servitor.side === place;
    });
    if (isHere) {
      return "servitor";
    }
    if (isSolo(state)) {
      return "servitorElsewhere";
    }
  }
  let hint;
  if (place === BASEMENT) {
    hint = basementHint(state);
  } else {
    hint = roomHint(state, place);
  }
  if (isSolo(state)) {
    return soloHint(state, place, hint);
  }
  return hint;
}

// What somebody playing alone knows from being in all three places.
function soloView(state) {
  const cycle = state.cycle;
  let vandalSide = null;
  if (!cycle.vandal.isDown) {
    vandalSide = cycle.vandal.side;
  }
  return {
    hands: cycle.hands.slice(),
    vandalSide,
    servitorSides: [DARK, LIGHT].filter((side) => {
      return cycle.servitors.some((servitor) => {
        return servitor.isUp && servitor.side === side;
      });
    }),
    isInside: cycle.isInside,
  };
}

// The results once the game is over: one per cycle (null outcome for one never played).
function resultsView(state) {
  if (state.phase !== "done") {
    return null;
  }
  return state.results.map((result) => {
    if (result === null) {
      return { outcome: null, base: 0, reason: null };
    }
    return { outcome: result.o, base: result.b, reason: result.r };
  });
}

// How the last finished cycle ended, while nothing is being played; otherwise null.
function outcomeOf(state) {
  if (isLive(state) || state.phase === "intro") {
    return null;
  }
  const finished = state.results.filter((result) => {
    return result !== null;
  });
  return finished[finished.length - 1].o;
}

// The whole view for one guardian at `time`.
export function viewFor(state, guardian, time) {
  const current = advanceTo(state, time);
  const place = placeOf(current, guardian);
  const guardians = [];
  for (let index = 0; index < PLACE_COUNT; index += 1) {
    guardians.push({
      name: current.fixed.names[index],
      isHuman: current.humans.includes(index),
      isYou: index === guardian,
      isAway: current.isAway[index],
      place: placeOf(current, index),
    });
  }
  const view = {
    v: 1,
    you: guardian,
    t: current.t,
    round: Math.min(current.round, ROUND_COUNT - 1),
    rounds: ROUND_COUNT,
    phase: current.phase,
    isSolo: isSolo(current),
    place,
    timer: timerView(current),
    burnsAt: null,
    isBurning: false,
    guardians,
    hand: null,
    terminal: null,
    security: { hits: current.shutCount * FUSE_HITS, total: FUSE_COUNT * FUSE_HITS },
    goal: null,
    shutCount: current.shutCount,
    strikes: 0,
    strikeLimit: WRONG_FUSE_LIMIT,
    calls: [],
    room: null,
    basement: null,
    solo: null,
    hint: hintFor(current, place),
    outcome: outcomeOf(current),
    results: resultsView(current),
  };
  if (!isLive(current)) {
    return view;
  }
  const cycle = current.cycle;
  view.burnsAt = cycle.basementEndsAt;
  view.isBurning = current.phase === "scan" && cycle.panelsWrong.length > 0;
  view.hand = cycle.hands[place];
  view.terminal = terminalView(current, place);
  view.security.hits += cycle.fuseHits;
  view.goal = cycle.goal;
  view.strikes = cycle.wrongShots;
  view.calls = cycle.calls.slice(-MAX_CALLS).map((call) => {
    return { from: call.f, kind: call.k, n: call.n, at: call.a };
  });
  if (place === BASEMENT) {
    view.basement = basementView(current);
  } else {
    view.room = roomView(current, place);
  }
  if (isSolo(current)) {
    view.solo = soloView(current);
    view.guardians = [view.guardians[guardianAt(current, place)]];
  }
  return view;
}
