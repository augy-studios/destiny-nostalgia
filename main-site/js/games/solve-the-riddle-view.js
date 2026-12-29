// What one player may see of Solve the Riddle: the only thing a screen draws.
// viewFor(state, seat, time) returns plain JSON. It never holds the seed, the missing
// symbols before they are given away, or a wheel you haven't seen since it changed. Before
// the start it shows a whole truth, as the real wheel does, and nothing of the first beam.
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, round (0 to 5), rounds, phase,
//   openAt (nobody can move before it, after "go" too), endsAt (when this beam is lost),
//   isNewTruth (whether this beam is the first of its truth: then the wheels turn until openAt),
//   truth { index (0 to 2), count, symbols [null for a missing one], slot (the one wanted now, or null) },
//   filled null | { index, symbols, slot }: while the wheels turn (and at the end), the truth of
//          the beam that has just ended with its symbol (at slot) filled in. After "go" it is the
//          whole truth from before the start, with slot null,
//   revealed null | the symbol the Truthspeaker gave away,
//   area (yours), seats [{ name, isHuman, isYou, area, isCarrying, dazedUntil,
//          walk null | { to, at } (the area they're heading for; in the next one on at `at`) }],
//   call null | { main, seat, at }: a bot says the light of that main lens can go on,
//   nodes [{ index, kind "main"|"socket"|"fixed", area, turn, hasLens, liveTurnsLeft null|number,
//            isInBeam (of any light), isLit (a main lens that shines), isLocked (in a light that
//            stays on until the truth is whole), canTurn, canPlace, canSwitch }],
//   beam null | { main, path [nodes], end { kind "socket"|"wall"|"loop"|"locked", node } or
//          { kind "wheel", room } for one that is lit already }: the light that isn't locked,
//   locks [{ round, main, path [nodes], room, isMoved (it took a shorter way by itself) }],
//   rooms [{ area, symbol null|name (seen by you), isLit (by a locked light), hasBearer,
//          hasLens (one lies there) }],
//   foes [{ target (n of "shoot"), kind "speaker"|"bearer"|"tormentor", hits, mostHits }] in your area,
//   canTake, tormentor null | { area, hits, mostHits, moveAt, strikeAt },
//   wrongs, slips, lastEvent null | { kind, seat, at }, readyAt, hint, results, isWon (at the end)

import { bestWay, NODES, ROOMS } from "./solve-the-riddle-map.js";
import {
  beamData, BEARER_HITS, hasLens, isFirstOfTruth, isLocked, isPossible, isRoomLit, liveBeam, MOST_LIVE_TURNS, ROUND_COUNT, shownTruth, SPEAKER_HITS, tormentorHits, TRUTH_COUNT, truthIndex,
  wantedSymbol,
} from "./solve-the-riddle-ops.js";
import { advanceTo } from "./solve-the-riddle-rules.js";

export const HINT_CODES = ["start", "settling", "tormentor", "riddle", "wheel", "lens", "take", "place", "turn", "light"];

// What the great wheel shows before the start, as in the real room: a truth that is whole.
const FIRST_SIGHT = ["pyramid", "stop", "guardian"];

function truthView(state) {
  if (state.phase === "intro") {
    return { index: 0, count: TRUTH_COUNT, symbols: FIRST_SIGHT, slot: null };
  }
  let slot = null;
  if (beamData(state) !== null) {
    slot = beamData(state).slot;
  }
  const index = truthIndex(state);
  return { index, count: TRUTH_COUNT, symbols: shownTruth(state, index), slot };
}

// The truth of the beam that has just ended, for as long as the wheels turn, or null. After
// "go" that is the one the great wheel showed before the start.
function filledView(state) {
  const isJustOver = state.phase === "done" || (state.phase === "beam" && state.t < state.openAt);
  if (!isJustOver) {
    return null;
  }
  if (state.round === 0) {
    return { index: 0, symbols: FIRST_SIGHT, slot: null };
  }
  const { truth, slot } = state.fixed.beams[state.round - 1];
  return { index: truth, symbols: shownTruth(state, truth), slot };
}

function nodesView(state, seat, beam) {
  return NODES.map((node, index) => {
    // On a walk your hands are busy until you've arrived.
    const isHere = node.area === state.areas[seat] && state.walks[seat] === null && state.phase === "beam";
    // Before the start every holder looks the same way: how they stand is part of the riddle.
    let turn = 0;
    if (state.phase !== "intro") {
      turn = state.turns[index];
    }
    let liveTurnsLeft = null;
    const isHeld = isLocked(state, index);
    if (state.lenses[index] !== null && !isHeld) {
      liveTurnsLeft = MOST_LIVE_TURNS - state.lenses[index].liveTurns;
    }
    return {
      index,
      kind: node.kind,
      area: node.area,
      turn,
      hasLens: hasLens(state, index),
      liveTurnsLeft,
      isInBeam: isHeld || (beam !== null && beam.path.includes(index)),
      isLit: state.lit === index || (isHeld && node.kind === "main"),
      isLocked: isHeld,
      canTurn: isHere && node.kind !== "fixed" && !isHeld,
      canPlace: isHere && state.carrying[seat] && !hasLens(state, index),
      canSwitch: isHere && node.kind === "main" && !isHeld,
    };
  });
}

function roomsView(state, seat) {
  // The new symbols can't be read while the wheels are still turning. Within a truth they don't.
  const isReadable = beamData(state) !== null && (state.t >= state.openAt || !isFirstOfTruth(state));
  return ROOMS.map((area, room) => {
    let symbol = null;
    if (isReadable && state.seen[seat].includes(area)) {
      symbol = beamData(state).symbols[room];
    }
    return { area, symbol, isLit: isRoomLit(state, area), hasBearer: state.bearers[room].hits > 0, hasLens: state.dropped[room] };
  });
}

