// The big row of Iatros's panel: which one, two or three buttons the job at hand needs. It's
// worked out from the view alone, so that the row, the keys and the tests always agree.
//
// A job is { act, value, label, note, key, isUsable, isMain, fill }: `act` is a move of the rules
// or "wait"; `value` its area, Minotaur or side; `isMain` marks the one the space bar does; `fill`
// is null or { kind, until, share } for the strip on the button.

import { areaText, countText, LANE_WORDS } from "./iatros-words.js";

const LANE_KEYS = ["A", "W", "D"];

// The Minotaur here that is nearest to falling: its number, or null.
export function minotaurHere(view) {
  const here = view.minotaurs.filter(({ isHere }) => {
    return isHere;
  }).sort((first, second) => {
    return first.hits - second.hits;
  });
  if (here.length === 0) {
    return null;
  }
  return here[0].index;
}

function job(act, label, more = {}) {
  return { act, value: null, label, note: "", key: "Space", isUsable: true, isMain: true, fill: null, ...more };
}

function waitJob(label) {
  return job("wait", label, { isUsable: false });
}

function runJob(area) {
  return job("walk", `Run to ${areaText(area)}`, { value: area });
}

// What to do about Chronons, by the view's own advice.
function gatherJob(view) {
  if (view.can.crystal) {
    return job("crystal", "Shoot the crystal", { note: "It starts the count" });
  }
  if (view.hint === "run") {
    return runJob(view.hintArea);
  }
  if (view.hint === "minotaur") {
    return job("minotaur", "Shoot the Minotaur", { value: minotaurHere(view) });
  }
  if (view.hint === "take") {
    return job("take", "Pick up the Chronons");
  }
  if (view.hint === "ring") {
    return job("ring", "Jump through the ring", { note: `You've got ${countText(view.carried, "Chronon")}` });
  }
  if (view.can.imps) {
    return job("imps", "Shoot the Imps", { note: countText(view.imps.hits, "hit") });
  }
  return waitJob("Hang on a moment");
}

// The advice that sends somebody off for sand.
const SAND_HINTS = ["minotaur", "take", "ring"];

// Whether the advice is to fetch sand now, before the climb or the fight goes on. While somebody
// waits for the next Minotaur they may as well carry on, unless the glass is empty already.
function isSandFirst(view, place) {
  if (view.hint === "run") {
    return view.hintArea !== place;
  }
  if (view.hint === "waitMinotaur") {
    return view.wipeAt !== null && view.phase === "climb";
  }
  return SAND_HINTS.includes(view.hint);
}

function cubeJob(view, isUsable) {
  let note = "On FOUR";
  if (!isUsable) {
    note = "Not just yet";
  }
  return job("cube", "Shoot the cube", { isUsable, note });
}

function laneJobs(view, isUsable) {
  let next = null;
  if (isUsable) {
    next = view.platforms[view.step].lane;
  }
  return [0, 1, 2].map((lane) => {
    let note = "";
    if (lane === next) {
      note = "Next";
    }
    return job("jump", LANE_WORDS[lane], { value: lane, note, key: LANE_KEYS[lane], isUsable, isMain: lane === next });
  });
}

// The swarm and the white cube, side by side.
function topJobs(view) {
  const hasImps = view.imps !== null;
  let impsNote = "All clear";
  if (hasImps) {
    impsNote = countText(view.imps.hits, "hit");
  }
  let holdNote = "";
  let fill = null;
  if (view.grabUntil !== null) {
    holdNote = "Keep holding...";
    fill = { kind: "hold", until: view.grabUntil };
  } else if (view.thrownUntil !== null) {
    holdNote = "You're in the air";
    fill = { kind: "land", until: view.thrownUntil };
  }
  return [
    job("imps", "Clear the Imps", { isUsable: hasImps, note: impsNote, isMain: hasImps }),
    job("grab", "Hold the cube", { isUsable: view.grabUntil !== null || view.can.grab, note: holdNote, key: "F", isMain: !hasImps, fill }),
  ];
}

function fightJobs(view) {
  const { boss, health } = view;
  let dodgeNote = "When he lifts a foot";
  let fill = null;
  if (boss.slam !== null && !boss.slam.isClear) {
    dodgeNote = "Now!";
    fill = { kind: "land", until: boss.slam.at };
  } else if (boss.slam !== null) {
    dodgeNote = "You're clear";
  }
  const dodge = job("dodge", "Step back", { isUsable: view.can.dodge, note: dodgeNote, key: "S", isMain: view.can.dodge, fill });
  if (!boss.isHere) {
    if (isSandFirst(view, boss.area)) {
      return [dodge, gatherJob(view)];
    }
    return [dodge, { ...runJob(boss.area), note: "Follow Iatros!" }];
  }
  if (isSandFirst(view, boss.area)) {
    return [dodge, gatherJob(view)];
  }
  return [dodge, job("fire", "Shoot Iatros", { isMain: !view.can.dodge, note: `${health.thisRound} of ${health.wanted} hits`, fill: { kind: "share", share: health.thisRound / health.wanted } })];
}

// The climber's jobs, or those of somebody alone.
function climbJobs(view) {
  const isAtPlate = view.area === view.lit;
  if (!view.hasBuff) {
    if (isAtPlate) {
      return [job("plate", "Step on the plate", { key: "E" })];
    }
    return [runJob(view.lit)];
  }
  if (view.role === "all" && isSandFirst(view, view.lit)) {
    return [gatherJob(view)];
  }
  const hasPlatforms = view.platforms !== null && !view.areOldPlatforms;
  if (!hasPlatforms && view.role === "all") {
    return [cubeJob(view, view.can.cube)];
  }
  if (!isAtPlate) {
    return [runJob(view.lit)];
  }
  if (!hasPlatforms) {
    return laneJobs(view, false);
  }
  if (view.step < view.platforms.length) {
    return laneJobs(view, true);
  }
  return topJobs(view);
}

// The jobs of a view: one, two or three of them.
export function jobsFor(view, isSettling) {
  if (isSettling) {
    return [waitJob("Get ready")];
  }
  if (view.isAway) {
    return [job("back", "I'm back!")];
  }
  if (view.phase === "gather") {
    return [gatherJob(view)];
  }
  if (view.phase === "damage") {
    return fightJobs(view);
  }
  if (view.role === "runner") {
    return [gatherJob(view)];
  }
  if (view.role === "builder") {
    if (view.area !== view.pillar) {
      return [runJob(view.pillar)];
    }
    return [cubeJob(view, view.can.cube)];
  }
  return climbJobs(view);
}
