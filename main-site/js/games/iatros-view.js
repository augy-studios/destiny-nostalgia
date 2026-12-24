// What one player may see of Iatros: the only thing a screen draws. viewFor(state, seat, time)
// returns plain JSON. It never holds the seed, the plates and platforms still to come, or
// where the next Minotaur will come up. Times are game times in milliseconds, so a screen can
// draw every clock and beat by itself between two views.
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, round (0 to 2), rounds, phase "intro"|"gather"|"climb"|"damage"|"done",
//   openAt (the round's pause lasts until then), gatherEndsAt null|time,
//   role "all"|"climber"|"builder"|"runner" (yours), pillar null|0..2 (yours; the climber's plate decides alone),
//   lit null | the area whose plate this round is about, colour null|"white"|"blue"|"red" (ring, Chronons, plate),
//   isPlateLit (it glows and waits for the climber),
//   beat null | { startAt, milliseconds, count }: beat n falls at startAt + n * milliseconds, and
//          every fourth (n = 3, 7, ...) is the "four",
//   lag (what presses are moved by, alone),
//   sand { poured (0 to 6 before the start), needed, endsAt null|time, fullMilliseconds }, wipeAt null|time (Neomutation),
//   hasBuff, limitAt null|time (Absolute Temporality once hasBuff, the way to the plate before),
//   hasCrystal (it can be shot),
//   minotaurs [{ index, area null|0..2 (null while it is gone), hits, mostHits, isHere }],
//   drops [Chronons lying in each area], carried (yours), mostCarried,
//   pillars [{ pillar, seat null|number (alone nobody's), broken (cubes, 0 to 3), hasShot }],
//   volley { isOpen, isBegun, goBeat null|number }: whether this climb's cubes can be shot, whether somebody
//          already has, and the "four" everybody shoots on (or on any "four" after it),
//   level (0 to 2, 3 when all cubes are held), step (0 to 3, the climber's platform),
//   platforms null | [{ lane (0 left, 1 straight on, 2 right, seen from the one before), isReached }],
//   areOldPlatforms: they are the ones of the climb before, which hang there (with the climber still on
//          the third, if step is 3) until the next "four" that breaks the cubes, or the end of the round,
//   thrownUntil null|time (the climber is in the air, and can't take hold), grabUntil null|time, imps null | { hits, mostHits, strikeAt },
//   boss null | { area, endsAt, moveAt, extensions, mostExtensions, isHere,
//          slam null | { at, isClear }: his foot is up and comes down then; isClear: it won't hit you },
//   knockedUntil null|time: the slam has you on the ground,
//   health { left, whole, thisRound (hits this round), wanted (hits for full points) },
//   seats [{ name, isHuman, isYou, role, pillar, area, carried, isClimbing, readyAt,
//          isAway (a bot stands in) }], area (yours), isAway (you: send "back" at the next press),
//   can { take, ring, crystal, plate, cube, jump, imps, grab, dodge, fire }: whether the move is there for you (readyAt still counts),
//   lastEvent null | { kind, seat, at, grade, lost (sand it cost, in milliseconds) }, readyAt, hint, hintArea null|0..2 (where the hint wants you),
//   results, isBossDown (at the end)

import { BEAT_MILLISECONDS, BEATS_IN_COUNT } from "./iatros-beat.js";
import {
  AREA_COUNT, CHRONONS_NEEDED, climberSeat, COLOURS, IMP_HITS, isAtClimb, isUnderSlam, isVolleyOpen, LEVEL_COUNT, minotaurHits, MOST_EXTENSIONS, mostCarried,
  PLATFORM_COUNT, ROUND_COUNT, roundData, roundHits, SAND_MILLISECONDS, SLAM_WARNING_MILLISECONDS, thrownUntil, volleyGoBeat,
} from "./iatros-ops.js";
import { advanceTo } from "./iatros-rules.js";