// Who can be shot from where you stand.
function foesView(state, seat) {
  const area = state.areas[seat];
  const room = ROOMS.indexOf(area);
  const foes = [];
  if (state.phase !== "beam") {
    return foes;
  }
  if (state.speaker !== null && beamData(state).speakerRoom === area) {
    foes.push({ target: 0, kind: "speaker", hits: state.speaker.hits, mostHits: SPEAKER_HITS });
  }
  if (room !== -1 && state.bearers[room].hits > 0) {
    foes.push({ target: 1, kind: "bearer", hits: state.bearers[room].hits, mostHits: BEARER_HITS });
  }
  if (state.tormentor !== null && state.tormentor.area === area) {
    foes.push({ target: 2, kind: "tormentor", hits: state.tormentor.hits, mostHits: tormentorHits(state) });
  }
  return foes;
}

function tormentorView(state) {
  if (state.tormentor === null) {
    return null;
  }
  return { ...state.tormentor, mostHits: tormentorHits(state) };
}

// The side room this player should send the light to, as far as they can know, or null.
// Without the Truthspeaker's word it is a wheel they have seen that fits the truth, but only
// once somebody has set a lens on this beam: until then the advice stays "find the Truthspeaker", so that
// it doesn't give away that a wheel is the right one.
function knownTarget(state, seat) {
  const rooms = roomsView(state, seat).filter((room) => {
    return room.symbol !== null;
  });
  let isRight = (symbol) => {
    return symbol === wantedSymbol(state);
  };
  if (!state.isRevealed) {
    const shown = shownTruth(state, truthIndex(state));
    const isAnythingShown = shown.some((symbol) => {
      return symbol !== null;
    });
    const isAnyLensSet = state.placedAt !== null && state.lenses.some((lens, node) => {
      return lens !== null && !isLocked(state, node);
    });
    if (!isAnythingShown || !isAnyLensSet) {
      return null;
    }
    isRight = (symbol) => {
      return isPossible(shown, beamData(state).slot, symbol);
    };
  }
  const target = rooms.find((room) => {
    return isRight(room.symbol);
  });
  if (target === undefined) {
    return null;
  }
  return target.area;
}

// The advice for a seat: one of HINT_CODES, or null once the game is over. It only uses
// what this player knows, or what a bot has called out to everybody.
function hintFor(state, seat, time) {
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase !== "beam") {
    return null;
  }
  if (time < state.openAt) {
    return "settling";
  }
  const area = state.areas[seat];
  if (state.tormentor !== null && state.tormentor.area === area) {
    return "tormentor";
  }
  if (state.call !== null) {
    return "light";
  }
  const target = knownTarget(state, seat);
  if (target === null) {
    if (state.isRevealed) {
      return "wheel";
    }
    return "riddle";
  }
  // Whatever way the player is building, the advice is about the one that's nearest to done.
  const way = bestWay(target, state.turns, (node) => {
    return hasLens(state, node);
  }, (node) => {
    return isLocked(state, node);
  });
  const isLensMissing = way.some((step) => {
    return !hasLens(state, step.node);
  });
  const isCrooked = way.some((step) => {
    return state.turns[step.node] !== step.turn;
  });
  if (!isLensMissing && isCrooked) {
    return "turn";
  }
  if (!isLensMissing) {
    return "light";
  }
  if (state.carrying[seat]) {
    return "place";
  }
  const here = ROOMS.indexOf(area);
  if (here !== -1 && state.dropped[here]) {
    return "take";
  }
  return "lens";
}

// The view of one seat. `time` is the game time to look at; the state is brought up to
// it first.
export function viewFor(state, seat, time) {
  const now = advanceTo(state, Math.max(time, state.t));
  const beam = liveBeam(now);
  const room = ROOMS.indexOf(now.areas[seat]);
  let revealed = null;
  if (now.isRevealed && now.phase === "beam") {
    revealed = wantedSymbol(now);
  }
  let beamView = null;
  if (beam !== null) {
    beamView = { main: now.lit, path: beam.path, end: beam.end };
  }
  return {
    v: 2,
    you: seat,
    t: now.t,
    isParty: now.fixed.isParty,
    round: Math.min(now.round, ROUND_COUNT - 1),
    rounds: ROUND_COUNT,
    phase: now.phase,
    openAt: now.openAt,
    endsAt: now.endsAt,
    isNewTruth: isFirstOfTruth(now),
    truth: truthView(now),
    filled: filledView(now),
    revealed,
    area: now.areas[seat],
    seats: now.fixed.names.map((name, index) => {
      return {
        name,
        isHuman: now.humans.includes(index),
        isYou: index === seat,
        area: now.areas[index],
        isCarrying: now.carrying[index],
        dazedUntil: now.dazedUntil[index],
        walk: now.walks[index],
      };
    }),
    call: now.call,
    nodes: nodesView(now, seat, beam),
    beam: beamView,
    locks: now.locks,
    rooms: roomsView(now, seat),
    foes: foesView(now, seat),
    canTake: room !== -1 && now.dropped[room] && !now.carrying[seat] && now.walks[seat] === null,
    tormentor: tormentorView(now),
    wrongs: now.wrongs,
    slips: now.slips,
    lastEvent: now.lastEvent,
    readyAt: Math.max(now.freeAt[seat], now.dazedUntil[seat], now.openAt),
    hint: hintFor(now, seat, now.t),
    results: now.results,
    isWon: now.phase === "done" && now.results.every((result) => {
      return result.outcome === "won";
    }),
  };
}