// Every advice there is. start: press start. settling: the pause before a round. Then one job
// each: run (go to hintArea), minotaur, take, ring, crystal, plate, cube, jump, imps, grab, holding,
// dodge, fire. The waiting ones: waitTeam (others still gather), waitPlate (the climber is on their
// way), waitClimb (the platforms hang, the climber's busy), waitBuilders, waitMinotaur, waitLand (you're in the air),
// back (a bot stands in for you).
export const HINT_CODES = [
  "start", "settling", "run", "minotaur", "take", "ring", "crystal", "plate", "cube", "jump", "imps", "grab", "holding", "dodge", "fire", "waitTeam", "waitPlate",
  "waitClimb", "waitBuilders", "waitMinotaur", "waitLand", "back",
];

// Sand under this is worth topping up before the next climb.
const LOW_SAND_MILLISECONDS = 15000;

function isPlaying(state) {
  return (state.phase === "gather" || state.phase === "climb" || state.phase === "damage") && state.t >= state.openAt;
}

function minotaursView(state, seat) {
  if (!isPlaying(state)) {
    return [];
  }
  return state.minotaurs.map((minotaur, index) => {
    const isThere = minotaur.hits > 0;
    let area = null;
    if (isThere) {
      area = minotaur.area;
    }
    return { index, area, hits: minotaur.hits, mostHits: minotaurHits(state), isHere: isThere && area === state.areas[seat] };
  });
}

function pillarsView(state) {
  let broken = state.level;
  if (state.isFormed) {
    broken += 1;
  }
  return state.volley.shots.map((shot, pillar) => {
    let seat = null;
    if (state.fixed.isParty) {
      seat = state.roles.findIndex((entry) => { return entry.pillar === pillar; });
    }
    return { pillar, seat, broken, hasShot: shot !== null };
  });
}

// Whether the platforms of the climb before still hang there.
function hasOldPlatforms(state) {
  return isPlaying(state) && !state.isFormed && state.level > 0;
}

function platformsView(state) {
  let { level } = state;
  if (hasOldPlatforms(state)) {
    level -= 1;
  } else if (!state.isFormed) {
    return null;
  }
  return roundData(state).lanes[level].map((lane, index) => {
    return { lane, isReached: state.step > index };
  });
}

function impsView(state) {
  if (state.imps === null || state.imps.hits === 0) {
    return null;
  }
  return { hits: state.imps.hits, mostHits: IMP_HITS, strikeAt: state.imps.strikeAt };
}

function bossView(state, seat) {
  if (state.boss === null) {
    return null;
  }
  const { area, endsAt, moveAt, extensions, slamAt } = state.boss;
  let slam = null;
  if (slamAt !== null && state.t >= slamAt - SLAM_WARNING_MILLISECONDS) {
    slam = { at: slamAt, isClear: !isUnderSlam(state, seat, state.t) };
  }
  return { area, endsAt, moveAt, extensions, mostExtensions: MOST_EXTENSIONS, isHere: area === state.areas[seat], slam };
}

// Whether the seat's own pillar can be shot from where it stands.
function canShootCube(state, seat) {
  if (!isVolleyOpen(state)) {
    return false;
  }
  if (!state.fixed.isParty) {
    return true;
  }
  const { pillar } = state.roles[seat];
  return pillar !== null && state.areas[seat] === pillar && state.volley.shots[pillar] === null;
}

// Which moves are there for this seat now, leaving aside whether its hands are free yet.
function movesFor(state, seat) {
  if (!isPlaying(state)) {
    return { take: false, ring: false, crystal: false, plate: false, cube: false, jump: false, imps: false, grab: false, dodge: false, fire: false };
  }
  const isClimber = seat === climberSeat(state);
  return {
    take: state.drops[state.areas[seat]] > 0 && state.carried[seat] < mostCarried(state),
    ring: state.carried[seat] > 0,
    crystal: state.phase === "gather" && state.poured >= CHRONONS_NEEDED,
    plate: state.phase === "climb" && !state.hasBuff && isAtClimb(state, seat),
    cube: canShootCube(state, seat),
    jump: state.isFormed && isAtClimb(state, seat) && state.step < PLATFORM_COUNT,
    imps: impsView(state) !== null,
    grab: state.isFormed && isClimber && state.step === PLATFORM_COUNT && state.grabUntil === null && thrownUntil(state, state.t) === null,
    dodge: isUnderSlam(state, seat, state.t),
    fire: state.boss !== null && state.boss.area === state.areas[seat],
  };
}

function advice(hint, hintArea = null) {
  return { hint, hintArea };
}

// The advice to be somewhere, or what to do there.
function adviceIn(state, seat, area, hint) {
  if (state.areas[seat] === area) {
    return advice(hint, area);
  }
  return advice("run", area);
}

// How to get a Chronon into the hourglass from here. While there's time, both hands are filled
// first; in Neomutation and once Iatros is open every second counts, so in with what you have.
function chrononAdvice(state, seat) {
  const here = state.areas[seat];
  const isHurried = state.wipeAt !== null || state.phase === "damage";
  if (isHurried && state.carried[seat] > 0) {
    return advice("ring");
  }
  const isFull = state.carried[seat] >= mostCarried(state);
  if (state.drops[here] > 0 && !isFull) {
    return advice("take", here);
  }
  const isHere = state.minotaurs.some((minotaur) => { return minotaur.hits > 0 && minotaur.area === here; });
  if (isHere && !isFull) {
    return advice("minotaur", here);
  }
  if (state.carried[seat] > 0) {
    return advice("ring");
  }
  for (let area = 0; area < AREA_COUNT; area += 1) {
    const hasMinotaur = state.minotaurs.some((minotaur) => { return minotaur.hits > 0 && minotaur.area === area; });
    if (hasMinotaur || state.drops[area] > 0) {
      return advice("run", area);
    }
  }
  if (state.phase === "gather") {
    return advice("waitTeam");
  }
  return advice("waitMinotaur");
}

function climbAdvice(state, seat) {
  const { lit } = roundData(state);
  if (!state.hasBuff) {
    return adviceIn(state, seat, lit, "plate");
  }
  if (!state.isFormed) {
    if (state.fixed.isParty) {
      return adviceIn(state, seat, lit, "waitBuilders");
    }
    return advice("cube");
  }
  if (state.step < PLATFORM_COUNT) {
    return adviceIn(state, seat, lit, "jump");
  }
  if (impsView(state) !== null) {
    return advice("imps");
  }
  if (state.grabUntil !== null) {
    return advice("holding");
  }
  if (thrownUntil(state, state.t) !== null) {
    return advice("waitLand");
  }
  return advice("grab");
}

// Whether somebody alone should fetch sand before anything else. In Neomutation they must, unless
// the cube is all but theirs: once the last one is held, the round is won whatever the glass does.
// Else it's worth one trip per climb, from the ground. More would never end, because the sand of a
// single Chronon runs out about as fast as the next one is fetched.
function needsSand(state) {
  if (state.wipeAt !== null) {
    const isAtLastCube = state.level === LEVEL_COUNT - 1 && state.isFormed && state.step === PLATFORM_COUNT;
    return state.grabUntil === null && !isAtLastCube;
  }
  const isBetweenClimbs = state.step === 0 || !state.isFormed;
  return isBetweenClimbs && state.toppedLevel < state.level && state.sandEndsAt - state.t < LOW_SAND_MILLISECONDS;
}

function buildAdvice(state, seat) {
  const { pillar } = state.roles[seat];
  if (state.areas[seat] !== pillar) {
    return advice("run", pillar);
  }
  if (!state.hasBuff) {
    return advice("waitPlate");
  }
  if (canShootCube(state, seat)) {
    return advice("cube", pillar);
  }
  return advice("waitClimb");
}

// The advice for a seat: { hint: one of HINT_CODES or null once the game is over, hintArea }.
// It only uses what this player can see.
function adviceFor(state, seat) {
  if (state.phase === "intro") {
    return advice("start");
  }
  if (state.phase === "done") {
    return advice(null);
  }
  if (state.t < state.openAt) {
    return advice("settling");
  }
  if (state.isAway[seat]) {
    return advice("back");
  }
  if (state.phase === "gather") {
    if (state.poured >= CHRONONS_NEEDED) {
      return advice("crystal");
    }
    return chrononAdvice(state, seat);
  }
  const { role } = state.roles[seat];
  if (state.phase === "damage") {
    if (isUnderSlam(state, seat, state.t)) {
      return advice("dodge");
    }
    const isPouring = state.carried[seat] > 0 && state.boss.extensions < MOST_EXTENSIONS;
    if (isPouring || (state.wipeAt !== null && role !== "climber" && role !== "builder")) {
      return chrononAdvice(state, seat);
    }
    return adviceIn(state, seat, state.boss.area, "fire");
  }
  if (role === "runner") {
    return chrononAdvice(state, seat);
  }
  if (role === "all") {
    if (needsSand(state)) {
      return chrononAdvice(state, seat);
    }
  }
  if (role === "builder") {
    return buildAdvice(state, seat);
  }
  return climbAdvice(state, seat);
}

function seatsView(state, seat) {
  const climber = climberSeat(state);
  return state.fixed.names.map((name, index) => {
    return {
      name,
      isHuman: state.humans.includes(index),
      isYou: index === seat,
      role: state.roles[index].role,
      pillar: state.roles[index].pillar,
      area: state.areas[index],
      carried: state.carried[index],
      isClimbing: index === climber && state.step > 0,
      isAway: state.isAway[index],
      readyAt: Math.max(state.freeAt[index], state.openAt),
    };
  });
}

// The view of one seat. `time` is the game time to look at; the state is brought up to
// it first.
export function viewFor(state, seat, time) {
  const now = advanceTo(state, Math.max(time, state.t));
  let lit = null;
  let colour = null;
  if (isPlaying(now)) {
    ({ lit } = roundData(now));
    colour = COLOURS[lit];
  }
  let beat = null;
  if (now.beatAt !== null) {
    beat = { startAt: now.beatAt, milliseconds: BEAT_MILLISECONDS, count: BEATS_IN_COUNT };
  }
  let thrown = null;
  if (now.phase === "climb" && (now.isFormed || now.step > 0)) {
    thrown = thrownUntil(now, now.t);
  }
  let knockedUntil = now.knockedUntil[seat];
  if (knockedUntil !== null && knockedUntil <= now.t) {
    knockedUntil = null;
  }
  const { hint, hintArea } = adviceFor(now, seat);
  return {
    v: 1,
    you: seat,
    t: now.t,
    isParty: now.fixed.isParty,
    round: Math.min(now.round, ROUND_COUNT - 1),
    rounds: ROUND_COUNT,
    phase: now.phase,
    openAt: now.openAt,
    gatherEndsAt: now.gatherEndsAt,
    role: now.roles[seat].role,
    pillar: now.roles[seat].pillar,
    lit,
    colour,
    isPlateLit: now.phase === "climb" && !now.hasBuff,
    beat,
    lag: now.lag,
    sand: { poured: now.poured, needed: CHRONONS_NEEDED, endsAt: now.sandEndsAt, fullMilliseconds: SAND_MILLISECONDS },
    wipeAt: now.wipeAt,
    hasBuff: now.hasBuff,
    limitAt: now.limitAt,
    hasCrystal: now.phase === "gather" && now.poured >= CHRONONS_NEEDED,
    minotaurs: minotaursView(now, seat),
    drops: now.drops,
    carried: now.carried[seat],
    mostCarried: mostCarried(now),
    pillars: pillarsView(now),
    volley: { isOpen: isVolleyOpen(now), isBegun: now.volley.beat !== null, goBeat: volleyGoBeat(now) },
    level: now.level,
    levels: LEVEL_COUNT,
    step: now.step,
    platforms: platformsView(now),
    areOldPlatforms: hasOldPlatforms(now),
    thrownUntil: thrown,
    grabUntil: now.grabUntil,
    imps: impsView(now),
    boss: bossView(now, seat),
    knockedUntil,
    health: { left: now.health, whole: roundHits(now) * ROUND_COUNT, thisRound: now.hits, wanted: roundHits(now) },
    seats: seatsView(now, seat),
    area: now.areas[seat],
    isAway: now.isAway[seat],
    can: movesFor(now, seat),
    lastEvent: now.lastEvent,
    readyAt: Math.max(now.freeAt[seat], now.openAt),
    hint,
    hintArea,
    results: now.results,
    isBossDown: now.health === 0,
  };
}
